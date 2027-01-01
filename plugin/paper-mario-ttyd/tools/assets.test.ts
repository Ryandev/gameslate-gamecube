import { evaluate, type AssetOutput, type GameState, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildArea, buildMap, buildTextures, call, floor, ttydDisc, wall, type FakeArea, type FakeShape } from '../fixtures/fake-files.js';
import { flagSet } from '../flags.js';
import { ttydPack } from '../pack.js';
import { ROOMS } from '../rooms.js';
import { toMap } from '../units.js';
import { ttydExtractor } from './assets.js';
import { inBytes } from './step-pins.js';

const [WAYS, ITEM, SAVE, HEART, CHEST, PANEL, SHINE, BLOCK, BRICK, SHOP, HIDE] = [
    0x8007a50c, 0x800aa400, 0x80066dd4, 0x800670e4, 0x80067a4c, 0x80064944, 0x80066238, 0x8006663c, 0x8006598c, 0x800ef604, 0x80038468,
];
const flag = (no: number): number => -130000000 + no;
const STORY = -170000000;
const NAMES = { 3: 'Odd Key', 50: 'Bun', 87: 'Shine', 125: 'Star Thing', 240: 'Big Badge', 60: 'Invalid Item' };

/* a street, a house in front of its far left, a red wall behind, and a net far below to catch who falls */
const street: FakeShape = { name: 'street', strip: floor(-500, 500, 0, -100, 200), texture: 'stone' };
const back: FakeShape = { name: 'back', strip: wall(-500, 500, 0, 300, -100), colour: [255, 0, 0, 255] };
const house: FakeShape = { name: 'house', strip: wall(-400, -200, 0, 200, 0), colour: [0, 255, 0, 255] };
const door: FakeShape = { name: 'door', strip: floor(500, 560, 0, 0, 50) };
const DRAWN: FakeShape[] = [
    street, back, house,
    { name: 'lid', strip: wall(-500, 500, 0, 300, 150), colour: [3, 3, 3, 255] },
    { name: 'ship', strip: wall(-100, 100, 0, 250, 100), colour: [0, 0, 255, 255] },
    { name: 'counter', strip: wall(300, 340, 0, 20, 20) },
];
const WALKED: FakeShape[] = [street, back, house, door, { name: 'net', strip: floor(-2000, 2000, -3000, 0, 100) }];

const STANDS = 0x80053158;
const AREA: FakeArea = {
    rooms: { nok_00: 'enter', nok_01: 'enter2' },
    scripts: {
        enter: [
            call(HIDE, 1, 1, 'ship', 1),
            [50, -30000000, { own: 'ways' }],
            call(WAYS),
            call(ITEM, 'i0', 125, 100, 20, 50, 17, flag(40), 0),
            call(ITEM, 'i1', 240, 200, 0, 50, 4, flag(41), 0),
            call(ITEM, 'i2', 121, 210, 0, 50, 16, flag(42), 0),
            call(ITEM, 'i3', 3, 220, 0, 50, 16, 0, 0),
            call(ITEM, 'i4', 50, 230, -1000, 50, 16, flag(44), 0),
            call(ITEM, 'i5', 60, 240, 0, 50, 16, flag(45), 0),
            /* the same thing again, where a later scene moves it */
            call(ITEM, 'i0', 125, -100, 0, 50, 16, flag(40), 0),
            call(SAVE, 's', 0, 60, 0, 0, 0),
            call(HEART, 'h', 10, 60, 60, 0),
            call(CHEST, 'c', -50, 0, 60, 0, 0, { own: 'gives' }, flag(50)),
            call(PANEL, 'p', -60, 0, 70, 'street', 100, flag(51)),
            call(SHINE, 'n', -70, 90, 70, 0, flag(52)),
            call(BLOCK, 'b', -80, 60, 70, 50, 0, flag(53)),
            call(BLOCK, 'b2', -90, 60, 70, 121, 0, flag(54)),
            call(BRICK, 'k', -95, 60, 70, 50, 0, 0, flag(55)),
            call(SHOP, { own: 'shelf' }),
            /* whose job is his room's */
            call(STANDS, inBytes('836d8352836d835246'), 140, 0, 60),
            /* what only a job of the Trouble Center keeps track of, in the first and the last of its flags */
            call(ITEM, 'j0', 3, 300, 0, 50, 16, flag(5405), 0),
            call(CHEST, 'j1', 310, 0, 60, 0, 0, { own: 'gives' }, flag(5421)),
            /* a job's reward, laid out once the job is done; and what the story brings */
            [24, flag(5390), 1],
            call(ITEM, 'j2', 3, 320, 0, 50, 17, flag(5404), 0),
            call(CHEST, 'j3', 325, 0, 60, 0, 0, { own: 'gives' }, flag(5422)),
            [33],
            [29, STORY, 274],
            call(ITEM, 'j4', 3, 330, 0, 50, 16, flag(56), 0),
            [33],
        ],
        enter2: [call(SAVE, 's', 0, 60, 0, 0, 0)],
        gives: [call(ITEM, 'x', 3, 0, 0, 0, 16, 0, 0)],
    },
    exits: { ways: [['door', 'nok_01'], ['door', 'zzz_00']], shelf: [['counter', 'nok_00']] },
};

const disc = ttydDisc(
    {
        'm/nok_00/d': buildMap({ drawn: DRAWN, walked: WALKED, textures: ['stone'] }),
        'm/nok_00/t': buildTextures([0x8410]),
        'm/nok_01/d': buildMap({ drawn: [street, back], walked: [street, back] }),
        'm/jon_00/d': buildMap({ drawn: [street], walked: [street] }),
        'rel/nok.rel': buildArea(AREA),
        'rel/jon.rel': buildArea({ rooms: { jon_00: 'pit' }, scripts: { pit: [call(CHEST, 'c', 0, 0, 0, 0, 0, 0, flag(60))] } }),
    },
    { items: NAMES },
);

function made(room: string) {
    const outputs = ttydExtractor().buildAsset(`map.${room}`, [disc]);
    const place = outputs.find(o => o.kind === 'location');
    const layer = place?.kind === 'location' ? place.location.map?.layers[0] : undefined;
    const picture = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
    const plan = outputs.find(o => o.kind === 'floorplan');
    if (!layer || picture?.kind !== 'image' || plan?.kind !== 'floorplan') throw new Error('no map');
    const [scale = 0, , tx = 0, , , ty = 0] = layer.affine;
    /* the colour the picture has at a place in the room */
    const colourAt = (at: readonly [number, number, number]): number[] => {
        const [x, , z] = toMap(room, at);
        const dots = picture.width / 1000;
        const [u, v] = [Math.round((scale * x + tx) * dots), Math.round((scale * z + ty) * dots)];
        return [...picture.pixels.subarray((v * picture.width + u) * 4, (v * picture.width + u) * 4 + 4)];
    };
    return { outputs, layer, pins: layer.landmarks.filter(p => p.kind !== 'calibration'), plan: plan.drawing, colourAt, scale };
}

const nok = made('nok_00');
const pin = (id: string): MapLandmark | undefined => nok.pins.find(p => p.id === id);

describe('the list of parts', () => {
    it('TTYD-04: has a map for each room on the disc, and names none', () => {
        expect(ttydExtractor().listAssets([disc], 'folder')).toEqual({
            assets: [
                { id: 'icons', label: 'Pictures of what you carry' },
                { id: 'foes', label: 'Notes on the enemies' },
                { id: 'foe-pictures', label: 'Pictures of the enemies' },
                { id: 'people-pictures', label: 'Pictures of the people' },
                { id: 'world-map', label: 'The painted map of the world' },
                { id: 'lists', label: 'Checklists' },
                ...['jon_00', 'nok_00', 'nok_01'].map(id => ({ id: `map.${id}`, label: `Map: ${id}`, locations: [id] })),
            ],
            notes: [],
        });
    });

    it('says what to add when the disc isn’t there, or is another version', () => {
        for (const inputs of [[], [ttydDisc({}, {}, 'G8MP01.00')]]) {
            expect(ttydExtractor().listAssets(inputs, 'folder')).toMatchObject({ assets: [], notes: [expect.stringContaining('G8ME01')] });
        }
    });
});

describe('a room’s map', () => {
    it('TTYD-04, TTYD-58: its shapes with their textures, one picture, one outline and a place, in one frame', () => {
        expect(nok.outputs.map((o: AssetOutput) => (o.kind === 'image' ? o.purpose : o.kind))).toEqual(['atlas', 'mesh', 'map', 'floorplan', 'location']);
        expect(nok.layer).toMatchObject({ id: 'nok_00', name: 'Petalburg: west side', svg: 'maps/nok_00.svg' });
    });

    it('TTYD-22: a place the story goes through says from when; one of the pit’s doesn’t', () => {
        const when = (room: string) => made(room).outputs.flatMap(o => (o.kind === 'location' ? [o.location.reachedWhen] : []));
        expect(when('nok_00')).toEqual([{ counter: 'story', gte: 26 }]);
        expect(when('jon_00')).toEqual([undefined]);
    });

    it('TTYD-02: shows the room from the front, what stands before hiding what lies behind', () => {
        const near = (seen: number[], wanted: number[]): void => seen.forEach((v, i) => expect(Math.abs(v - (wanted[i] ?? 0))).toBeLessThan(6));
        near(nok.colourAt([0, 200, -100]), [255, 0, 0, 255]);
        near(nok.colourAt([0, 0, 180]), [131, 130, 131, 255]);
        near(nok.colourAt([-300, 100, 0]), [0, 255, 0, 255]);
        /* the street behind the house can't be seen */
        near(nok.colourAt([-300, 0, -40]), [0, 255, 0, 255]);
    });

    it('TTYD-03: leaves out black lids, and what the room puts away as it is entered', () => {
        /* the ship stood here, and the lid before all of it */
        expect(nok.colourAt([0, 20, 100])[2]).toBeLessThan(200);
        expect(nok.colourAt([0, 20, 100])[0]).toBeGreaterThan(100);
    });

    it('TTYD-03: fills the page with the room, not with a net far below it', () => {
        expect(nok.scale).toBeGreaterThan(0.8);
        expect(nok.layer.landmarks.filter(p => p.kind === 'calibration')).toHaveLength(3);
    });

    it('TTYD-05: the outline has the floors the picture shows, and the walls behind them', () => {
        const fills = nok.plan.layers.filter(l => l.fill !== undefined);
        expect(fills).toHaveLength(2);
        expect(fills.every(l => l.paths.join('').length > 20)).toBe(true);
    });
});

describe('a room’s pins', () => {
    it('TTYD-06: a way out is at its door and says where it leads', () => {
        const [x, y, z] = toMap('nok_00', [530, 0, 25]);
        expect(pin('way_door')).toMatchObject({ kind: 'exit', label: 'Petalburg: east side', category: 'ways', area: 'nok_01', opensPlace: 'nok_01' });
        expect(pin('way_door')?.world.map(Math.round)).toEqual([x, y, z].map(Math.round));
        expect(nok.pins.filter(p => p.category === 'ways')).toHaveLength(1);
    });

    it('TTYD-06: what lies about is named, once, where it first is; coins, unnamed and unkept things and what waits off stage are not', () => {
        const lying = nok.pins.filter(p => p.id.startsWith('item_'));
        expect(lying.map(p => [p.label, p.category, p.world[0]])).toEqual([['Star Thing', 'stars', 100], ['Big Badge', 'badges', 200], ['Odd Key', 'items', 320], ['Odd Key', 'items', 330]]);
        expect(lying.map(p => p.context)).toEqual([undefined, expect.stringContaining('Hidden'), undefined, undefined]);
    });

    it('TTYD-06: chests, blocks, panels, shine blocks, save and heart blocks and the shop', () => {
        expect(pin('chest_0')).toMatchObject({ label: 'Chest', holds: 'Odd Key', category: 'items' });
        expect(pin('block_0')).toMatchObject({ label: 'Block', holds: 'Bun' });
        expect(pin('block_1')).toBeUndefined();
        expect(pin('brick_0')).toMatchObject({ label: 'Brick', holds: 'Bun' });
        expect(pin('panel_0')).toMatchObject({ label: 'Star Piece', category: 'stars' });
        expect(pin('shine_0')).toMatchObject({ label: 'Shine Sprite', category: 'shines' });
        expect(['save_0', 'heart_0', 'shop_0'].map(id => pin(id)?.spoilerFree)).toEqual([true, true, true]);
        expect(pin('shop_0')?.world[0]).toBe(320);
    });

    it('TTYD-07: each ticks by its own saved flag', () => {
        expect(['item_0', 'item_1', 'chest_0', 'panel_0', 'shine_0', 'block_0', 'brick_0'].map(id => pin(id)?.collectedBy)).toEqual([40, 41, 50, 51, 52, 53, 55].map(flagSet));
        const saved = Array.from({ length: 1024 }, (_, i) => (i === 5 ? 0b10 : 0));
        const state = { flagSets: { saved }, flags: {}, objectives: {} } as unknown as GameState;
        const met = nok.pins.filter(p => p.collectedBy && evaluate(p.collectedBy, state) === 'met');
        expect(met.map(p => p.id)).toEqual(['item_1']);
    });

    it('TTYD-07: what only a job of the Trouble Center keeps track of is not marked: the next job clears it', () => {
        const flags = nok.pins.map(p => JSON.stringify(p.collectedBy));
        expect([5405, 5421].filter(f => flags.includes(JSON.stringify(flagSet(f))))).toEqual([]);
        expect([5404, 5422].filter(f => !flags.includes(JSON.stringify(flagSet(f))))).toEqual([]);
    });

    it('TTYD-06: a job’s reward, and what the story brings, are marked once the game puts them there', () => {
        const hidden = (story: number, flags: readonly number[]): string[] => {
            const saved = Array.from({ length: 1024 }, (_, i) => flags.filter(f => f >> 3 === i).reduce((n, f) => n | (1 << (f & 7)), 0));
            const state = { flagSets: { saved }, flags: {}, objectives: {}, counters: { story } } as unknown as GameState;
            return nok.pins.filter(p => p.hiddenWhen && evaluate(p.hiddenWhen, state) === 'met').map(p => p.id);
        };
        expect(hidden(0, [])).toEqual(['item_2', 'chest_1', 'item_3']);
        expect(hidden(273, [5390])).toEqual(['item_3']);
        expect(hidden(274, [])).toEqual(['item_2', 'chest_1']);
        expect(hidden(274, [5390])).toEqual([]);
    });

    it('TTYD-06: a chest of the pit, which is on one floor of many, is not marked', () => {
        expect(made('jon_00').pins).toEqual([]);
    });

    it('has a switch in the pack for each of its kinds', () => {
        const kinds = new Set(ttydPack.catalogue.pinCategories?.map(c => c.id));
        expect(nok.pins.filter(p => !kinds.has(p.category ?? ''))).toEqual([]);
    });
});

it('every room has one name', () => {
    expect(new Set(ROOMS.map(r => r.id)).size).toBe(ROOMS.length);
    expect(new Set(ROOMS.map(r => r.name)).size).toBe(ROOMS.length);
});
