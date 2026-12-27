import { isValidAssetOutput } from '@gameslate/sdk';
import { currentLocationFirst } from '@gameslate/sdk/assets-core';
import { describe, expect, it } from 'vitest';
import { inputFile, writer } from '../../gamecube/fixtures/fake-disc.js';
import { buildStageDisc, floorModel, lightChunks, multEntry, paleEntry, SEA_POI_ROOMS, square, wall } from '../fixtures/fake-stage.js';
import { TWW_ALL_GROUPS } from '../evidence.js';
import { TWW_GALLERY_HALLS } from '../figurines.js';
import { fakeTwwMem1, fakeTwwMemory } from '../fixtures/fake-tww.js';
import { readTwwRaw, twwSource, twwState } from '../source.js';
import { placeOfExit, TWW_DISC_BUILD, twwExtractor } from './assets.js';

const readTwwRawOrThrow = (memory: Parameters<typeof readTwwRaw>[0]) => {
    const raw = readTwwRaw(memory, TWW_ALL_GROUPS);
    if (!raw) throw new Error('no read');
    return raw;
};

/* islands stand above the sea's surface (y = 1), which the maps leave as sea */
const ISLAND_Y = 200;

/* a hand-made disc: Link's House (one room, its door out to Windfall's sector: the pairings are
 * the test's, not the game's), two of the Savage Labyrinth's stages, a stage whose one room has no
 * collision, and the sea's rooms: the open sea (0), Windfall (11) and Outset (44), and those the
 * whole sea's fairies and statues stand in (SEA_POI_ROOMS) */
const disc = buildStageDisc('GZLE01.00', {
    LinkRM: { 0: { tris: [...square(0, 0, 500, 500), wall(500, 200, 0)], exits: [{ stage: 'sea', room: 11 }] } },
    Abesso: { 0: { exits: [] } },
    A_umikz: { 0: { exits: [] } },
    /* the Labyrinth's parts repeat a room number on the same ground; part 2's room 1 leads out */
    Cave09: { 0: { tris: square(0, 0, 100, 100) }, 1: { tris: square(0, 0, 100, 100) } },
    Cave10: { 1: { tris: [...square(0, 0, 100, 100), wall(100, 50, 0)], exits: [{ stage: 'sea', room: 44 }] } },
    Cave11: { 0: { tris: square(0, 0, 100, 100) } },
    sea: {
        ...SEA_POI_ROOMS,
        0: { tris: square(-1000, -1000, 1000, 1000, -500) },
        11: { tris: square(-1000, -201000, 1000, -199000, ISLAND_Y), exits: [] },
        44: {
            tris: [...square(-205000, 295000, -195000, 305000, ISLAND_Y), wall(-200000, 296000, 0), wall(-199000, 296000, 1), wall(-198000, 296000, 2)],
            exits: [{ stage: 'Obshop', room: 0 }, { stage: 'sea', room: -1 }, { stage: 'A_mori', room: 0 }],
        },
    },
});
const inputs = [inputFile('notes.txt', new Uint8Array(4)), inputFile('Wind Waker.iso', disc)];

describe('The Wind Waker extractor', () => {
    it('TWW-07, TWW-14, TWW-44: lists a map for each place with rooms, and one for the whole sea that builds every sector', () => {
        const list = twwExtractor().listAssets(inputs, 'folder');
        expect(list.assets.map(a => a.id).filter(id => !id.startsWith('render.') && !id.startsWith('actor.') && !id.startsWith('figurines.')).sort()).toEqual([
            'foes',
            'icons',
            'map.cabana-interior',
            'map.links-house',
            'map.savage-labyrinth',
            'map.the-great-sea',
            'pictures.characters',
            'pictures.enemies',
        ]);
        expect(list.assets.find(a => a.id === 'map.the-great-sea')?.label).toBe('Map: The Great Sea and its 49 sectors');
        expect(list.assets.find(a => a.id === 'map.links-house')?.label).toBe("Map: Link's House");
        expect(list.notes).toContain("Beedle's Shop Ship: no rooms on the disc, so no map");
        expect(list.notes).not.toContain("Link's House: no rooms on the disc, so no map");
        expect(list.notes).toContain("Sea During Pirate Ship Ride To Forsaken Fortress: a cutscene's stage, no ground to draw");
        expect(list.notes.filter(n => !n.endsWith(': no rooms on the disc, so no map') && !n.endsWith(', so no textured map') && !n.endsWith(', so no picture'))).toEqual([
            "Sea During Pirate Ship Ride To Forsaken Fortress: a cutscene's stage, no ground to draw",
        ]);
    });

    it("TWW-07, TWW-08, TWW-44: builds every sector's map with the whole sea, the sea first and its island second, its exits named for the places they lead to", () => {
        const outputs = twwExtractor().buildAsset('map.the-great-sea', inputs);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        const floorplans = outputs.filter(o => o.kind === 'floorplan').map(o => o.id);
        expect(floorplans).toEqual(['the-great-sea', 'windfall-island', 'outset-island']);
        const outset = outputs.find(o => o.kind === 'location' && o.id === 'outset-island');
        if (outset?.kind !== 'location') throw new Error('no Outset');
        const [sea, island] = outset.location.map?.layers ?? [];
        expect([sea?.id, sea?.svg, island?.id]).toEqual(['outset-island.sea', 'maps/the-great-sea.svg', 'outset-island']);
        expect(island?.landmarks.filter(l => l.kind === 'exit').map(l => l.label)).toEqual(["To Beedle's Shop Ship", 'To The Great Sea', 'To Outset Island Fairy Woods']);
        /* every sector the disc has a room for is a place with the sea on it, the open sea's room none */
        const places = outputs.filter(o => o.kind === 'location').map(o => o.id);
        expect(places).toHaveLength(1 + Object.keys(SEA_POI_ROOMS).length + 1);
        expect(places).toContain('two-eye-reef');
    });

    it('TWW-44, TWW-46: pins on the whole sea each Great Fairy, each Tingle Statue (the tower’s at its actor), and the Big Octo', () => {
        const outputs = twwExtractor().buildAsset('map.the-great-sea', inputs);
        const sea = outputs.find(o => o.kind === 'location' && o.id === 'the-great-sea');
        if (sea?.kind !== 'location') throw new Error('no sea');
        const byCategory = (c: string) => sea.location.map?.layers[0]?.landmarks.filter(l => l.category === c).map(l => l.label);
        expect(byCategory('great-fairies')).toHaveLength(7);
        expect(byCategory('tingle-statues')).toEqual(['Dragon Tingle Statue', 'Forbidden Tingle Statue', 'Goddess Tingle Statue', 'Earth Tingle Statue', 'Wind Tingle Statue']);
        expect(byCategory('big-octos')).toEqual(['Big Octo']);
    });

    /* the labels of one kind of pin on a built map's first layer */
    const pinLabels = (id: string, kind: string) => {
        const outputs = twwExtractor().buildAsset(id, inputs);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        const location = outputs.find(o => o.kind === 'location');
        if (location?.kind !== 'location') throw new Error(`${id} built no location`);
        return location.location.map?.layers[0]?.landmarks.filter(l => l.kind === kind).map(l => l.label);
    };

    it("builds a stage, its door named for the sector it opens on", () =>
        expect(pinLabels('map.links-house', 'exit')).toEqual(['To Windfall Island']));

    it('builds the whole chart, a name for each sector with an island and none for the open sea (MAP-31)', () => {
        const outputs = twwExtractor().buildAsset('map.the-great-sea', inputs);
        const location = outputs.find(o => o.kind === 'location');
        if (location?.kind !== 'location') throw new Error('the sea built no location');
        expect(location.location.map?.layers[0]?.placeNames?.map(n => n.label).filter(l => l.endsWith('Island'))).toEqual(['Windfall Island', 'Outset Island']);
        expect(pinLabels('map.the-great-sea', 'poi')?.filter(l => l.endsWith('Island'))).toEqual([]);
    });

    it('refuses to build a listed map whose rooms have nothing to draw', () =>
        expect(() => twwExtractor().buildAsset('map.cabana-interior', inputs)).toThrow(
            /Cabana Interior: its rooms have nothing to draw/,
        ));

    it('says why it builds nothing without the US first-revision disc, and refuses an unknown asset', () => {
        const rev2 = buildStageDisc('GZLE01.02', { LinkRM: { 0: { tris: square(0, 0, 1, 1) } } });
        expect(twwExtractor().listAssets([inputFile('ww.iso', rev2)], 'folder').notes).toEqual([
            "The Wind Waker GZLE01.02 isn't the disc GameSlate reads: only GZLE01.00 (the US disc's first revision)",
        ]);
        expect(twwExtractor().listAssets([inputFile('ww.rvz', disc)], 'folder')).toEqual({
            assets: [],
            notes: ['no GZLE01.00 disc image (.iso or .gcm) in these files'],
        });
        expect(() => twwExtractor().buildAsset('map.nowhere', inputs)).toThrow(/no asset map.nowhere/);
        expect(() => twwExtractor().buildAsset('map.outset-island', [])).toThrow(/no GZLE01.00 disc image/);
    });

    it("TWW-25, TWW-26: pins a room's chests (its own and those its stage's file places in it), enemies and characters, each chest under its stage's save table", () => {
        const withActors = buildStageDisc(
            'GZLE01.00',
            {
                LinkRM: {
                    0: {
                        tris: square(0, 0, 1000, 1000),
                        actors: {
                            ACTR: [{ name: 'Ls1', pos: [100, 0, 100] }, { name: 'kusax7', pos: [200, 0, 200] }],
                            ACT2: [{ name: 'Bk', pos: [900, 0, 900] }],
                            TRES: [{ name: 'takara', params: 3 << 7, pos: [500, 0, 500], angle: [0, 0, 0x0700] }],
                        },
                    },
                    1: { tris: square(1000, 0, 2000, 1000) },
                },
            },
            {
                /* the stage file's chests name their rooms in the x angle: one here, one in room 1 */
                LinkRM: {
                    saveTable: 11,
                    actors: {
                        TRES: [
                            { name: 'takara2', params: 4 << 7, pos: [300, 0, 700], angle: [0, 0, 0x4c00] },
                            { name: 'takara2', params: 5 << 7, pos: [1500, 0, 500], angle: [1, 0, 0x0100] },
                        ],
                    },
                },
            },
        );
        const outputs = twwExtractor().buildAsset('map.links-house', [inputFile('ww.iso', withActors)]);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        const landmarks = outputs.flatMap(o => (o.kind === 'location' ? (o.location.map?.layers[0]?.landmarks ?? []) : []));
        expect(landmarks.filter(l => l.kind !== 'calibration').map(l => [l.id, l.label, l.category, l.collectedBy])).toEqual([
            ['npc_0_0', 'Aryll', 'npcs', undefined],
            ['enemy_0_2', 'Bokoblin', 'enemies', undefined],
            ['chest_11_3', 'Piece of Heart Chest', 'heart-pieces', { bit: { set: 'tbox', index: 44, mask: 0x08 } }],
            ['chest_11_4', 'Chest', 'chests', { bit: { set: 'tbox', index: 44, mask: 0x10 } }],
            ['chest_11_5', 'Chest', 'chests', { bit: { set: 'tbox', index: 44, mask: 0x20 } }],
        ]);
    });

    it("numbers a Labyrinth part's creature pins by the map's room, so two parts' room 1 keep their own", () => {
        const lab = buildStageDisc('GZLE01.00', {
            Cave09: { 1: { tris: square(0, 0, 100, 100), actors: { ACTR: [{ name: 'Bk', pos: [50, 0, 50] }] } } },
            Cave10: { 1: { tris: square(0, 0, 100, 100), actors: { ACTR: [{ name: 'Bk', pos: [50, 0, 50] }] } } },
            Cave11: { 1: { tris: square(0, 0, 100, 100), actors: { ACTR: [{ name: 'Bk', pos: [50, 0, 50] }] } } },
        });
        const outputs = twwExtractor().buildAsset('map.savage-labyrinth', [inputFile('ww.iso', lab)]);
        const ids = outputs.flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []) : [])).flatMap(l => l.landmarks.filter(p => p.kind === 'enemy').map(p => p.id));
        expect(ids).toEqual(['enemy_101_0', 'enemy_201_0', 'enemy_301_0']);
    });

    it("refuses a stage whose file places a chest in a room it hasn't: the chest would be on no map", () => {
        const lost = buildStageDisc(
            'GZLE01.00',
            { LinkRM: { 0: { tris: square(0, 0, 1000, 1000) } } },
            { LinkRM: { saveTable: 2, actors: { TRES: [{ name: 'takara2', params: 6 << 7, pos: [700, 0, 700], angle: [7, 0, 0x0100] }] } } },
        );
        expect(() => twwExtractor().buildAsset('map.links-house', [inputFile('ww.iso', lost)])).toThrow(/LinkRM: its file places chests in rooms 7/);
    });

    it("TWW-11: splits a dungeon into its stage's floors, and refuses a stage room with floors of its own", () => {
        const floors = { M_NewD2: { type: 1, floors: [{ lowerY: -1000, floorNo: 128, rooms: [0] }, { lowerY: 500, floorNo: 129, rooms: [1] }] } };
        const cavern = buildStageDisc(
            'GZLE01.00',
            { M_NewD2: { 0: { tris: square(0, 0, 100, 100, 0) }, 1: { tris: square(0, 0, 100, 100, 1000) } } },
            floors,
        );
        const outputs = twwExtractor().buildAsset('map.dragon-roost-cavern', [inputFile('ww.iso', cavern)]);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        expect(outputs.map(o => `${o.kind}:${o.id}`)).toEqual([
            'floorplan:dragon-roost-cavern.2f',
            'floorplan:dragon-roost-cavern.1f',
            'location:dragon-roost-cavern',
        ]);
        const own = buildStageDisc(
            'GZLE01.00',
            { M_NewD2: { 0: { tris: square(0, 0, 100, 100, 0), floors: [{ lowerY: 0, floorNo: 128, rooms: [0] }] } } },
            floors,
        );
        expect(() => twwExtractor().buildAsset('map.dragon-roost-cavern', [inputFile('ww.iso', own)])).toThrow(
            /Room0.arc: the room has floors of its own/,
        );
        /* a sea sector's own floors don't stop its map */
        const sector = buildStageDisc('GZLE01.00', {
            sea: { ...SEA_POI_ROOMS, 1: { tris: square(-345000, -345000, -340000, -340000, ISLAND_Y), floors: [{ lowerY: 0, floorNo: 128, rooms: [1] }] } },
        });
        expect(twwExtractor().buildAsset('map.the-great-sea', [inputFile('ww.iso', sector)]).every(isValidAssetOutput)).toBe(true);
    });

    it("TWW-14: draws the Savage Labyrinth's rooms a layer each, numbered as the state reports them", () => {
        const outputs = twwExtractor().buildAsset('map.savage-labyrinth', inputs);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        const location = outputs.find(o => o.kind === 'location');
        if (location?.kind !== 'location') throw new Error('no location');
        const layers = location.location.map?.layers ?? [];
        expect(layers.map(l => [l.id, l.name, l.rooms, l.priority])).toEqual([
            ['savage-labyrinth.100', 'Savage Labyrinth - Part 1, room 0', [100], 1],
            ['savage-labyrinth.101', 'Savage Labyrinth - Part 1, room 1', [101], 2],
            ['savage-labyrinth.201', 'Savage Labyrinth - Part 2, room 1', [201], 3],
            ['savage-labyrinth.300', 'Savage Labyrinth - Part 3, room 0', [300], 4],
        ]);
        expect(outputs.filter(o => o.kind === 'floorplan').map(o => o.id)).toEqual(layers.map(l => l.id));
        /* the decoder's room for each part's room picks that room's layer */
        const roomOf = (stage: string, stayNo: number) =>
            twwState(readTwwRawOrThrow(fakeTwwMemory(fakeTwwMem1({ stage, stayNo }))), 1, TWW_ALL_GROUPS).position?.roomId;
        expect(layers.find(l => l.rooms.includes(roomOf('Cave10', 1) ?? -1))?.id).toBe('savage-labyrinth.201');
        expect(layers.find(l => l.rooms.includes(roomOf('Cave09', 1) ?? -1))?.id).toBe('savage-labyrinth.101');
        /* each room's own exits, on its own layer */
        expect(layers.map(l => l.landmarks.filter(p => p.kind === 'exit').map(p => p.label))).toEqual([[], [], ['To Outset Island'], []]);
    });

    it("refuses the Labyrinth's map when one of its stages has no rooms, or a room nothing to draw", () => {
        const twoParts = buildStageDisc('GZLE01.00', {
            Cave10: { 1: { tris: square(0, 0, 100, 100) } },
            Cave11: { 0: { tris: square(0, 0, 100, 100) } },
        });
        expect(() => twwExtractor().buildAsset('map.savage-labyrinth', [inputFile('ww.iso', twoParts)])).toThrow(
            /Savage Labyrinth: Cave09 has no rooms on the disc/,
        );
        const bare = buildStageDisc('GZLE01.00', {
            Cave09: { 0: { tris: square(0, 0, 100, 100) } },
            Cave10: { 0: { exits: [] } },
            Cave11: { 0: { tris: square(0, 0, 100, 100) } },
        });
        expect(() => twwExtractor().buildAsset('map.savage-labyrinth', [inputFile('ww.iso', bare)])).toThrow(/Cave10 room 0 has no ground to draw/);
    });

    it('lists no Labyrinth map for a disc without its rooms, and says so', () => {
        const none = buildStageDisc('GZLE01.00', { LinkRM: { 0: { tris: square(0, 0, 100, 100) } } });
        const list = twwExtractor().listAssets([inputFile('ww.iso', none)], 'folder');
        expect(list.assets.map(a => a.id).filter(id => !id.startsWith('actor.') && !id.startsWith('figurines.'))).toEqual(['map.links-house', 'render.links-house', 'icons', 'foes', 'pictures.characters', 'pictures.enemies']);
        /* as the icons, the figurines' assets are listed on any disc of the game: one without the gallery's archives throws at build */
        expect(list.assets.filter(a => a.id.startsWith('figurines.'))).toHaveLength(TWW_GALLERY_HALLS.length);
        expect(list.notes).toContain('Savage Labyrinth: no rooms on the disc, so no map');
    });

    it("refuses the Labyrinth's map when one of its stages has floors: no layer would draw them", () => {
        const floored = buildStageDisc(
            'GZLE01.00',
            {
                Cave09: { 0: { tris: square(0, 0, 100, 100) }, 1: { tris: square(0, 0, 100, 100, 1000) } },
                Cave10: { 0: { tris: square(0, 0, 100, 100) } },
                Cave11: { 0: { tris: square(0, 0, 100, 100) } },
            },
            { Cave09: { floors: [{ lowerY: -1000, floorNo: 128, rooms: [0] }, { lowerY: 500, floorNo: 129, rooms: [1] }] } },
        );
        expect(() => twwExtractor().buildAsset('map.savage-labyrinth', [inputFile('ww.iso', floored)])).toThrow(/Cave09 has floors/);
    });

    it('refuses a stage map without its stage archive or its stage.dzs, and to list the disc, whose textured map would read its light there', () => {
        const rooms = { LinkRM: { 0: { tris: square(0, 0, 100, 100) } } };
        for (const [without, message] of [['archive', /LinkRM has no stage archive/], ['dzs', /LinkRM's stage archive has no stage.dzs/]] as const) {
            const d = buildStageDisc('GZLE01.00', rooms, { LinkRM: { without } });
            expect(() => twwExtractor().buildAsset('map.links-house', [inputFile('ww.iso', d)])).toThrow(message);
            expect(() => twwExtractor().listAssets([inputFile('ww.iso', d)], 'folder')).toThrow(message);
        }
    });

    it('reads only the disc the live source reads', () =>
        expect([...twwSource.supportedBuildIds.keys()]).toEqual([TWW_DISC_BUILD]));

    it('names an exit by its place, a sea exit without a sector as the Great Sea', () => {
        expect(placeOfExit({ stage: 'sea', room: 11 })).toBe('Windfall Island');
        expect(placeOfExit({ stage: 'sea', room: -1 })).toBe('The Great Sea');
        expect(placeOfExit({ stage: 'sea', room: 0 })).toBe('The Great Sea');
        expect(() => placeOfExit({ stage: 'sea', room: 50 })).toThrow(/the Great Sea has no room 50/);
        expect(placeOfExit({ stage: 'Obshop', room: 0 })).toBe("Beedle's Shop Ship");
        expect(() => placeOfExit({ stage: 'Nowhere', room: 0 })).toThrow(/stage "Nowhere" is in no place/);
    });
});

const model = (data: Uint8Array) => new Map([['bdl/model.bdl', data]]);
const lit = lightChunks([paleEntry([])], Array.from({ length: 45 }, () => 0));

/* the hand-made disc again, its rooms with models: Link's House's floor as its collision, Outset's
 * island modelled about its sector's middle and placed there by the sea's MULT, a Labyrinth room;
 * the sea's pin rooms too, so its whole map builds */
const texturedDisc = buildStageDisc(
    'GZLE01.00',
    {
        LinkRM: { 0: { tris: square(0, 0, 500, 500), exits: [], models: model(floorModel(0, 0, 500, 500, 0)) } },
        Cave09: { 0: { tris: square(0, 0, 100, 100), models: model(floorModel(0, 0, 100, 100, 0)) }, 1: { tris: square(0, 0, 100, 100) } },
        Cave10: { 1: { tris: square(0, 0, 100, 100) } },
        Cave11: { 0: { tris: square(0, 0, 100, 100) } },
        sea: {
            ...SEA_POI_ROOMS,
            0: { tris: square(-1000, -1000, 1000, 1000, -500) },
            44: {
                tris: [...square(-205000, 295000, -195000, 305000, ISLAND_Y), wall(-200000, 296000, 0)],
                exits: [{ stage: 'A_mori', room: 0 }],
                models: model(floorModel(-5000, -5000, 5000, 5000, ISLAND_Y)),
            },
            /* an island with collision and no model, as the Tower of the Gods' sector has */
            11: { tris: square(-1000, -201000, 1000, -199000, ISLAND_Y), exits: [] },
        },
    },
    {
        LinkRM: { chunks: lit },
        Cave09: { chunks: lit },
        sea: { chunks: [...lit, { tag: 'MULT', entries: [multEntry(44, -200000, 300000, 0)] }] },
    },
);
const texturedInputs = [inputFile('Wind Waker.iso', texturedDisc)];

/* Link's House's room 1, the Labyrinth's room 101 (Cave09's room 1) and Outset's sector (the sea's
 * room 44) name a colour set past stage.dzs's end, as Bird's Peak Rock Cave's rooms 3 to 6 do on
 * the US disc; Link's House's room 0, Cave09's room 0 and the sea's other rooms are whole */
const OUTSET = 44;
const PAST_THE_FILE = 200;
const offFile = (rooms: number[]) => [
    { tag: 'Pale', entries: [paleEntry([])] },
    { tag: 'Colo', entries: [writer().raw([0, 0, 0, 0, 0, 0, 0, 0]).f32(0).done()] },
    { tag: 'EnvR', entries: rooms.map(set => Uint8Array.from(Array.from({ length: 8 }, () => set))) },
];
const partlyDark = buildStageDisc(
    'GZLE01.00',
    {
        LinkRM: {
            0: { tris: square(0, 0, 500, 500), exits: [], models: model(floorModel(0, 0, 500, 500, 0, 230)) },
            1: { tris: square(600, 0, 700, 100), models: model(floorModel(600, 0, 700, 100, 0, 120)) },
        },
        Cave09: { 0: { tris: square(0, 0, 100, 100), models: model(floorModel(0, 0, 100, 100, 0)) }, 1: { tris: square(0, 0, 100, 100) } },
        sea: { [OUTSET]: { tris: square(-205000, 295000, -195000, 305000, ISLAND_Y), exits: [], models: model(floorModel(-5000, -5000, 5000, 5000, ISLAND_Y)) } },
    },
    {
        LinkRM: { chunks: offFile([0, PAST_THE_FILE]) },
        Cave09: { chunks: offFile([0, PAST_THE_FILE]) },
        sea: { chunks: offFile(Array.from({ length: OUTSET + 1 }, (_, r) => (r === OUTSET ? PAST_THE_FILE : 0))) },
    },
);

/* the textured outputs' kinds and ids, in order */
const outputIds = (id: string) => twwExtractor().buildAsset(id, texturedInputs).map(o => `${o.kind}:${o.id}${o.kind === 'image' ? `:${o.purpose}` : ''}`);

describe("a build starts with Link's place", () => {
    const parts = twwExtractor().listAssets(texturedInputs, 'folder').assets;

    it('TWW-61, TWW-63: lists every plain map, then every textured one, then the pictures', () => {
        const kinds = parts.map(p => p.id.replace(/\..*/, '')).filter((kind, i, all) => kind !== all[i - 1]);
        expect(kinds).toEqual(['map', 'render', 'icons', 'foes', 'pictures', 'figurines']);
    });

    it("TWW-61: the core builds Link's place first, plain then textured, a sector's from the whole sea's part", () => {
        const first = (place: string) => {
            const count = parts.filter(p => p.locations?.includes(place)).length;
            return currentLocationFirst(parts, place).slice(0, count).map(p => p.id);
        };
        expect(first('links-house')).toEqual(['map.links-house', 'render.links-house']);
        expect(first('outset-island')).toEqual(['map.the-great-sea', 'render.outset-island']);
        expect(first('windfall-island')).toEqual(['map.the-great-sea']);
        expect(first('the-great-sea')).toEqual(['map.the-great-sea']);
        expect(first('savage-labyrinth')).toEqual(['map.savage-labyrinth', ...['100', '101', '201', '300'].map(r => `render.savage-labyrinth.${r}`)]);
        for (const p of parts.filter(p => /^(map|render)\./.test(p.id))) expect(p.locations, p.id).toBeDefined();
    });

    it("TWW-61: a place's textured part hands in the same entry as its plain one", () => {
        const entry = (id: string) => twwExtractor().buildAsset(id, texturedInputs).filter(o => o.kind === 'location');
        expect(entry('map.links-house')).toHaveLength(1);
        expect(entry('render.links-house')).toEqual(entry('map.links-house'));
        expect(entry('render.savage-labyrinth.100')).toEqual(entry('map.savage-labyrinth'));
    });
});

describe('textured maps', () => {
    it("TWW-28: lists a textured map for each map but the sea chart's and an island with no model, the Savage Labyrinth's a room each", () => {
        const list = twwExtractor().listAssets(texturedInputs, 'folder');
        const ids = list.assets.filter(a => a.id.startsWith('render.'));
        expect(ids.map(a => a.id).sort()).toEqual([
            'render.links-house',
            'render.outset-island',
            'render.savage-labyrinth.100',
            'render.savage-labyrinth.101',
            'render.savage-labyrinth.201',
            'render.savage-labyrinth.300',
        ]);
        expect(ids.find(a => a.id === 'render.links-house')?.label).toBe("Textured map: Link's House");
        expect(ids.map(a => a.id)).not.toContain('render.windfall-island');
        expect(list.assets.map(a => a.id)).toContain('map.the-great-sea');
        expect(list.notes).toContain('Windfall Island: no model in its room (an actor draws its island), so no textured map');
    });

    it("TWW-28: lists no textured map of a place or room whose light is all past its stage file's end, and keeps its vector map", () => {
        /* Link's House's room 1 (its room 0 whole), the Labyrinth's room 101 (Cave09's room 1) and
         * Outset's sector (the sea's room 44) name a colour set past stage.dzs's end; Cave09's room 0
         * and the sea's other rooms are whole */
        const list = twwExtractor().listAssets([inputFile('ww.iso', partlyDark)], 'folder');
        const ids = list.assets.map(a => a.id);
        expect(ids).toContain('map.links-house');
        expect(ids).toContain('map.savage-labyrinth');
        expect(ids).toContain('render.savage-labyrinth.100');
        expect(ids).not.toContain('render.savage-labyrinth.101');
        expect(ids).toContain('map.the-great-sea');
        expect(ids).not.toContain('render.outset-island');
        expect(list.notes).toContain('Savage Labyrinth room 101: its lighting is read from past the end of its stage file, so no textured map');
        expect(list.notes).toContain('Outset Island: its lighting is read from past the end of its stage file, so no textured map');
        /* the vector map reads no light, and builds */
        expect(twwExtractor().buildAsset('map.links-house', [inputFile('ww.iso', partlyDark)]).every(isValidAssetOutput)).toBe(true);
    });

    it("TWW-28: draws a place whose rooms are lit some in its stage file, some past its end, those rooms' ground in the vector map's floor colour", () => {
        const list = twwExtractor().listAssets([inputFile('ww.iso', partlyDark)], 'folder');
        expect(list.assets.map(a => a.id)).toContain('render.links-house');
        expect(list.notes).toContain("Link's House: room 1 lit from past the end of its stage file, so drawn in the map's floor colour");
        const render = twwExtractor()
            .buildAsset('render.links-house', [inputFile('ww.iso', partlyDark)])
            .find(o => o.kind === 'image' && o.purpose === 'map');
        if (render?.kind !== 'image') throw new Error('no render of Link\'s House');
        const seen = new Set<string>();
        for (let i = 0; i < render.pixels.length; i += 4) {
            const [r = 0, g = 0, b = 0, a] = render.pixels.subarray(i, i + 4);
            if (a === 255) seen.add(r === g && g === b ? `grey ${r > 160 ? 230 : 120}` : 'floor colour');
        }
        /* room 0's model, and room 1's ground in the floor colour: never room 1's own darker model */
        expect(seen).toEqual(new Set(['grey 230', 'floor colour']));
    });

    it('refuses to list a disc whose stage has no light palettes at all, rather than leaving its textured map off', () => {
        const unlit = buildStageDisc('GZLE01.00', { LinkRM: { 0: { tris: square(0, 0, 500, 500), exits: [] } } }, { LinkRM: { chunks: [] } });
        expect(() => twwExtractor().listAssets([inputFile('ww.iso', unlit)], 'folder')).toThrow(/no light palettes/);
    });

    it('TWW-28, TWW-29: builds a layer its mesh, atlas and render, the atlas first, as the core writer takes the first image of an id as the atlas', () => {
        const outputs = twwExtractor().buildAsset('render.links-house', texturedInputs);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        expect(outputIds('render.links-house')).toEqual(['image:links-house:atlas', 'mesh:links-house', 'image:links-house:map', 'location:links-house']);
    });

    it("TWW-28, TWW-30: textures a sector's island where the sea's MULT places its model, and leaves the chart layer vector", () => {
        const outputs = twwExtractor().buildAsset('render.outset-island', texturedInputs);
        expect(outputIds('render.outset-island')).toEqual(['image:outset-island:atlas', 'mesh:outset-island', 'image:outset-island:map']);
        const render = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
        if (render?.kind !== 'image') throw new Error('no render');
        /* the island's model, moved onto its collision, covers the render's middle */
        const middle = (Math.floor(render.height / 2) * render.width + Math.floor(render.width / 2)) * 4;
        expect(render.pixels[middle + 3]).toBe(255);
        expect(render.pixels[middle]).not.toBe(0x3d);
    });

    it("TWW-28, TWW-44: gives each textured layer a vector layer of its id in its place, a sector's in the whole sea's asset", () => {
        /* the core pairs them by layer id across every asset's places, so a sector's island,
         * built by the sea's asset since TWW-44, is found there and not in a map of its own */
        const extractor = twwExtractor();
        const listed = extractor.listAssets(texturedInputs, 'folder').assets.map(a => a.id);
        const placeLayers = new Map<string, string[]>();
        for (const id of listed.filter(a => a.startsWith('map.')))
            for (const o of extractor.buildAsset(id, texturedInputs)) if (o.kind === 'location') placeLayers.set(o.id, (o.location.map?.layers ?? []).map(l => l.id));
        expect(listed).not.toContain('map.outset-island');
        for (const id of listed.filter(a => a.startsWith('render.'))) {
            const place = /^render\.([a-z0-9-]+)/.exec(id)?.[1] ?? '';
            for (const o of extractor.buildAsset(id, texturedInputs)) if (o.kind !== 'location') expect(placeLayers.get(place), `${id} ${o.id}`).toContain(o.id);
        }
    });

    it("TWW-28: renders each floor of a dungeon from its own height band, not the floor above's or below's", () => {
        /* one room across two floors: 1F's ground and a light grey floor at the west, 2F's ground
         * and a dark grey floor at the east, a floor up */
        const cavern = buildStageDisc(
            'GZLE01.00',
            {
                M_NewD2: {
                    0: {
                        tris: [...square(0, 0, 100, 100, 0), ...square(200, 0, 300, 100, 1000)],
                        models: new Map([
                            ['bdl/model.bdl', floorModel(0, 0, 100, 100, 0, 230)],
                            ['bdl/model1.bdl', floorModel(200, 0, 300, 100, 1000, 120)],
                        ]),
                    },
                },
            },
            { M_NewD2: { type: 1, floors: [{ lowerY: -1000, floorNo: 128, rooms: [0] }, { lowerY: 500, floorNo: 129, rooms: [0] }], chunks: lit } },
        );
        const outputs = twwExtractor().buildAsset('render.dragon-roost-cavern', [inputFile('ww.iso', cavern)]);
        const greys = (id: string): Set<number> => {
            const img = outputs.find(o => o.kind === 'image' && o.purpose === 'map' && o.id === id);
            if (img?.kind !== 'image') throw new Error(`no render of ${id}`);
            const seen = new Set<number>();
            for (let i = 0; i < img.pixels.length; i += 4) {
                const [r, g, b, a] = img.pixels.subarray(i, i + 4);
                if (a !== 255 || r === undefined) continue;
                seen.add(r === g && g === b ? (r > 160 ? 230 : 120) : 0);
            }
            return seen;
        };
        /* 0: the floor colour of ground no model covers, which would be the other floor's */
        expect(greys('dragon-roost-cavern.1f')).toEqual(new Set([230]));
        expect(greys('dragon-roost-cavern.2f')).toEqual(new Set([120]));
    });

    it("TWW-28: builds one room of the Savage Labyrinth a textured layer, and refuses an asset it doesn't list", () => {
        expect(outputIds('render.savage-labyrinth.100')).toEqual(['image:savage-labyrinth.100:atlas', 'mesh:savage-labyrinth.100', 'image:savage-labyrinth.100:map', 'location:savage-labyrinth']);
        expect(() => twwExtractor().buildAsset('render.the-great-sea', texturedInputs)).toThrow(/no asset render.the-great-sea/);
        expect(() => twwExtractor().buildAsset('render.savage-labyrinth', texturedInputs)).toThrow(/no asset render.savage-labyrinth/);
    });
});
