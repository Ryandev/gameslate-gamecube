import { catalogueRowPins, goalPinProblems, goalPinVisible, knownGoalPins, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { buildDzb, buildStageDisc, SEA_POI_ROOMS, square, wall } from '../fixtures/fake-stage.js';
import { SIDE_SPOTS } from '../guide/side-spots.js';
import { STEP_SPOTS } from '../guide/step-spots.js';
import { walkthrough } from '../guide/walkthrough.js';
import { catalogue } from '../pack.js';
import { placeId } from '../places.js';
import { TWW_SEA_ROOMS } from '../stages.js';
import type { ActorEntry } from './actors.js';
import { twwExtractor } from './assets.js';
import { parseDzb } from './dzb.js';
import { sectorSquare, type SeaSector, layersInArea } from './maps.js';
import { seaGoalPins, withStepPins, type SearchedRoom } from './step-pins.js';

/* the pins of the story's steps, on hand-made rooms (TWW-70): every position is the test's */

const actor = (name: string, x: number, y: number, z: number): ActorEntry => ({ name, chunk: 'ACTR', params: 0, x, y, z, angleX: 0, angleY: 0, angleZ: 0 });
const room = (n: number, over: Partial<SearchedRoom> = {}): SearchedRoom => ({ room: n, tris: [], exits: [], pins: [], actors: [], ...over });
const chest = (id: string, x: number): MapLandmark => ({ id, label: 'Chest', world: [x, 5, 0], kind: 'poi', category: 'chests' });
const spots = (rooms: readonly SearchedRoom[]) => rooms.map(r => r.pins.filter(p => p.goal).map(p => [p.id, p.world]));
const doors = (...stages: string[]): Pick<SearchedRoom, 'tris' | 'exits'> => ({
    tris: parseDzb(buildDzb(stages.map((_, i) => wall((i + 1) * 1000, 0, i)))),
    exits: stages.map(stage => ({ stage, room: 0 })),
});
const island = (name: string, over: Partial<SearchedRoom> = {}): SeaSector => {
    const n = TWW_SEA_ROOMS.indexOf(name) + 1;
    const { xMin, zMin } = sectorSquare(n);
    const at = room(n, { tris: parseDzb(buildDzb(square(xMin + 40000, zMin + 40000, xMin + 42000, zMin + 42000, 300))), ...over });
    const [placed] = withStepPins(placeId(name), [at]);
    return { room: placed ?? at, name, locationId: placeId(name), actors: at.actors };
};

describe('the step pins of a place', () => {
    it('TWW-70: puts each step at the door it is behind, in the room that has it, and leaves out what no room has', () => {
        const [one, two] = spots(withStepPins('dragon-roost-cavern', [room(2, doors('M_Dra09')), room(10, doors('Cave01', 'M_DragB'))]));
        expect(one?.map(([id]) => id)).toEqual(['next_grappling_hook']);
        expect(two?.map(([id]) => id)).toEqual(['next_gohma_way']);
        /* the second door of its room, not the first */
        expect(two?.[0]?.[1]).toMatchObject({ 0: expect.closeTo(2000, -2) as number });
        expect(spots(withStepPins('dragon-roost-cavern', [room(2)]))).toEqual([[]]);
        /* one door the disc draws in two places is one step */
        const twice = room(2, { tris: parseDzb(buildDzb([wall(1000, 0, 0), wall(9000, 0, 0)])), exits: [{ stage: 'M_DragB', room: 0 }] });
        expect(withStepPins('dragon-roost-cavern', [twice])[0]?.pins.filter(p => p.goal)).toHaveLength(1);
    });

    it('TWW-70: finds someone who moves with the story where they stand at that step', () => {
        const actors = [{ ...actor('Zl1', 1, 1, 1), layer: '0' }, { ...actor('Zl1', 2, 2, 2), layer: '2' }];
        expect(withStepPins('outset-island', [room(44, { actors })])[0]?.pins.find(p => p.id === 'next_pirates_charm')?.world).toEqual([2, 2, 2]);
    });

    it('TWW-70: puts a person’s step where the game puts them, a chest’s at its chest', () => {
        expect(spots(withStepPins('forest-haven-interior', [room(0, { actors: [actor('Ls1', 1, 1, 1), actor('De1', 7, 8, 9), actor('itemDek', 4, 5, 6)] })]))).toEqual([
            [['next_deku_leaf', [4, 5, 6]], ['next_farores_pearl', [7, 8, 9]]],
        ]);
        expect(spots(withStepPins('ganons-tower-maze', [room(0, { pins: [chest('chest_8_1', 1), chest('chest_8_0', 2)] })]))).toEqual([[['next_light_arrows', [2, 5, 0]]]]);
    });

    it('TWW-70: a way in that’s a hole is where the hole is, whichever of the room’s exits it drops to', () => {
        const hole = (exit: number, x: number): ActorEntry => ({ ...actor('Pitfall', x, 2, 3), params: 0xff00 + exit });
        const at = (...actors: ActorEntry[]) =>
            withStepPins('ice-ring-isle', [room(40, { exits: [{ stage: 'Cave01', room: 0 }, { stage: 'MiniHyo', room: 0 }], actors })])[0]?.pins.find(p => p.id === 'next_iron_boots')?.world;
        expect(at(hole(0, 5), hole(1, 6))).toEqual([6, 2, 3]);
        /* one that drops to no exit is no way in */
        expect(at(hole(0xff, 5))).toBeUndefined();
    });

    /* the barrier is a ring round the castle, and its own spot is the middle: under the castle's floor */
    it('TWW-85: the barrier’s step is marked at the way across it, not at the castle it rings', () => {
        const pins = withStepPins('hyrule-castle', [room(0, { ...doors('Hyroom', 'GanonA'), actors: [actor('Ycage00', 5, -9000, 5), actor('Ghrwp', 7, 8, 9)] })])[0]?.pins ?? [];
        expect(pins.find(p => p.id === 'next_return_to_hyrule')?.world[0]).toBeCloseTo(2000, -2);
        expect(pins.find(p => p.id === 'next_castle_way_out')?.world).toEqual([7, 8, 9]);
    });

    /* the castle has two doors out to the same place, and the barrier is beyond the second */
    it('TWW-85: from inside the castle the barrier’s step is marked at the back door, every other way out at the front', () => {
        const pins = withStepPins('hyrule-castle-interior', [room(0, doors('Hyrule', 'Hyrule'))])[0]?.pins ?? [];
        const x = (id: string) => pins.find(p => p.id === id)?.world[0];
        expect([x('next_castle_way_out_way'), x('next_castle_left_again_way'), x('next_return_to_hyrule_way')]).toEqual([expect.closeTo(1000, -2), expect.closeTo(1000, -2), expect.closeTo(2000, -2)]);
    });

    it('TWW-70: Makar’s cave is entered where its own event starts, not another’s', () => {
        const tag = (event: number, x: number): ActorEntry => ({ ...actor('TagEv', x, 2, 3), params: event * 2 ** 24 + 0xffffff });
        const pins = withStepPins('forest-haven', [room(41, { actors: [tag(0x36, 5), tag(0x38, 6)] })])[0]?.pins;
        expect(pins?.find(p => p.id === 'next_makar')?.world).toEqual([6, 2, 3]);
    });

    it('TWW-70: a chart’s shard is marked at each spot it may lie at, and no other chart’s', () => {
        const pins = [chest('chart_44_4_0', 10), chest('chart_44_4_2', 20), chest('chart_44_41_0', 30)];
        const marked = withStepPins('outset-island', [room(44, { pins })])[0]?.pins.filter(p => p.goal?.pinId === 'next_shard_4');
        expect(marked?.map(p => [p.id, p.world[0]])).toEqual([['next_shard_4', 10], ['next_shard_4_2', 20]]);
    });

    it('TWW-70: a pin is its step’s goal, named as the step, gated as the step and its chapter', () => {
        const [pin] = withStepPins('earth-temple-jalhalla-boss-room', [room(0, { actors: [actor('big_pow', 1, 2, 3)] })])[0]?.pins ?? [];
        const chapter = walkthrough.chapters.find(c => c.id === 'earth_temple');
        const step = chapter?.steps.find(s => s.id === 'jalhalla');
        expect(pin).toMatchObject({ id: 'next_jalhalla', label: step?.title, goal: { locationId: 'earth-temple-jalhalla-boss-room', pinId: 'next_jalhalla' }, revealWhen: { all: [chapter?.revealWhen, step?.revealWhen] } });
        expect(pin?.goal).not.toHaveProperty('always');
    });
});

describe('a boss in a room of its own', () => {
    /* the step, its room, the boss there, and the door to it in the place before: the test's own list */
    const BOSSES = [
        ['gohma', 'Dragon Roost Cavern Gohma Boss Room', 'Btd', 'Dragon Roost Cavern', 'M_DragB'],
        ['kalle_demos', 'Forbidden Woods Kalle Demos Boss Room', 'Bkm', 'Forbidden Woods', 'kinBOSS'],
        ['gohdan', 'Tower of the Gods Gohdan Boss Room', 'Bst', 'Tower of the Gods', 'SirenB'],
        ['helmaroc', 'Forsaken Fortress Tower (2nd visit)', 'Bdk', 'Forsaken Fortress Sector', 'M2tower'],
        ['jalhalla', 'Earth Temple Jalhalla Boss Room', 'big_pow', 'Earth Temple', 'M_DaiB'],
        ['molgera', 'Wind Temple Molgera Boss Room', 'Bwd', 'Wind Temple', 'kazeB'],
        ['gohma_again', 'Gohma Rematch', 'Btd', "Ganon's Tower Entrance", 'GanonB'],
        ['kalle_demos_again', 'Kalle Demos Rematch', 'Bkm', "Ganon's Tower Entrance", 'GanonD'],
        ['jalhalla_again', 'Jalhalla Rematch', 'big_pow', "Ganon's Tower Entrance", 'GanonE'],
        ['molgera_again', 'Molgera Rematch', 'Bwd', "Ganon's Tower Entrance", 'GanonC'],
        ['puppet_ganon', "Ganon's Tower Puppet Ganon", 'Bgn', "Ganon's Tower Stairs To Puppet Ganon", 'GanonK'],
    ] as const;

    it.each(BOSSES)('TWW-70: %s: Show on map stays in the boss’s room and marks the boss; the door to it is marked for the same goal', (id, place, name, before, stage) => {
        const step = walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === id);
        /* the app stays on the player's map when the step's place is the one they're in */
        expect([step?.locationId, step?.pinId]).toEqual([placeId(place), `next_${id}`]);
        const goal = { locationId: step?.locationId, pinId: step?.pinId };
        const inRoom = withStepPins(placeId(place), [room(0, { actors: [actor('kotubo', 9, 9, 9), actor(name, 4, 5, 6)] })])[0]?.pins.filter(p => p.goal);
        expect(inRoom?.map(p => [p.id, p.world, p.goal])).toEqual([[`next_${id}`, [4, 5, 6], goal]]);
        const atDoor = withStepPins(placeId(before), [room(0, doors(stage))])[0]?.pins.filter(p => p.goal?.pinId === `next_${id}`);
        expect(atDoor?.map(p => [p.id, p.goal, p.label, p.revealWhen])).toEqual([[`next_${id}_way`, goal, inRoom?.[0]?.label, inRoom?.[0]?.revealWhen]]);
    });

    it('TWW-70: the whole sea marks the Helmaroc King’s door where it stands on the fortress, once', () => {
        const pins = seaGoalPins([island('Forsaken Fortress Sector', doors('M2tower'))]).filter(p => p.goal?.pinId === 'next_helmaroc');
        expect(pins.map(p => p.id)).toEqual(['next_helmaroc_way']);
    });
});

describe('the steps on the whole sea', () => {
    const WINDFALL = 'Windfall Island';
    const sectors = [island(WINDFALL, { actors: [actor('Rsh1', 100, 10, 200)] }), island('Dragon Roost Island'), island('Southern Triangle Island', { tris: [] }), island('Shark Island', { actors: [actor('Ytrnd00', 1, 2, 3)] }), island('Private Oasis', { actors: [actor('Ytrnd00', 4, 5, 6)] })];
    const pins = seaGoalPins(sectors);
    const find = (id: string) => pins.find(p => p.id === id)?.world;
    const middleOf = (name: string) => {
        const { xMin, zMin } = sectorSquare(TWW_SEA_ROOMS.indexOf(name) + 1);
        return [xMin + 41000, 300, zMin + 41000];
    };

    it('TWW-70: marks every step of the story, each for a goal the walkthrough names', () => {
        expect(new Set(pins.flatMap(p => (p.goal ? [p.goal.pinId] : [])))).toEqual(new Set([...STEP_SPOTS.keys()].map(id => `next_${id}`)));
        expect(goalPinProblems(pins, knownGoalPins(walkthrough))).toEqual([]);
        expect(new Set(pins.map(p => p.id)).size).toBe(pins.length);
    });

    it('TWW-85: has no mark for the ship that moves with the moon', () => expect(pins.filter(p => /chart_4/.test(p.id))).toEqual([]));

    it('TWW-70: marks a step on an island at its own spot, one inside a place at the island it is reached from', () => {
        expect(find('next_sail')).toEqual([100, 10, 200]);
        expect(find('next_gohma_sea')).toEqual(middleOf('Dragon Roost Island'));
        /* with nothing on the disc for it, the island stands for it; with no ground either, its square */
        expect(find('next_winds_requiem')).toEqual(middleOf('Dragon Roost Island'));
        const { xMin, xMax, zMin, zMax } = sectorSquare(32);
        expect(find('next_place_nayrus_pearl')).toEqual([(xMin + xMax) / 2, 0, (zMin + zMax) / 2]);
    });

    it('TWW-71: hands the sea a quest’s pin beside an island’s own step, for one with no close-up to hold it', () => {
        const alone = seaGoalPins([island('Dragon Roost Island', { tris: [], actors: [actor('Hr', 7, 8, 9)] })]);
        expect(alone.filter(p => p.id.endsWith('winds_requiem')).map(p => [p.id, p.world])).toEqual([['next_winds_requiem', [7, 8, 9]], ['spot_winds_requiem', [7, 8, 9]]]);
    });

    it('TWW-70: marks the wind god at each place he waits', () =>
        expect(['next_ballad_of_gales', 'next_ballad_of_gales_2'].map(find)).toEqual([[1, 2, 3], [4, 5, 6]]));
});

describe('the pins a quest goes to', () => {
    const all = catalogueRowPins(catalogue).flatMap(r => r.pins);
    const isStep = (p: { pinId: string }) => STEP_SPOTS.has(p.pinId.slice('spot_'.length));
    const rows = [...new Map(all.filter(isStep).map(r => [r.pinId, r])).values()];
    /* rooms holding whatever marks the step's spot, so every one is found */
    const roomFor = (step: string): SearchedRoom => {
        const spot = (STEP_SPOTS.get(step) ?? SIDE_SPOTS.get(step)?.spot)?.find[0];
        if (!spot) throw new Error(`no spot for ${step}`);
        if ('door' in spot) return room(1, doors(spot.door));
        if ('event' in spot) return room(1, { actors: [{ ...actor('TagEv', 1, 2, 3), params: spot.event * 2 ** 24 }] });
        if ('actor' in spot) return room(1, { actors: [{ ...actor(spot.actor, 1, 2, 3), layer: spot.layers?.[0] }] });
        if ('chest' in spot) return room(1, { pins: [chest(`chest_${spot.chest.join('_')}`, 5)] });
        if ('chartSpots' in spot) return room(1, { pins: [chest(`chart_1_${spot.chartSpots}_0`, 5)] });
        return room(1, { tris: parseDzb(buildDzb(square(0, 0, 100, 100, 300))) });
    };

    it.each(rows.map(r => [r.pinId, r] as const))('TWW-71: %s is on its place’s map and drawn whatever Next is, at the step’s own spot', (pinId, row) => {
        const step = pinId.slice('spot_'.length);
        const pins = withStepPins(row.locationId, [roomFor(step)])[0]?.pins ?? [];
        const pin = pins.find(p => p.id === pinId);
        if (!pin) throw new Error(`no ${pinId} on ${row.locationId}`);
        expect(goalPinVisible(pin, null)).toBe(true);
        /* a pin in a place not visited is a "?": this one is named by its quest, so by its own gate alone */
        const [onMap] = layersInArea([{ id: 'l', name: 'l', svg: '', affine: { scale: 1, tx: 0, ty: 0 }, landmarks: [pin] } as unknown as MapLayer], row.locationId);
        expect(onMap?.landmarks).toEqual([pin]);
        expect(pin.area).toBeUndefined();
        /* and it ticks off with its step */
        expect(pin.collectedBy).toEqual(walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === step)?.done);
        expect(pin.world).toEqual(pins.find(p => p.id === `next_${step}`)?.world);
        /* the step's own is not: a quest sent there would open a map with nothing on it */
        expect(goalPinVisible(pins.find(p => p.id === `next_${step}`) ?? pin, null)).toBe(false);
    });

    it.each([...SIDE_SPOTS])('TWW-81: %s, a side quest’s own spot, is on its island’s map, drawn whatever Next is', (id, { spot, label, done, revealWhen }) => {
        const place = placeId(spot.place);
        const pins = withStepPins(place, [roomFor(id)])[0]?.pins.filter(p => p.id === `spot_${id}`) ?? [];
        /* one, where the game puts what it names: not the island's middle */
        expect(pins).toHaveLength(1);
        const [pin] = pins;
        if (!pin) throw new Error(`no spot_${id}`);
        expect(pin).toMatchObject({ label, collectedBy: done, category: 'quest-spots', ...(revealWhen ? { revealWhen } : {}) });
        expect(pin.goal).toBeUndefined();
        expect(goalPinVisible(pin, null)).toBe(true);
        const [onMap] = layersInArea([{ id: 'l', name: 'l', svg: '', affine: { scale: 1, tx: 0, ty: 0 }, landmarks: [pin] } as unknown as MapLayer], place);
        expect(onMap?.landmarks).toEqual([pin]);
        expect(all.map(r => r.pinId), 'some quest goes there').toContain(pin.id);
        /* with nothing on the disc to mark it, the island is, and with no ground either the whole sea has it */
        expect(withStepPins(place, [roomFor('dins_pearl')])[0]?.pins.map(p => p.id)).toContain(pin.id);
        const alone = seaGoalPins([island(spot.island, { tris: [] })]).filter(p => p.id === pin.id);
        expect(alone).toHaveLength(1);
    });

    it.each(['RotenA', 'RotenB', 'RotenC'])('TWW-81: an island’s trader is found whichever of the three stands there: %s', name => {
        for (const [place, id] of [['bomb-island', 'spot_trader_bomb'], ['greatfish-isle', 'spot_trader_greatfish']] as const)
            expect(withStepPins(place, [room(1, { actors: [actor(name, 7, 8, 9)] })])[0]?.pins.find(p => p.id === id)?.world).toEqual([7, 8, 9]);
    });

    it('TWW-71: they are out of the way on the Map: a category of their own, off until asked for', () => {
        const pins = withStepPins('headstone-island', [roomFor('earth_gods_lyric')])[0]?.pins ?? [];
        const category = pins.find(p => p.id === 'spot_earth_gods_lyric')?.category;
        expect(catalogue.pinCategories?.find(c => c.id === category)?.shownByDefault).toBe(false);
    });
});

describe('the built maps', () => {
    const disc = buildStageDisc('GZLE01.00', {
        /* two rooms: the door into the boss's stage is in the second */
        kaze: { 0: { tris: square(0, 0, 2000, 2000) }, 12: { tris: [...square(2000, 0, 4000, 2000), wall(3000, 500, 0)], exits: [{ stage: 'kazeB', room: 0 }] } },
        sea: { ...SEA_POI_ROOMS, 11: { tris: square(-1000, -201000, 1000, -199000, 200), actors: { ACTR: [{ name: 'Rsh1', pos: [10, 200, -200000] }] } } },
    });
    const inputs = [inputFile('Wind Waker.iso', disc)];
    const layersOf = (asset: string, id: string) => {
        const o = twwExtractor().buildAsset(asset, inputs).find(x => x.kind === 'location' && x.id === id);
        if (o?.kind !== 'location') throw new Error(`no ${id}`);
        return o.location.map?.layers ?? [];
    };
    const goalsOn = (layers: ReturnType<typeof layersOf>) => layers.map(l => l.landmarks.filter(p => p.goal).map(p => [p.id, p.area]));

    it('TWW-70: a dungeon’s map holds its step’s pin, seen before the player has been there, beside pins that wait', () => {
        const layers = layersOf('map.wind-temple', 'wind-temple');
        expect(goalsOn(layers)).toEqual([[['next_molgera_way', undefined]]]);
        expect(layers[0]?.landmarks.find(p => p.kind === 'exit')?.area).toBe('wind-temple');
    });

    it('TWW-70: Windfall’s close-up holds the sail’s pin, and the whole sea its own mark of it', () => {
        const [sea, closeUp] = goalsOn(layersOf('map.the-great-sea', 'windfall-island'));
        expect(closeUp?.map(([id]) => id)).toContain('next_sail');
        expect(sea?.map(([id]) => id)).toContain('next_sail_sea');
        expect(sea?.map(([id]) => id)).not.toContain('next_sail');
    });

    it('TWW-71: a quest’s spot is once on the maps: the close-up’s, or the whole sea’s where the sector has no ground', () => {
        const spotsOn = (id: string) => layersOf('map.the-great-sea', id).map(l => l.landmarks.map(p => p.id).filter(p => p.startsWith('spot_')));
        const [sea, closeUp] = spotsOn('windfall-island');
        expect(closeUp).toEqual(expect.arrayContaining(['spot_password', 'spot_bombs']));
        expect(sea).not.toContain('spot_password');
        expect(sea?.filter(id => id.endsWith('_sea'))).toEqual([]);
        /* the made-up disc's Dragon Roost is all water */
        expect(sea).toContain('spot_wind_waker');
        expect(spotsOn('dragon-roost-island')).toHaveLength(1);
    });

    it('TWW-70: Medli stands where the sea’s own file puts her, in her island’s sector and no other', () => {
        const [x, y, z] = [900, 300, -200500];
        const withMedli = buildStageDisc('GZLE01.00', { sea: { ...SEA_POI_ROOMS, 11: { tris: square(-1000, -201000, 1000, -199000, 200) }, 13: { tris: square(199000, -201000, 201000, -199000, 200) } } }, {
            sea: { actors: { ACTR: [{ name: 'Md1', pos: [x, y, z] }, { name: 'Md1', pos: [200000 + x, y, z] }] } },
        });
        const o = twwExtractor().buildAsset('map.the-great-sea', [inputFile('Wind Waker.iso', withMedli)]).find(a => a.kind === 'location' && a.id === 'dragon-roost-island');
        if (o?.kind !== 'location') throw new Error('no Dragon Roost');
        expect(o.location.map?.layers.flatMap(l => l.landmarks).find(p => p.id === 'next_medli')?.world).toEqual([200000 + x, y, z]);
    });
});
