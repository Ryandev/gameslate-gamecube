import { isValidAssetOutput } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { buildStageDisc, square, wall } from '../fixtures/fake-stage.js';
import { TWW_ALL_GROUPS } from '../evidence.js';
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
 * collision, and three sea rooms: the open sea (0), Windfall (11) and Outset (44) */
const disc = buildStageDisc('GZLE01.00', {
    LinkRM: { 0: { tris: [...square(0, 0, 500, 500), wall(500, 200, 0)], exits: [{ stage: 'sea', room: 11 }] } },
    Abesso: { 0: { exits: [] } },
    A_umikz: { 0: { exits: [] } },
    /* the Labyrinth's parts repeat a room number on the same ground; part 2's room 1 leads out */
    Cave09: { 0: { tris: square(0, 0, 100, 100) }, 1: { tris: square(0, 0, 100, 100) } },
    Cave10: { 1: { tris: [...square(0, 0, 100, 100), wall(100, 50, 0)], exits: [{ stage: 'sea', room: 44 }] } },
    Cave11: { 0: { tris: square(0, 0, 100, 100) } },
    sea: {
        0: { tris: square(-1000, -1000, 1000, 1000, -500) },
        11: { tris: square(-1000, -201000, 1000, -199000, ISLAND_Y), exits: [] },
        44: {
            tris: [...square(-205000, 295000, -195000, 305000, ISLAND_Y), wall(-200000, 296000, 0), wall(-199000, 296000, 1)],
            exits: [{ stage: 'Obshop', room: 0 }, { stage: 'sea', room: -1 }],
        },
    },
});
const inputs = [inputFile('notes.txt', new Uint8Array(4)), inputFile('Wind Waker.iso', disc)];

describe('The Wind Waker extractor', () => {
    it('TWW-07, TWW-14: lists a map for each place with rooms, each sector with an island and the whole sea', () => {
        const list = twwExtractor().listAssets(inputs, 'folder');
        expect(list.assets.map(a => a.id).sort()).toEqual([
            'icons',
            'map.cabana-interior',
            'map.links-house',
            'map.outset-island',
            'map.savage-labyrinth',
            'map.the-great-sea',
            'map.windfall-island',
        ]);
        expect(list.assets.find(a => a.id === 'map.links-house')?.label).toBe("Map: Link's House");
        expect(list.notes).toContain("Beedle's Shop Ship: no rooms on the disc, so no map");
        expect(list.notes).not.toContain("Link's House: no rooms on the disc, so no map");
        expect(list.notes).toContain("Sea During Pirate Ship Ride To Forsaken Fortress: a cutscene's stage, no ground to draw");
        expect(list.notes.filter(n => !n.endsWith(': no rooms on the disc, so no map'))).toEqual([
            "Sea During Pirate Ship Ride To Forsaken Fortress: a cutscene's stage, no ground to draw",
        ]);
    });

    it("TWW-07, TWW-08: builds a sector's island and chart, its exits named for the places they lead to", () => {
        const outputs = twwExtractor().buildAsset('map.outset-island', inputs);
        expect(outputs.map(o => `${o.kind}:${o.id}`)).toEqual([
            'floorplan:outset-island',
            'floorplan:outset-island.chart',
            'location:outset-island',
        ]);
        expect(outputs.every(isValidAssetOutput)).toBe(true);
        const location = outputs.find(o => o.kind === 'location');
        const labels = location?.kind === 'location' ? location.location.map?.layers[0]?.landmarks.filter(l => l.kind === 'exit').map(l => l.label) : [];
        expect(labels).toEqual(["To Beedle's Shop Ship", 'To The Great Sea']);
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

    it('builds the whole chart, a pin for each sector with an island and none for the open sea', () =>
        expect(pinLabels('map.the-great-sea', 'poi')).toEqual(['Windfall Island', 'Outset Island']));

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
            ['chest_11_4', 'Dungeon Map Chest', 'chests', { bit: { set: 'tbox', index: 44, mask: 0x10 } }],
            ['chest_11_5', 'Green Rupee Chest', 'chests', { bit: { set: 'tbox', index: 44, mask: 0x20 } }],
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
            sea: { 1: { tris: square(-345000, -345000, -340000, -340000, ISLAND_Y), floors: [{ lowerY: 0, floorNo: 128, rooms: [1] }] } },
        });
        expect(twwExtractor().buildAsset('map.forsaken-fortress-sector', [inputFile('ww.iso', sector)]).every(isValidAssetOutput)).toBe(true);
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
        expect(list.assets.map(a => a.id)).toEqual(['icons', 'map.links-house']);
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

    it('refuses a stage map without its stage archive or its stage.dzs', () => {
        const rooms = { LinkRM: { 0: { tris: square(0, 0, 100, 100) } } };
        for (const [without, message] of [['archive', /LinkRM has no stage archive/], ['dzs', /LinkRM's stage archive has no stage.dzs/]] as const) {
            const d = buildStageDisc('GZLE01.00', rooms, { LinkRM: { without } });
            expect(() => twwExtractor().buildAsset('map.links-house', [inputFile('ww.iso', d)])).toThrow(message);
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
