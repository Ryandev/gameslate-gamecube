/*! Derived from zeldaret/tww (CC0-1.0): the TEV's inputs, operations and constant selections (GXTevColorArg, GXTevAlphaArg, GXTevOp and its comparisons (GX_TEV_COMP_R8_GT to GX_TEV_COMP_A8_EQ), GXTevBias, GXTevScale, GXTevRegID, GXTevKColorSel, GXTevKAlphaSel in dolphin/gx/GXEnum.h) and J3D's register order (J3DMatBlock: a material's TEV colours 0 to 2 load REG0 to REG2, register i + 1, and nothing loads PREV) */

/*
 * The GameCube's texture environment (TEV), the fixed stages that colour a pixel: each stage
 * mixes four inputs (textures, the rasterised vertex colour, registers, constants) as
 * d + ((1 − c)·a + c·b), adds or subtracts, biases and scales, and writes a register. Colours here
 * run 0 to 255 per channel. Swap tables and indirect textures are left out: The Wind
 * Waker's rooms draw their surfaces without them.
 */

import type { RgbaImage } from './bti.js';

export type Rgba = [number, number, number, number];

export interface TevStage {
    /** the texture map it samples (0xff: none) and the coordinates it samples it at */
    readonly texMap: number;
    readonly texCoord: number;
    readonly colorIn: readonly [number, number, number, number];
    readonly colorOp: number;
    readonly colorBias: number;
    readonly colorScale: number;
    readonly colorReg: number;
    readonly alphaIn: readonly [number, number, number, number];
    readonly alphaOp: number;
    readonly alphaBias: number;
    readonly alphaScale: number;
    readonly alphaReg: number;
    readonly kColorSel: number;
    readonly kAlphaSel: number;
    /** set where the lit colour it takes is the highlight's (a lit second channel), not the surface's */
    readonly isHighlight?: true;
}

export interface TevSetup {
    readonly stages: readonly TevStage[];
    /** registers C0, C1, C2 and PREV's start, as the material loads them */
    readonly registers: readonly Rgba[];
    /** the constants K0 to K3 */
    readonly konst: readonly Rgba[];
}

const WHITE: Rgba = [255, 255, 255, 255];
const CC = { CPREV: 0, APREV: 1, C0: 2, A0: 3, C1: 4, A1: 5, C2: 6, A2: 7, TEXC: 8, TEXA: 9, RASC: 10, RASA: 11, ONE: 12, HALF: 13, KONST: 14, ZERO: 15 } as const;
const CA = { APREV: 0, A0: 1, A1: 2, A2: 3, TEXA: 4, RASA: 5, KONST: 6, ZERO: 7 } as const;
const OP_SUB = 1;
/* GXTevOp's comparisons (8-15): d + (the test of a against b ? c : 0), the test on red (R8), green-red (GR16),
 * blue-green-red (BGR24) as one number, or each channel apart (RGB8, A8 on an alpha stage),
 * greater (even op) or equal (odd); bias and scale don't apply */
const OP_COMPARE = 8;
const OP_CHANNELS = 14;
const COMPARE_WIDTH: Record<number, number> = { 8: 1, 9: 1, 10: 2, 11: 2, 12: 3, 13: 3 };

/** Whether a compare stage's test passes for channel `ch`: a > b or a = b over the op's width. */
function compares(op: number, a: readonly number[], b: readonly number[], ch: number): boolean {
    const packed = (v: readonly number[]): number => {
        if (op >= OP_CHANNELS) return Math.round(v[ch] ?? 0);
        let n = 0;
        for (let i = (COMPARE_WIDTH[op] ?? 1) - 1; i >= 0; i--) n = n * 256 + Math.round(v[i] ?? 0);
        return n;
    };
    return op % 2 === 0 ? packed(a) > packed(b) : packed(a) === packed(b);
}
const GX_TEVPREV = 0;
const BIAS = [0, 127.5, -127.5] as const;
const SCALE = [1, 2, 4, 0.5] as const;
/* GXTevRegID: PREV, REG0, REG1, REG2; the work array holds C0, C1, C2, PREV */
const REG_SLOT = [3, 0, 1, 2] as const;

/** A constant selection: eighths of one, a constant's colour, or one of its channels. */
function konstOf(sel: number, konst: readonly Rgba[]): Rgba {
    if (sel <= 7) {
        const v = (255 * (8 - sel)) / 8;
        return [v, v, v, v];
    }
    if (sel >= 0x0c && sel <= 0x0f) return konst[sel - 0x0c] ?? [0, 0, 0, 0];
    if (sel >= 0x10 && sel <= 0x1f) {
        const k = konst[(sel - 0x10) % 4] ?? [0, 0, 0, 0];
        const v = k[Math.floor((sel - 0x10) / 4)] ?? 0;
        return [v, v, v, v];
    }
    throw new Error(`TEV constant selection ${sel} isn't one Mabel reads`);
}

const clamp = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/**
 * The colour a setup gives a pixel: `tex(stage)` is the texel the stage samples (white when it
 * samples none), `ras` the rasterised colour.
 */
export function evaluateTev(setup: TevSetup, tex: (stage: number) => Rgba, ras: Rgba): Rgba {
    const r: Rgba[] = [0, 1, 2, 3].map(i => {
        const c = setup.registers[i];
        return c ? [c[0], c[1], c[2], c[3]] : [0, 0, 0, 0];
    });
    /* PREV holds what the last material left in it until a stage writes it: no value to bake */
    let prevWritten = { colour: false, alpha: false };
    setup.stages.forEach((s, i) => {
        const readsPrev = (colour: boolean, alpha: boolean) => {
            if ((colour && !prevWritten.colour) || (alpha && !prevWritten.alpha)) throw new Error(`TEV stage ${i} reads PREV before a stage writes it`);
        };
        readsPrev(s.colorIn.includes(CC.CPREV), s.colorIn.includes(CC.APREV) || s.alphaIn.includes(CA.APREV));
        const t = s.texMap === 0xff ? WHITE : tex(i);
        const k = konstOf(s.kColorSel, setup.konst);
        const ka = konstOf(s.kAlphaSel, setup.konst)[3];
        const prev = r[3] ?? WHITE;
        const colorArg = (arg: number, ch: number): number => {
            switch (arg) {
                case CC.CPREV: return prev[ch] ?? 0;
                case CC.APREV: return prev[3];
                case CC.C0: return r[0]?.[ch] ?? 0;
                case CC.A0: return r[0]?.[3] ?? 0;
                case CC.C1: return r[1]?.[ch] ?? 0;
                case CC.A1: return r[1]?.[3] ?? 0;
                case CC.C2: return r[2]?.[ch] ?? 0;
                case CC.A2: return r[2]?.[3] ?? 0;
                case CC.TEXC: return t[ch] ?? 0;
                case CC.TEXA: return t[3];
                case CC.RASC: return ras[ch] ?? 0;
                case CC.RASA: return ras[3];
                case CC.ONE: return 255;
                case CC.HALF: return 127.5;
                case CC.KONST: return k[ch] ?? 0;
                default: return 0;
            }
        };
        const alphaArg = (arg: number): number => {
            switch (arg) {
                case CA.APREV: return prev[3];
                case CA.A0: return r[0]?.[3] ?? 0;
                case CA.A1: return r[1]?.[3] ?? 0;
                case CA.A2: return r[2]?.[3] ?? 0;
                case CA.TEXA: return t[3];
                case CA.RASA: return ras[3];
                case CA.KONST: return ka;
                default: return 0;
            }
        };
        const combine = (a: number, b: number, c: number, d: number, op: number, bias: number, scale: number): number => {
            const mixed = (a * (255 - c) + b * c) / 255;
            const v = (op === OP_SUB ? d - mixed : d + mixed) + (BIAS[bias] ?? 0);
            return clamp(v * (SCALE[scale] ?? 1));
        };
        const [ca, cb, cc, cd] = s.colorIn;
        const [aa, ab, ac, ad] = s.alphaIn;
        const colourA = [0, 1, 2].map(ch => colorArg(ca, ch));
        const colourB = [0, 1, 2].map(ch => colorArg(cb, ch));
        const rgb = [0, 1, 2].map(ch =>
            s.colorOp >= OP_COMPARE
                ? clamp(colorArg(cd, ch) + (compares(s.colorOp, colourA, colourB, ch) ? colorArg(cc, ch) : 0))
                : combine(colourA[ch] ?? 0, colourB[ch] ?? 0, colorArg(cc, ch), colorArg(cd, ch), s.colorOp, s.colorBias, s.colorScale),
        );
        const alpha =
            s.alphaOp >= OP_COMPARE
                ? clamp(alphaArg(ad) + (compares(s.alphaOp, s.alphaOp >= OP_CHANNELS ? [alphaArg(aa)] : colourA, s.alphaOp >= OP_CHANNELS ? [alphaArg(ab)] : colourB, 0) ? alphaArg(ac) : 0))
                : combine(alphaArg(aa), alphaArg(ab), alphaArg(ac), alphaArg(ad), s.alphaOp, s.alphaBias, s.alphaScale);
        const cOut = r[REG_SLOT[s.colorReg] ?? 3];
        const aOut = r[REG_SLOT[s.alphaReg] ?? 3];
        if (cOut) [cOut[0], cOut[1], cOut[2]] = [rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0];
        if (aOut) aOut[3] = alpha;
        prevWritten = { colour: prevWritten.colour || s.colorReg === GX_TEVPREV, alpha: prevWritten.alpha || s.alphaReg === GX_TEVPREV };
    });
    const out = r[3] ?? WHITE;
    return [out[0], out[1], out[2], out[3]];
}


/** The most texels a side of a baked texture keeps: a map shows a texture at a few pixels a texel. */
export const BAKE_SIDE = 128;

const texelAt = (img: RgbaImage, s: number, t: number): Rgba => {
    const wrap = (v: number, n: number): number => ((Math.floor(v * n) % n) + n) % n;
    const i = (wrap(t, img.height) * img.width + wrap(s, img.width)) * 4;
    return [img.pixels[i] ?? 0, img.pixels[i + 1] ?? 0, img.pixels[i + 2] ?? 0, img.pixels[i + 3] ?? 0];
};

/**
 * A setup's colour over the texels of its main texture, lit full (the rasterised colour white, or
 * `ras` where its alpha says how much of a second texture shows),
 * at most `side` a side: every stage samples its own texture at the same place across it,
 * which holds while the textures share their coordinates (their scales differ in some materials,
 * which a map at its size doesn't show).
 */
export function bakeTev(setup: TevSetup, main: RgbaImage, maps: ReadonlyArray<RgbaImage | undefined>, ras: Rgba = WHITE, side = BAKE_SIDE): RgbaImage {
    const width = Math.min(main.width, side);
    const height = Math.min(main.height, side);
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const s = (x + 0.5) / width;
            const t = (y + 0.5) / height;
            const c = evaluateTev(
                setup,
                i => {
                    const map = maps[setup.stages[i]?.texMap ?? 0xff];
                    return map ? texelAt(map, s, t) : WHITE;
                },
                ras,
            );
            pixels.set(c.map(Math.round), (y * width + x) * 4);
        }
    }
    return { width, height, pixels };
}

/** What the rasterised colour `ras` does to a setup's colour, as a fraction of full (white) light,
 * 0-255 a channel: the part a corner's colour carries when its texture is baked at full light. A
 * channel the setup leaves black at full light keeps full. */
export function rasterShade(setup: TevSetup, ras: Rgba): Rgba {
    const lit = evaluateTev(setup, () => WHITE, ras);
    const full = evaluateTev(setup, () => WHITE, WHITE);
    const ratio = (i: number): number => {
        const f = full[i] ?? 0;
        return f < 1 ? 255 : Math.min(255, (255 * (lit[i] ?? 0)) / f);
    };
    return [ratio(0), ratio(1), ratio(2), ratio(3)];
}

/** A setup's colour with no texture on the surface: the rasterised colour through its stages, a
 * map read as `texel` gives it (a lookup's one colour) or white. */
export const untexturedColour = (setup: TevSetup, ras: Rgba, texel: (map: number) => Rgba = () => WHITE): Rgba => evaluateTev(setup, i => texel(setup.stages[i]?.texMap ?? 0xff), ras);
