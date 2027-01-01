import { evaluate, type AssetOutput, type GameState, type MapLandmark } from '@mabelguide/sdk';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildDisc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import {
    buildAreas, buildCollision, buildDas, buildFurniture, buildLooks, buildMessages, buildModel, buildParts, buildPeople, buildScene, buildTextures, doorArea, itemArea, type FakeArea, type FakeItem,
} from '../fixtures/fake-room.js';
import { withRoomModule } from '../../testing/wasm.js';
import { enteredFlag, RE4_US_BUILD, roomId, ROOMS, WITHOUT_MAP } from '../rooms.js';
import { spotId } from '../units.js';
import { re4Extractor } from './assets.js';
import { roomPins, waysOutOfReach } from './pins.js';

withRoomModule();

/* a floor 20 m by 10 m, its corner at the room's middle, drawn as one red square */
const SQUARE = [[0, 0, 0], [0, 0, 10_000], [20_000, 0, 10_000], [20_000, 0, 0]] as const;
const [a, b, c, d] = SQUARE;
const collision = buildCollision([{ points: [a, b, c] }, { points: [a, c, d] }]);
const scenery = buildScene({
    pieces: [{}],
    models: [buildModel([{ texture: 0, op: 0x80, corners: SQUARE.map(at => ({ at })) }])],
    textures: [buildTextures([[200, 40, 30, 255]])],
});

function das(events: readonly FakeArea[], items: readonly FakeItem[] = [], medallions: readonly number[] = [], built = { collision, scenery }): Uint8Array {
    return buildDas(
        buildParts([
            ['SAT', built.collision],
            ['SMD', built.scenery],
            ['SMX', buildLooks([])],
            ['ETS', buildFurniture(medallions.map(no => ({ model: 26, no, at: [3000, 2000, 3000] })))],
            ['AEV', buildAreas('AEV', events)],
            ['ITA', buildAreas('ITA', items.map(itemArea))],
        ]),
    );
}

/* the names by number: "Ammo", then nothing up to 0x57, "Gem" */
const names = Array.from({ length: 0x58 }, (_, i) => (i === 4 ? [0xa7, 0xcd, 0xcd, 0xcf] : i === 0x57 ? [0xad, 0xc5, 0xcd] : [0xc1]));
const core = buildDas(buildParts([['MDT', buildMessages([[0xc1]])], ['MDT', buildMessages(names)]]));

/* the way in from the farm lets out at the left; the way there is on the right */
const villageAreas = [doorArea(0x103, [19_000, 5000], [1, 0, 1]), doorArea(0x404, [500, 5000], [1, 0, 1], 1), { kind: 8, corners: [[2000, 2000]] as const }, { kind: 0x10, corners: [[4000, 2000]] as const }];
const villageItems: FakeItem[] = [
    { item: 4, stands: [5000, 900, 5000], no: 1, takenFlag: 40 },
    { item: 0x57, stands: [6000, 3000, 5000], no: 2, roomFlag: 9, shotDown: true },
    { item: 0x57, stands: [6000, 3000, 5000], no: 3, roomFlag: 9 },
    { item: 4, stands: [0, 0, 0], no: 4 },
    { item: 0x1002, stands: [7000, 0, 5000], no: 5 },
    ...[1, 2, 5].map((item, i) => ({ item, stands: [9000, 0, 9000] as const, no: 10 + i })),
];

const first = (): Uint8Array => {
    const files = new Map<string, Uint8Array>([
        ['St1/r101.das', das(villageAreas, villageItems, [7])],
        ['St1/r103.das', das([doorArea(0x101, [0, 0], [1000, 0, 5000])])],
        ['etc/core.das', core],
    ]);
    for (let i = 0; i < 10; i++) files.set(`etc/emleon0${i}.esl`, buildPeople(i === 1 || i === 2 ? [{ kind: 0x18, room: 0x101, at: [8000 + i * 10, 0, 1000] }] : []));
    return buildDisc(RE4_US_BUILD, files);
};
const discs = [inputFile('one.iso', first())];

const layerOf = (outputs: readonly AssetOutput[]) => {
    const place = outputs.find(o => o.kind === 'location');
    const layer = place?.kind === 'location' ? place.location.map?.layers[0] : undefined;
    if (!layer || place?.kind !== 'location') throw new Error('no map');
    return { layer, location: place.location, pins: layer.landmarks.filter(p => p.kind !== 'calibration') };
};

describe('the list of parts', () => {
    it('REFOUR-04: has a map for each room on the discs that are here, and names none', () => {
        const { assets, notes } = re4Extractor().listAssets(discs, 'folder');
        expect(assets.map(x => [x.id, x.label, x.locations])).toEqual([['pictures', 'Pictures of weapons, keys and treasures', []], ['enemies', 'Pictures of the enemies, and how to beat them', []], ['map.r101', 'Map: room 101', ['r101']], ['map.r103', 'Map: room 103', ['r103']]]);
        expect(notes).toEqual([`${ROOMS.length - WITHOUT_MAP.size - 2} rooms are on the other disc: put its image here too.`]);
    });

    it('says what to add when the disc isn’t there, or is another game’s', () => {
        for (const inputs of [[], [inputFile('other.iso', buildDisc('GZLE01.00', new Map()))]]) {
            expect(re4Extractor().listAssets(inputs, 'folder')).toMatchObject({ assets: [], notes: [expect.stringContaining('G4BE08')] });
        }
    });
});

describe('what a room’s pins leave out', () => {
    it('REFOUR-05: a way out nobody walks to, unless somebody comes in beside it', () => {
        const [near, far]: [[number, number, number], [number, number, number]] = [[1000, 0, 0], [30_000, 0, 0]];
        const out = (at: [number, number, number], arrivals: [number, number, number][]) => [...waysOutOfReach([{ at: near }, { at }], [[0, 0]], arrivals)];
        expect(out(far, [])).toEqual(['way_1']);
        expect(out(far, [[32_000, 0, 0]])).toEqual([]);
        expect(out(far, [[0, 0, 0]])).toEqual(['way_1']);
        expect(out(near, [])).toEqual([]);
    });

    it('REFOUR-06: what was parked beside a pile of parked things, and not one of two that lie near each other', () => {
        const item = (no: number, x: number) => ({ kind: 'item' as const, no, at: [x, 0, 0] as const, stands: [x, 0, 0] as const, item: no, count: 1, takenFlag: 0, roomFlag: 0, shotDown: false });
        const ids = (...areas: ReturnType<typeof item>[]) => roomPins(0x101, { areas, furniture: [], merchants: [], bosses: [], itemNames: ['', 'A', 'B', 'C', 'D', 'E'] }).map(p => p.id);
        expect(ids(item(1, 5000), item(2, 5000), item(3, 5000), item(4, 5600), item(5, 7000))).toEqual(['item_5']);
        expect(ids(item(1, 5000), item(2, 5000), item(4, 5600))).toEqual(['item_1', 'item_2', 'item_4']);
    });
});

describe('a room’s map', () => {
    let outputs: readonly AssetOutput[] = [];
    let made: ReturnType<typeof layerOf>;
    beforeAll(() => {
        outputs = re4Extractor().buildAsset('map.r101', discs);
        made = layerOf(outputs);
    });
    const pin = (id: string): MapLandmark | undefined => made.pins.find(p => p.id === id);
    const state = (flags: Record<string, boolean>, flagSets: Record<string, number[]> = {}): GameState => ({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: 'r101', position: null, objectives: {}, flags, flagSets });

    it('REFOUR-04: is its picture, a mesh and an outline in one frame, the mesh’s atlas before its picture', () => {
        expect(outputs.map(o => (o.kind === 'image' ? `image ${o.purpose}` : o.kind))).toEqual(['image atlas', 'mesh', 'image map', 'floorplan', 'location']);
        expect(made.layer).toMatchObject({ id: 'r101', name: 'Village', svg: 'maps/r101.svg' });
        expect(made.layer.rooms).toContain(spotId([1000, 0, 500]));
        /* a room that takes one map goes by its number */
        expect(layerOf(re4Extractor().buildAsset('map.r103', discs)).layer).toMatchObject({ id: 'r103', rooms: [0x103] });
        const picture = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
        if (picture?.kind !== 'image') throw new Error('no picture');
        const [scale, , tx, , , ty] = made.layer.affine;
        const colourAt = (x: number, z: number) => {
            const px = (v: number) => Math.round((v * picture.width) / 1000);
            const at = (px(scale * z + ty) * picture.width + px(scale * x + tx)) * 4;
            return [...picture.pixels.subarray(at, at + 4)];
        };
        const [red = 0, green = 0, blue = 0, alpha] = colourAt(1000, 500);
        expect(alpha).toBe(255);
        expect(red).toBeGreaterThan(2 * green);
        expect(green).toBeGreaterThan(blue);
        expect(colourAt(1000, 1300)[3]).toBe(0);
    });

    it('REFOUR-05: a way out opens the room it leads to, and is told by name once that was entered', () => {
        expect(pin('way_0')).toMatchObject({ label: 'Way out', kind: 'exit', world: [1900, 0, 500], opensPlace: 'r103', holds: 'Leads to: Farm.' });
        const revealed = pin('way_0')?.holdsRevealWhen;
        expect(revealed && evaluate(revealed, state({ [enteredFlag(0x103)]: false }))).toBe('unmet');
        expect(revealed && evaluate(revealed, state({ [enteredFlag(0x103)]: true }))).toBe('met');
        /* a side game's room is no place of the story's */
        expect(pin('way_1')).not.toHaveProperty('opensPlace');
    });

    it('REFOUR-06: an item is named by the player’s own disc, once a spot, without what scripts hold back', () => {
        expect(made.pins.filter(p => p.id.startsWith('item_')).map(p => [p.id, p.label, p.category])).toEqual([['item_1', 'Ammo', 'supplies'], ['item_2', 'Gem', 'treasure']]);
        expect(pin('item_2')?.context).toBe('Out of reach: shoot it down.');
        const taken = pin('item_1')?.collectedBy;
        expect(taken && evaluate(taken, state({}, { 'items.taken': [0, 0, 0, 0, 0, 0x80] }))).toBe('met');
    });

    it('REFOUR-07: typewriters, ladders, medallions, and one merchant though two lists have him', () => {
        expect(made.pins.filter(p => !/^(item|way)_/.test(p.id)).map(p => [p.id, p.label])).toEqual([
            ['typewriter_0', 'Typewriter'],
            ['ladder_0', 'Ladder'],
            ['merchant', 'Merchant'],
            ['medallion_7', 'Blue medallion'],
        ]);
    });

    it('REFOUR-08: the room and every pin in it wait until it was entered', () => {
        expect(made.location.reachedWhen).toEqual({ flag: enteredFlag(0x101) });
        expect(made.pins.every(p => p.area === 'r101')).toBe(true);
    });

    it('stops with why for a part it doesn’t have, and a room on no disc here', () => {
        expect(() => re4Extractor().buildAsset('map.r999', discs)).toThrow(/no part/);
        expect(() => re4Extractor().buildAsset('map.r201', discs)).toThrow(/no disc here has r201/);
        expect(() => re4Extractor().buildAsset('map.r101', [])).toThrow(/gone/);
    });
});

describe('REFOUR-19: a bridge over the room', () => {
    /* a blue road 3 m up that ends over the red floor's far end, 2 m in */
    const ROAD = [[18_000, 3000, 0], [18_000, 3000, 10_000], [32_500, 3000, 10_000], [32_500, 3000, 0]] as const;
    const [e, f, g, h] = ROAD;
    const built = {
        collision: buildCollision([{ points: [a, b, c] }, { points: [a, c, d] }, { points: [e, f, g] }, { points: [e, g, h] }]),
        scenery: buildScene({
            pieces: [{}],
            models: [
                buildModel([
                    { texture: 0, op: 0x80, corners: SQUARE.map(at => ({ at })) },
                    { texture: 1, op: 0x80, corners: ROAD.map(at => ({ at })) },
                ]),
            ],
            textures: [buildTextures([[200, 40, 30, 255], [20, 40, 200, 255]])],
        }),
    };
    const files = new Map([
        ['St1/r101.das', das([doorArea(0x103, [1000, 5000], [1, 0, 1])], [], [], built)],
        ['St1/r103.das', das([doorArea(0x101, [0, 0], [1000, 0, 5000]), doorArea(0x101, [0, 0], [30_000, 3000, 5000])])],
        ['etc/core.das', core],
    ]);
    for (let i = 0; i < 10; i++) files.set(`etc/emleon0${i}.esl`, buildPeople([]));

    it('has a map from the sky and one of the floor below, up to the edge of the road that is left', () => {
        const outputs = re4Extractor().buildAsset('map.r101', [inputFile('one.iso', buildDisc(RE4_US_BUILD, files))]);
        const place = outputs.find(o => o.kind === 'location');
        const layers = place?.kind === 'location' ? (place.location.map?.layers ?? []) : [];
        expect(layers.map(l => [l.id, l.name, l.svg])).toEqual([['r101', 'Upper level', 'maps/r101.svg'], ['r101-2', 'Lower level', 'maps/r101-2.svg']]);
        expect(layers[1]?.affine).toEqual(layers[0]?.affine);
        const bluer = layers.map(({ id, affine }) => {
            const picture = outputs.find(o => o.kind === 'image' && o.purpose === 'map' && o.id === id);
            if (picture?.kind !== 'image') throw new Error('no picture');
            const px = (v: number) => Math.round((v * picture.width) / 1000);
            const at = (px(affine[0] * 500 + affine[5]) * picture.width + px(affine[0] * 1950 + affine[2])) * 4;
            return (picture.pixels[at + 2] ?? 0) > (picture.pixels[at] ?? 0);
        });
        expect(bluer).toEqual([true, false]);
    });
});

it('REFOUR-20: a dark room’s mesh is made as light as its picture', () => {
    const dark = buildScene({ pieces: [{}], models: [buildModel([{ texture: 0, op: 0x80, corners: SQUARE.map(at => ({ at })) }])], textures: [buildTextures([[24, 24, 24, 255]])] });
    const files = new Map([
        ['St1/r101.das', das([doorArea(0x103, [19_000, 5000], [1, 0, 1])], [], [], { collision, scenery: dark })],
        ['St1/r103.das', das([doorArea(0x101, [0, 0], [1000, 0, 5000])])],
        ['etc/core.das', core],
    ]);
    for (let i = 0; i < 10; i++) files.set(`etc/emleon0${i}.esl`, buildPeople([]));
    const outputs = re4Extractor().buildAsset('map.r101', [inputFile('one.iso', buildDisc(RE4_US_BUILD, files))]);
    /* the greys that aren't the atlas's white corner */
    const greysOf = (purpose: 'map' | 'atlas'): number[] => {
        const picture = outputs.find(o => o.kind === 'image' && o.purpose === purpose);
        return picture?.kind === 'image' ? [...new Set(picture.pixels.filter((v, i) => i % 4 === 0 && v > 0 && v < 255))] : [];
    };
    expect(Math.max(...greysOf('map'))).toBeGreaterThan(65);
    expect(Math.max(...greysOf('atlas'))).toBeGreaterThan(65);
});

it('REFOUR-08: no two rooms share a number or a name', () => {
    expect(new Set(ROOMS.map(r => roomId(r.no))).size).toBe(ROOMS.length);
    expect(new Set(ROOMS.map(r => r.name)).size).toBe(ROOMS.length);
});
