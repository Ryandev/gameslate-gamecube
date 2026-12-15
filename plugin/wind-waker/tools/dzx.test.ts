import { describe, expect, it } from 'vitest';
import { buildDzr } from '../fixtures/fake-stage.js';
import { parseExits, parseFloors, parseStageSaveTable, parseStageType } from './dzx.js';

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
