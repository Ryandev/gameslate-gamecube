import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { actor, fakeCol, group, node, square, squareTris, type Extra } from '../fixtures/fake-stage.js';
import { thingAt } from '../fixtures/things.js';
import { shineOf } from '../shines.js';
import { writer } from '../../gamecube/fixtures/fake-disc.js';
import { flagSet } from '../flags.js';
import { findPlace, type Place } from '../stages.js';
import { parseCol } from './col.js';
import { floorsOf } from './floors.js';
import { placePins } from './pins.js';
import { stagePositions } from './scene.js';
import { placedThings, type PlacedThing } from './scenery.js';
import { floorWays } from './ways.js';

const placeAt = (stage: number, episode = 0): Place => {
    const place = findPlace(stage, episode);
    if (!place) throw new Error(`no stage ${stage}`);
    return place;
};
const [plaza, ricco, bianco, beach, hotel, park, noki] = [placeAt(1), placeAt(3), placeAt(2), placeAt(6), placeAt(7), placeAt(13), placeAt(9)];
const AT = [100, 20, -30] as const;
const MANAGER = '\x83\x82\x83\x93\x83e\x82\x60';
const GUARD = '\x83\x82\x83\x93\x83e\x82\x68';
const BOATMAN = '\x83\x82\x83\x93\x83e\x82\x74';

const filesOf = (things: readonly Uint8Array[], tables?: Uint8Array) => new Map([['map/scene.bin', group('GroupObj', things)], ...(tables ? [['map/tables.bin', tables] as const] : [])]);
/* the same things in one scene alone, the other scenes empty */
const waysIn = (place: Place, scene: number, files: ReadonlyMap<string, Uint8Array>) => {
    const scenes = Array.from({ length: 8 }, (_, i): [number, readonly PlacedThing[]] => [i, i === scene ? placedThings(new Map(files)) : []]);
    return placePins(place, new Map(scenes)).filter(p => p.kind === 'exit');
};
const thing = (type: string, name: string, extra: readonly Extra[] = []): Uint8Array => actor(type, AT, extra, { name });

describe('SUNSHINE-48: a way in the scene doesn’t mark as one', () => {
    it.each([
        ['the hotel’s manager', beach, 1, 'NPCMonteMB', MANAGER, 'hotel-delfino', /manager/],
        ['who stands before the casino', hotel, 2, 'NPCMonteMC', GUARD, 'casino-delfino', /islander/],
        ['the boatman in the plaza', plaza, 2, 'NPCMonteMA', BOATMAN, 'airstrip-secret-1', /ten coins/],
        ['the carousel', park, 3, 'Merrygoround', 'ride', 'pinna-secret-2', /orange Yoshi/],
        ['the bottle', noki, 2, 'MapObjBase', 'exBottle', 'noki-secret-2', /bottle/],
    ] as const)('%s leads where the game sends him', (_, place, scene, type, name, to, says) => {
        const [pin, ...more] = waysIn(place, scene, filesOf([thing(type, name)]));
        expect(more).toEqual([]);
        expect(pin).toMatchObject({ id: `way_${to.replaceAll('-', '_')}_0`, opensPlace: to, area: to, world: [...AT] });
        expect(pin?.context).toMatch(says);
    });

    it('is none for anybody else, in a scene where he only talks, or for another thing of the class', () => {
        expect(waysIn(beach, 1, filesOf([thing('NPCMonteMB', GUARD)]))).toEqual([]);
        expect(waysIn(beach, 0, filesOf([thing('NPCMonteMB', MANAGER)]))).toEqual([]);
        expect(waysIn(bianco, 1, filesOf([thing('NPCMonteMB', MANAGER)]))).toEqual([]);
        expect(waysIn(noki, 2, filesOf([thing('MapObjBase', 'crate')]))).toEqual([]);
    });

    it('is where a film plays on the way to another place, by the film’s number', () => {
        const film = (no: number) => waysIn(placeAt(52), 0, filesOf([thing('MapObjStartDemo', 'film', ['demo', no])]));
        expect(film(11)[0]).toMatchObject({ opensPlace: 'corona-arena' });
        expect(film(12)).toEqual([]);
    });

    it('SUNSHINE-48: is the light under the sun, which the stage’s table names, once it can fall there', () => {
        const spot = node('StagePositionInfo', 'sun', writer().f32(AT[0]).f32(AT[1]).f32(AT[2]).done());
        const tables = node('PositionHolder', 'holder', writer().u32(1).raw(spot).done());
        expect(stagePositions(tables)).toMatchObject([{ at: [...AT] }]);
        const [pin] = waysIn(plaza, 7, filesOf([], tables));
        expect(pin).toMatchObject({ opensPlace: 'noki-bay', world: [...AT] });
        const held = (shines: number): GameState => ({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: 'delfino-plaza', position: null, objectives: {}, flags: {}, counters: { shines } });
        expect([19, 20].map(n => pin?.revealWhen && evaluate(pin.revealWhen, held(n)))).toEqual(['unmet', 'met']);
    });

    it('SUNSHINE-48: the boatman waits until the mountain is open', () => {
        const [pin] = waysIn(plaza, 2, filesOf([thing('NPCMonteMA', BOATMAN)]));
        expect(JSON.stringify(pin?.revealWhen)).toContain(JSON.stringify(flagSet(shineOf(0, 7))));
    });
});

describe('SUNSHINE-49: the ways between a place’s floors', () => {
    const FLOOR_UNDER = -1298;
    const shapeOf = (kind: number, y: number) => parseCol(fakeCol(square(0, -100, 200, 100, y), [{ kind, tris: squareTris(0) }]));
    const holes = placedThings(new Map(filesOf([thing('Manhole', 'manhole 0')])));
    const walks = (place: Place, things: readonly PlacedThing[], shape: ReturnType<typeof shapeOf>) => floorWays(place, floorsOf(place), things, shape).map(p => [p.id, p.label, p.world[1], p.opensFloor]);

    it('has a manhole on both floors, each end opening the other', () => {
        expect(walks(ricco, holes, shapeOf(0x108, FLOOR_UNDER))).toEqual([['manhole_0_up', 'Manhole', FLOOR_UNDER, 'ricco-harbor.ground'], ['manhole_0_down', 'Manhole', AT[1], 'ricco-harbor.underground']]);
    });

    it('has none over ground he can’t jump up from, nor in a place of one floor', () => {
        expect(walks(ricco, holes, shapeOf(0x106, FLOOR_UNDER))).toEqual([]);
        expect(walks(bianco, holes, shapeOf(0x108, FLOOR_UNDER))).toEqual([]);
    });

    it('has the hotel’s stairs at their lowest and highest step, flight by flight', () => {
        const step = (x: number, y: number) => parseCol(fakeCol(square(x, -100, x + 50, 100, y), [{ kind: 0x202, tris: squareTris(0) }]));
        const flight = (x: number, from: number) => Array.from({ length: 8 }, (_, i) => step(x + i * 50, from + i * 50)).flat();
        const ways = walks(hotel, [], [...flight(1000, 1500), ...flight(0, 500)]);
        expect(ways.map(([id, label, , to]) => [id, label, to])).toEqual([['stairs_0_up', 'Stairs', 'hotel-delfino.2f'], ['stairs_0_down', 'Stairs', 'hotel-delfino.1f'], ['stairs_1_up', 'Stairs', 'hotel-delfino.3f'], ['stairs_1_down', 'Stairs', 'hotel-delfino.2f']]);
        expect(ways.map(w => w[2])).toEqual([500, 850, 1500, 1850]);
    });

    const spot = (type: string, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0]): PlacedThing => {
        const made = thingAt(type, type, [...at]);
        return { ...made, at: { ...made.at, turn } };
    };
    const flat = (kind: number, y: number, size = 1000) => parseCol(fakeCol(square(-size, -size, size, size, y), [{ kind, tris: squareTris(0) }]));
    const says = (place: Place, things: readonly PlacedThing[], shape: ReturnType<typeof flat>) => floorWays(place, floorsOf(place), things, shape).map(p => [p.id, p.world, p.opensFloor, p.context?.split(/[ ,:]/)[0]]);

    it('SUNSHINE-49: has the holes in the hotel’s floors: one a bed throws him through, one a panel shuts, one that is open', () => {
        const THROWS = 7;
        expect(says(hotel, [spot('WarpArea', [0, 2800, 0])], flat(THROWS, 2040))).toEqual([['hole_0_up', [0, 2040, 0], 'hotel-delfino.attic', 'Jump'], ['hole_0_down', [0, 2900, 0], 'hotel-delfino.3f', 'A']]);
        /* marked where the panel lies, which is not where the middle of the area is */
        expect(says(hotel, [spot('WarpArea', [0, 2800, 0]), spot('PanelBreak', [200, 2890, 100])], flat(0, 1900))).toEqual([['hole_0_up', [200, 1900, 100], 'hotel-delfino.attic', 'Mario'], ['hole_0_down', [200, 2900, 100], 'hotel-delfino.3f', 'Ground']]);
        expect(says(hotel, [spot('WarpArea', [0, 900, 0])], flat(0, 189)).map(w => w[3])).toEqual(['There', 'A']);
        /* nothing under it to stand on */
        expect(says(hotel, [spot('WarpArea', [0, 900, 0])], flat(0, 1900))).toEqual([]);
    });

    it('SUNSHINE-49: has the trapdoors that lie in the holes of Pianta Village, and not one that stands', () => {
        const village = placeAt(8);
        const LYING = [-90, 0, 0] as const;
        expect(says(village, [spot('FenceRevolve', [0, -1162, 0], LYING)], flat(0, 125))).toEqual([['grate_0_up', [0, -1262, 0], 'pianta-village.village', 'Hang'], ['grate_0_down', [0, 125, 0], 'pianta-village.underneath', 'Drop']]);
        expect(says(village, [spot('FenceRevolve', [0, -2162, 0])], flat(0, 0))).toEqual([]);
    });
});
