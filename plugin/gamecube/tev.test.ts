import { describe, expect, it } from 'vitest';
import { bakeTev, BAKE_SIDE, evaluateTev, rasterShade, untexturedColour, type Rgba, type TevSetup, type TevStage } from './tev.js';

/* GXTevColorArg and GXTevAlphaArg numbers the stages below use */
const C = { CPREV: 0, C0: 2, C1: 4, C2: 6, TEXC: 8, RASC: 10, ONE: 12, KONST: 14, ZERO: 15 } as const;
const A = { APREV: 0, TEXA: 4, RASA: 5, KONST: 6, ZERO: 7 } as const;
const REG2 = 3;

const stage = (s: Partial<TevStage>): TevStage => ({
    texMap: 0xff,
    texCoord: 0xff,
    colorIn: [C.ZERO, C.ZERO, C.ZERO, C.ZERO],
    colorOp: 0,
    colorBias: 0,
    colorScale: 0,
    colorReg: 0,
    alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.ZERO],
    alphaOp: 0,
    alphaBias: 0,
    alphaScale: 0,
    alphaReg: 0,
    kColorSel: 0x0c,
    kAlphaSel: 0x1c,
    ...s,
});

const setup = (stages: TevStage[], registers: Rgba[] = [], konst: Rgba[] = []): TevSetup => ({ stages, registers, konst });
const WHITE: Rgba = [255, 255, 255, 255];
const BLACK: Rgba = [0, 0, 0, 255];

/* The Wind Waker's room floors: C2 = lerp(C0, K0, ras), the texture, times C2 */
const litFloor = (c0: Rgba, k0: Rgba): TevSetup =>
    setup(
        [
            stage({ colorIn: [C.C0, C.KONST, C.RASC, C.ZERO], colorReg: REG2, alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.KONST], alphaReg: REG2 }),
            stage({ texMap: 0, texCoord: 0, colorIn: [C.TEXC, C.ZERO, C.ZERO, C.ZERO], alphaIn: [A.TEXA, A.ZERO, A.ZERO, A.ZERO] }),
            stage({ colorIn: [C.ZERO, C.CPREV, C.C2, C.ZERO], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.APREV] }),
        ],
        [c0],
        [k0],
    );

describe('evaluateTev', () => {
    it('passes a texel through a stage that takes it as d', () => {
        const s = setup([stage({ texMap: 0, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.TEXA] })]);
        expect(evaluateTev(s, () => [10, 20, 30, 40], WHITE)).toEqual([10, 20, 30, 40]);
    });

    it('mixes a and b by c, then adds d', () => {
        const s = setup([stage({ colorIn: [C.C0, C.C1, C.RASC, C.ONE] })], [[100, 0, 0, 0], [0, 200, 0, 0]]);
        /* ras 0: all a; then + 255 clamps */
        expect(evaluateTev(s, () => WHITE, [0, 0, 0, 0]).slice(0, 3)).toEqual([255, 255, 255]);
        const half = setup([stage({ colorIn: [C.C0, C.C1, C.RASC, C.ZERO] })], [[100, 0, 0, 0], [0, 200, 0, 0]]);
        expect(evaluateTev(half, () => WHITE, [51, 51, 51, 0]).slice(0, 3)).toEqual([80, 40, 0]);
    });

    it('subtracts, biases and scales as the stage says, clamped to 0-255', () => {
        const sub = setup([stage({ colorIn: [C.ZERO, C.ZERO, C.ZERO, C.C0], colorOp: 1, colorScale: 1 }), stage({ colorIn: [C.ZERO, C.ZERO, C.ZERO, C.CPREV], colorBias: 2 })], [[100, 50, 10, 0]]);
        /* d − 0, doubled; then − 127.5 */
        expect(evaluateTev(sub, () => WHITE, WHITE).slice(0, 3)).toEqual([72.5, 0, 0]);
    });

    it('adds c to d where a comparison of a and b passes: red alone, packed channels or each channel', () => {
        const compare = (op: number, a: Rgba, b: Rgba): number[] =>
            evaluateTev(setup([stage({ colorIn: [C.C0, C.C1, C.ONE, C.ZERO], colorOp: op, colorBias: 3, colorScale: 2 })], [a, b]), () => WHITE, WHITE).slice(0, 3);
        /* R8_GT: red 10 > 5, though green is less */
        expect(compare(8, [10, 0, 0, 0], [5, 9, 0, 0])).toEqual([255, 255, 255]);
        /* GR16_GT: green decides before red */
        expect(compare(10, [10, 0, 0, 0], [5, 9, 0, 0])).toEqual([0, 0, 0]);
        /* BGR24_EQ */
        expect(compare(13, [1, 2, 3, 0], [1, 2, 3, 0])).toEqual([255, 255, 255]);
        /* RGB8_GT, each channel on its own */
        expect(compare(14, [10, 0, 7, 0], [5, 9, 7, 0])).toEqual([255, 0, 0]);
        /* A8_EQ on an alpha stage compares the alphas */
        const alpha = setup([stage({ texMap: 0, colorReg: 0, alphaIn: [A.TEXA, A.RASA, A.KONST, A.ZERO], alphaOp: 15, alphaBias: 3, kAlphaSel: 0 })]);
        expect(evaluateTev(alpha, () => [0, 0, 0, 77], [0, 0, 0, 77])[3]).toBe(255);
        expect(evaluateTev(alpha, () => [0, 0, 0, 77], [0, 0, 0, 78])[3]).toBe(0);
    });

    it("refuses a stage reading PREV before one writes it: J3D loads no value there", () => {
        const reads = setup([stage({ colorIn: [C.ZERO, C.ZERO, C.ZERO, C.CPREV], colorReg: REG2, alphaReg: REG2 })]);
        expect(() => evaluateTev(reads, () => WHITE, WHITE)).toThrow(/stage 0 reads PREV before a stage writes it/);
        const alpha = setup([stage({ alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.APREV], alphaReg: REG2 })]);
        expect(() => evaluateTev(alpha, () => WHITE, WHITE)).toThrow(/stage 0 reads PREV/);
    });

    it('reads a constant by its selection: the colour, one channel or a fraction of one', () => {
        const k: Rgba = [10, 20, 30, 40];
        const take = (sel: number) => evaluateTev(setup([stage({ colorIn: [C.ZERO, C.ZERO, C.ZERO, C.KONST], kColorSel: sel })], [], [k]), () => WHITE, WHITE).slice(0, 3);
        expect(take(0x0c)).toEqual([10, 20, 30]);
        expect(take(0x14)).toEqual([20, 20, 20]);
        expect(take(0x04)).toEqual([127.5, 127.5, 127.5]);
        expect(() => take(0x09)).toThrow(/constant selection 9/);
    });

    it('lights a floor between its shadow (C0) and lit (K0) colours by the corner colour', () => {
        const s = litFloor([0, 0, 100, 255], [200, 200, 200, 255]);
        expect(evaluateTev(s, () => [255, 128, 0, 255], WHITE)).toEqual([200, (128 * 200) / 255, 0, 255]);
        expect(evaluateTev(s, () => [255, 128, 0, 255], BLACK)).toEqual([0, 0, 0, 255]);
    });
});

describe('bakeTev and rasterShade', () => {
    const texture = { width: 2, height: 1, pixels: Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 255]) };

    it('bakes the texture at full light, and the corner colour carries the share of it a corner lets through', () => {
        const s = litFloor([0, 0, 0, 255], [200, 100, 50, 255]);
        const baked = bakeTev(s, texture, [texture]);
        expect([...baked.pixels]).toEqual([200, 0, 0, 255, 0, 100, 0, 255]);
        expect(rasterShade(s, [51, 51, 51, 255])).toEqual([51, 51, 51, 255]);
        expect(rasterShade(s, WHITE)).toEqual(WHITE);
    });

    it('keeps a channel full where full light leaves it black, so no division by nothing', () => {
        const s = litFloor([0, 0, 0, 255], [0, 100, 0, 255]);
        expect(rasterShade(s, [0, 0, 0, 255])[0]).toBe(255);
    });

    it('bakes the share of a second texture its corners ask for', () => {
        const other = { ...texture, pixels: Uint8Array.from([0, 0, 255, 255, 0, 0, 255, 255]) };
        /* the first texture, then the second mixed in by the corner's alpha (GX_CC_RASA) */
        const s = setup([stage({ texMap: 0, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC] }), stage({ texMap: 1, colorIn: [C.CPREV, C.TEXC, 11, C.ZERO] })]);
        const red = (alpha: number): number | undefined => bakeTev(s, texture, [texture, other], [255, 255, 255, alpha]).pixels[0];
        expect([red(0), red(255)]).toEqual([255, 0]);
        expect(red(128)).toBeGreaterThan(120);
        expect(red(128)).toBeLessThan(135);
    });

    it('caps a baked side at BAKE_SIDE texels', () => {
        const big = { width: BAKE_SIDE * 2, height: 4, pixels: new Uint8Array(BAKE_SIDE * 2 * 4 * 4) };
        const s = setup([stage({ texMap: 0, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC] })]);
        const baked = bakeTev(s, big, [big]);
        expect([baked.width, baked.height]).toEqual([BAKE_SIDE, 4]);
    });

    it("gives an untextured surface its stages' colour", () => {
        const s = setup([stage({ colorIn: [C.C0, C.KONST, C.RASC, C.ZERO], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.RASA] })], [[0, 0, 0, 0]], [[100, 100, 100, 255]]);
        expect(untexturedColour(s, [255, 255, 255, 128])).toEqual([100, 100, 100, 128]);
    });
});
