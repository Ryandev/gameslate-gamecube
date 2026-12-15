import { describe, expect, it } from 'vitest';
import { writer } from '../../gamecube/fixtures/fake-disc.js';
import { buildDzr, lightChunks, multEntry, paleEntry } from '../fixtures/fake-stage.js';
import { middayPaletteSlot, MIDDAY_PALETTE_SLOT, parseActorLight, parseExits, parseFloors, parseRoomLight, parseRoomPlacements, parseStageSaveTable, parseStageType, roomLightInFile, STAGE_TYPE } from './dzx.js';

describe('exit lists (SCLS)', () => {
    it('reads each destination in order, an eight-letter stage name and a room of -1 included', () => {
        const exits = parseExits(
            buildDzr([
                { stage: 'sea', room: 44 },
                { stage: 'Ojhous2', room: 0 },
                { stage: 'GanonL12', room: -1 },
            ]),
        );
        expect(exits).toEqual([
            { stage: 'sea', room: 44 },
            { stage: 'Ojhous2', room: 0 },
            { stage: 'GanonL12', room: -1 },
        ]);
    });

    it('has no exits when the file has no SCLS chunk, and refuses one that runs off the file', () => {
        const none = new Uint8Array([0, 0, 0, 0]);
        expect(parseExits(none)).toEqual([]);
        const dzr = buildDzr([{ stage: 'sea', room: 1 }]);
        expect(() => parseExits(dzr.subarray(0, dzr.length - 4))).toThrow(/SCLS: 1 entries/);
    });
});

describe('floor lists (FLOR)', () => {
    it('reads each floor in order: where it starts, its number, its rooms, skipping each -1 as d_map.cpp does', () => {
        const floors = parseFloors(
            buildDzr(
                [{ stage: 'Ojhous2', room: 0 }],
                [
                    { lowerY: -3000, floorNo: 127, rooms: [3, 5] },
                    { lowerY: -100.5, floorNo: 128, rooms: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14] },
                    { lowerY: 900, floorNo: 132, rooms: [], rawRooms: [4, -1, 6] },
                ],
            ),
        );
        expect(floors).toEqual([
            { lowerY: -3000, floorNo: 127, rooms: [3, 5] },
            { lowerY: -100.5, floorNo: 128, rooms: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14] },
            { lowerY: 900, floorNo: 132, rooms: [4, 6] },
        ]);
        expect(parseFloors(buildDzr([], [{ lowerY: 0, floorNo: 123, rooms: [1] }]))).toEqual([{ lowerY: 0, floorNo: 123, rooms: [1] }]);
    });

    it('has none without a FLOR chunk, and refuses a floor number past B5F..5F, floors out of height order, or a list off the file', () => {
        expect(parseFloors(buildDzr([]))).toEqual([]);
        expect(() => parseFloors(buildDzr([], [{ lowerY: 0, floorNo: 133, rooms: [] }]))).toThrow(/floor 0 has no floor number \(133\)/);
        expect(() => parseFloors(buildDzr([], [{ lowerY: 0, floorNo: 122, rooms: [] }]))).toThrow(/no floor number \(122\)/);
        expect(() =>
            parseFloors(buildDzr([], [{ lowerY: 10, floorNo: 128, rooms: [] }, { lowerY: 5, floorNo: 129, rooms: [] }])),
        ).toThrow(/floor 1 starts below the one before it/);
        const dzs = buildDzr([], [{ lowerY: 0, floorNo: 128, rooms: [0] }]);
        expect(() => parseFloors(dzs.subarray(0, dzs.length - 1))).toThrow(/FLOR: 1 entries/);
        expect(() => parseFloors(buildDzr([], [{ lowerY: NaN, floorNo: 128, rooms: [] }]))).toThrow(/floor 0's height is not a number/);
        expect(() => parseFloors(buildDzr([], [{ lowerY: 0, floorNo: 128, rooms: [], rawRooms: [1, -2] }]))).toThrow(/floor 0 lists room -2/);
        expect(() =>
            parseFloors(buildDzr([], [{ lowerY: 0, floorNo: 128, rooms: [] }, { lowerY: 5, floorNo: 128, rooms: [] }])),
        ).toThrow(/floor 1 repeats floor number 128/);
    });
});

describe('stage type (STAG)', () => {
    it("reads the type from the high half of STAG's word at 0x0C, and refuses a stage file with none", () => {
        expect(parseStageType(buildDzr([], [], 3))).toBe(3);
        expect(parseStageType(buildDzr([{ stage: 'sea', room: 1 }], [{ lowerY: 0, floorNo: 128, rooms: [] }], 6))).toBe(6);
        expect(() => parseStageType(buildDzr([]))).toThrow(/stage.dzs has no STAG/);
    });

    it("reads the save table from mProp's upper seven bits (byte 0x09), and refuses one the save has none of", () => {
        expect(parseStageSaveTable(buildDzr([], [], 2, {}, 15))).toBe(15);
        expect(parseStageSaveTable(buildDzr([], [], 2, {}, 0))).toBe(0);
        expect(() => parseStageSaveTable(buildDzr([], [], 2, {}, 16))).toThrow(/save table 16/);
        expect(() => parseStageSaveTable(buildDzr([]))).toThrow(/no STAG/);
    });
});

describe('room placements (MULT)', () => {
    it("reads each room's place and turn, the first entry for a room winning; none without MULT", () => {
        const dzs = buildDzr([], [], 2, {}, 0, [{ tag: 'MULT', entries: [multEntry(3, 100.5, -200, -0x4000), multEntry(1, 7, 8, 0), multEntry(3, 9, 9, 9)] }]);
        const placed = parseRoomPlacements(dzs);
        expect(placed.get(3)).toEqual({ x: 100.5, z: -200, angle: -0x4000 });
        expect(placed.get(1)).toEqual({ x: 7, z: 8, angle: 0 });
        expect(placed.size).toBe(2);
        expect(parseRoomPlacements(buildDzr([], [], 2)).size).toBe(0);
    });

    it('refuses a place that is not a number', () => {
        expect(() => parseRoomPlacements(buildDzr([], [], 2, {}, 0, [{ tag: 'MULT', entries: [multEntry(0, NaN, 0, 0)] }]))).toThrow(/room 0's place/);
    });
});

describe('room light (Pale, Colo, EnvR)', () => {
    const bg = (n: number) => [0, 1, 2, 3].map(i => ({ c0: [n, i, 1], k0: [n, i, 2] }));

    it("gives each background model its C0 and K0 from the room's palette at the slot asked for", () => {
        const dzs = buildDzr([], [], 2, {}, 0, lightChunks([paleEntry(bg(10)), paleEntry(bg(20))], [1, 0]));
        expect(parseRoomLight(dzs, 0, MIDDAY_PALETTE_SLOT)).toEqual(bg(20));
        expect(parseRoomLight(dzs, 1, MIDDAY_PALETTE_SLOT)).toEqual(bg(10));
    });

    it("TWW-31: gives an actor the palette's own actor C0 and K0, not a background model's", () => {
        const dzs = buildDzr([], [], 2, {}, 0, lightChunks([paleEntry(bg(10), { c0: [1, 2, 3], k0: [4, 5, 6] }), paleEntry(bg(20), { c0: [7, 8, 9], k0: [10, 11, 12] })], [1, 0]));
        expect(parseActorLight(dzs, 0, MIDDAY_PALETTE_SLOT)).toEqual({ c0: [7, 8, 9], k0: [10, 11, 12] });
        expect(parseActorLight(dzs, 1, MIDDAY_PALETTE_SLOT)).toEqual({ c0: [1, 2, 3], k0: [4, 5, 6] });
        expect(parseRoomLight(dzs, 0, MIDDAY_PALETTE_SLOT)).toEqual(bg(20));
    });

    it('takes the colour set of clear weather and the palette of the slot asked for, not another', () => {
        /* EnvR: clear weather names set 0, every other weather set 1; set 0 names palette 1 at
         * midday only, set 1 palette 2 at every slot */
        const colo = (slots: number[]) => writer().raw(slots).f32(0).done();
        const dzs = buildDzr([], [], 2, {}, 0, [
            { tag: 'Pale', entries: [paleEntry(bg(10)), paleEntry(bg(20)), paleEntry(bg(30))] },
            { tag: 'Colo', entries: [colo([0, 0, 1, 0, 0, 0, 0, 0]), colo([2, 2, 2, 2, 2, 2, 2, 2])] },
            { tag: 'EnvR', entries: [Uint8Array.from([0, 1, 1, 1, 1, 1, 1, 1])] },
        ]);
        expect(parseRoomLight(dzs, 0, MIDDAY_PALETTE_SLOT)).toEqual(bg(20));
        expect(parseRoomLight(dzs, 0, 0)).toEqual(bg(10));
    });

    it("lights a boss stage at noon from its own schedule's slot (3), every other stage from midday's (2)", () => {
        expect(middayPaletteSlot(STAGE_TYPE.BOSS)).toBe(3);
        expect(middayPaletteSlot(2)).toBe(MIDDAY_PALETTE_SLOT);
        expect(middayPaletteSlot(STAGE_TYPE.MINIBOSS)).toBe(MIDDAY_PALETTE_SLOT);
    });

    it("reads a room past EnvR's end from the bytes after it, as the game does, and refuses one past the file's end", () => {
        const [pale, colo, envr] = lightChunks([paleEntry(bg(10)), paleEntry(bg(20))], [1, 0]);
        if (!pale || !colo || !envr) throw new Error('lightChunks gave too few chunks');
        /* EnvR lists room 0 only; the next 8 bytes (a chunk after it) name colour set 0 */
        const dzs = buildDzr([], [], 2, {}, 0, [pale, colo, { tag: 'EnvR', entries: envr.entries.slice(0, 1) }, { tag: 'XTRA', entries: [new Uint8Array(8)] }]);
        expect(parseRoomLight(dzs, 1, MIDDAY_PALETTE_SLOT)).toEqual(bg(20));
        expect(() => parseRoomLight(dzs, 9, MIDDAY_PALETTE_SLOT)).toThrow(/EnvR: room 9 runs off/);
    });

    describe('whether the file holds a room\'s light', () => {
        /* room 0's chain is whole; room 1's EnvR names a colour set, room 2's set a palette, past the file's end */
        const PAST_THE_FILE = 200;
        const colo = (palette: number) => writer().raw(Array.from({ length: 8 }, () => palette)).f32(0).done();
        const envr = (set: number) => Uint8Array.from(Array.from({ length: 8 }, () => set));
        const dzs = buildDzr([], [], 2, {}, 0, [
            { tag: 'Pale', entries: [paleEntry(bg(10))] },
            { tag: 'Colo', entries: [colo(0), colo(PAST_THE_FILE)] },
            { tag: 'EnvR', entries: [envr(0), envr(PAST_THE_FILE), envr(1)] },
        ]);

        it('holds a whole chain, and a room past EnvR\'s end whose bytes the file still holds', () => {
            expect(roomLightInFile(dzs, 0, MIDDAY_PALETTE_SLOT)).toBe(true);
            const [pale, coloChunk, envrChunk] = lightChunks([paleEntry(bg(10)), paleEntry(bg(20))], [1, 0]);
            if (!pale || !coloChunk || !envrChunk) throw new Error('lightChunks gave too few chunks');
            const past = buildDzr([], [], 2, {}, 0, [pale, coloChunk, { tag: 'EnvR', entries: envrChunk.entries.slice(0, 1) }, { tag: 'XTRA', entries: [new Uint8Array(8)] }]);
            expect(roomLightInFile(past, 1, MIDDAY_PALETTE_SLOT)).toBe(true);
        });

        it('does not hold a room whose colour set, palette or EnvR entry is past the file\'s end, where parseRoomLight refuses it', () => {
            expect(roomLightInFile(dzs, 1, MIDDAY_PALETTE_SLOT)).toBe(false);
            expect(() => parseRoomLight(dzs, 1, MIDDAY_PALETTE_SLOT)).toThrow(`Colo: colour set ${PAST_THE_FILE} runs off stage.dzs`);
            expect(roomLightInFile(dzs, 2, MIDDAY_PALETTE_SLOT)).toBe(false);
            expect(() => parseActorLight(dzs, 2, MIDDAY_PALETTE_SLOT)).toThrow(`Pale: palette ${PAST_THE_FILE} runs off stage.dzs`);
            expect(roomLightInFile(dzs, PAST_THE_FILE, MIDDAY_PALETTE_SLOT)).toBe(false);
            expect(() => parseRoomLight(dzs, PAST_THE_FILE, MIDDAY_PALETTE_SLOT)).toThrow(`EnvR: room ${PAST_THE_FILE} runs off stage.dzs`);
        });

        it('refuses a stage with no palettes rather than saying no', () => {
            expect(() => roomLightInFile(buildDzr([], [], 2), 0, MIDDAY_PALETTE_SLOT)).toThrow(/no light palettes/);
        });
    });

    it('refuses a stage with no palettes', () => {
        expect(() => parseRoomLight(buildDzr([], [], 2), 0, MIDDAY_PALETTE_SLOT)).toThrow(/no light palettes/);
    });
});
