import { describe, expect, it } from 'vitest';
import { buildDzr } from '../fixtures/fake-stage.js';
import { parseActors, stageChestRoom } from './actors.js';

describe('actor chunks (ACTR, TRES, SCOB and their layers)', () => {
    it('reads every entry: name, params, position and angles, base chunks first, each layer kept', () => {
        const dzr = buildDzr([], [], undefined, {
            ACT3: [{ name: 'Bk', params: 0x12, pos: [1, 2, 3] }],
            ACTR: [{ name: 'Ko1', params: 0xffffffff, pos: [-500.5, 0, 250], angle: [0x8000, 0x4000, 0x0102] }],
            TRE1: [{ name: 'takara3', params: 0x0380, pos: [10, 20, 30] }],
            SCOB: [{ name: 'Salvag2', params: 0x3001_0050, pos: [7, 8, 9] }],
        });
        expect(parseActors(dzr)).toEqual([
            { name: 'Ko1', chunk: 'ACTR', params: 0xffffffff, x: -500.5, y: 0, z: 250, angleX: -0x8000, angleY: 0x4000, angleZ: 0x0102 },
            { name: 'Bk', chunk: 'ACTR', layer: '3', params: 0x12, x: 1, y: 2, z: 3, angleX: 0, angleY: 0, angleZ: 0 },
            { name: 'takara3', chunk: 'TRES', layer: '1', params: 0x0380, x: 10, y: 20, z: 30, angleX: 0, angleY: 0, angleZ: 0 },
            { name: 'Salvag2', chunk: 'SCOB', params: 0x3001_0050, x: 7, y: 8, z: 9, angleX: 0, angleY: 0, angleZ: 0 },
        ]);
    });

    it('reads an eight-letter name without its NUL, and the layer b', () => {
        const dzr = buildDzr([], [], undefined, { ACTb: [{ name: 'takaraKZ', pos: [0, 0, 0] }] });
        expect(parseActors(dzr).map(a => [a.name, a.layer])).toEqual([['takaraKZ', 'b']]);
    });

    it('has none in a file without actor chunks, and refuses a chunk that runs off the file', () => {
        expect(parseActors(buildDzr([{ stage: 'sea', room: 1 }]))).toEqual([]);
        const dzr = buildDzr([], [], undefined, { ACTR: [{ name: 'Bk', pos: [0, 0, 0] }] });
        expect(() => parseActors(dzr.subarray(0, dzr.length - 4))).toThrow(/ACTR: 1 entries/);
    });

    it('refuses a chunk table that runs off the file, a tag twice, and a count below zero', () => {
        const dzr = buildDzr([], [], undefined, { ACTR: [{ name: 'Bk', pos: [0, 0, 0] }] });
        const view = new DataView(dzr.buffer, dzr.byteOffset);
        const many = dzr.slice();
        new DataView(many.buffer).setUint32(0, 99);
        expect(() => parseActors(many)).toThrow(/lists 99 chunks past its end/);
        /* the exit list's tag rewritten as a second ACTR */
        const twice = dzr.slice();
        twice.set([0x41, 0x43, 0x54, 0x52], 4 + 12);
        expect(() => parseActors(twice)).toThrow(/two ACTR chunks/);
        const negative = dzr.slice();
        const actrAt = [0, 1, 2].find(i => String.fromCharCode(...dzr.slice(4 + i * 12, 8 + i * 12)) === 'ACTR') ?? -1;
        new DataView(negative.buffer).setInt32(4 + actrAt * 12 + 4, -1);
        expect(view.getUint32(0)).toBe(3);
        expect(() => parseActors(negative)).toThrow(/ACTR: -1 entries/);
    });

    it('refuses a position that is no number', () => {
        const dzr = buildDzr([], [], undefined, { ACTR: [{ name: 'Bk', pos: [Number.NaN, 0, 0] }] });
        expect(() => parseActors(dzr)).toThrow(/Bk's position is not a number/);
    });

    it("takes a stage file's chest's room from its x angle's low six bits", () => {
        const [chest] = parseActors(buildDzr([], [], undefined, { TRES: [{ name: 'takara', pos: [0, 0, 0], angle: [0xff07, 0, 0] }] }));
        if (!chest) throw new Error('no chest');
        expect(stageChestRoom(chest)).toBe(7);
    });
});
