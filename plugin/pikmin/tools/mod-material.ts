/*! Derived from projectPiki/pikmin (CC0-1.0): a material's file form (Material::read and the PVW structs of PVW.h) and what its flags draw (DGXGraphics::setMaterial, setMatMatrices, PVWTextureData::animate) */
import { guard } from '@mabelguide/sdk';
import type { Blend, ModelVertex, Transparency } from '../../gamecube/j3d.js';
import type { Rgba, TevSetup, TevStage } from '../../gamecube/tev.js';
import type { FileReader } from './reader.js';

/** How a texture's place on a surface is reckoned: u and v from the vertex's own. */
export type CoordMatrix = readonly [number, number, number, number, number, number];

/** A stage that knows which of the chip's two lights it reads: the plain one, or the shine on a wet skin. */
export interface ModStage extends TevStage {
    readonly channel: number;
}
export interface ModTev extends TevSetup {
    readonly stages: readonly ModStage[];
}

export interface ModMaterial {
    readonly transparency: Transparency;
    /** it takes light from what is behind it: a shadow */
    readonly shadow: boolean;
    /** it adds its light to what is behind it: the glitter on water */
    readonly light: { readonly blend: Blend; readonly shows: (alpha: number) => boolean } | undefined;
    readonly hidden: boolean;
    readonly tev: ModTev | undefined;
    /** the texture attribute each texture map holds */
    readonly maps: readonly number[];
    /** its own colour, where the vertex's isn't used */
    readonly colour: Rgba;
    readonly colourFromVertex: boolean;
    readonly alphaFromVertex: boolean;
    /** per coordinate slot: which of the vertex's coordinates it reads, and how it moves them */
    readonly coords: ReadonlyMap<number, { readonly set: number; readonly matrix: CoordMatrix | undefined }>;
    readonly usesNbt: boolean;
}

const FLAG = { PVW: 1, OPAQUE: 0x100, CUTOUT: 0x200, BLEND: 0x400, SHADOW: 0x8000, SKIP: 0x10000 } as const;
const LIGHT = { COLOUR_FROM_VERTEX: 1 << 11, ALPHA_FROM_VERTEX: 1 << 12 } as const;
const FIRST_COORD_SOURCE = 4;
const LAST_COORD_SOURCE = 11;
const TEXGEN_MATRIX = 1;
const NO_MATRIX = 0xff;
const BLEND_MODE_BLEND = 1;
const GX_ONE = 1;
/* GXCompare, by number; and GXAlphaOp */
const COMPARE: readonly ((a: number, ref: number) => boolean)[] = [() => false, (a, r) => a < r, (a, r) => a === r, (a, r) => a <= r, (a, r) => a > r, (a, r) => a !== r, (a, r) => a >= r, () => true];
const GX_ALWAYS = 7;
const GX_AND = 0;
const GX_OR = 1;

const KEY_3 = 4 + 3 * 12;
/** The first of an animation's keys, where it has any: a value for each of its three channels. */
function firstKey(f: FileReader): readonly number[] | undefined {
    const keys = f.u32();
    if (keys === 0) return undefined;
    f.skip(4);
    /* per channel its value, then two slopes */
    const [x = 0, , , y = 0, , , z = 0] = f.floats(9);
    f.skip((keys - 1) * KEY_3);
    return [x, y, z];
}

/* a key: when, then per channel its own time, value and slope */
const skipKeys = (f: FileReader, bytes: number): void => f.skip(f.u32() * bytes);

function readStage(f: FileReader): ModStage {
    f.skip(1);
    const [texCoord, texMap, channel] = [f.u8(), f.u8(), f.u8()];
    const [kColorSel, kAlphaSel] = [f.u8(), f.u8()];
    f.skip(2);
    const mixer = () => {
        const [a, b, c, d, op, bias, scale] = [f.u8(), f.u8(), f.u8(), f.u8(), f.u8(), f.u8(), f.u8()];
        f.skip(1);
        const reg = f.u8();
        f.skip(3);
        return { inputs: [a, b, c, d] as const, op, bias, scale, reg };
    };
    const [colour, alpha] = [mixer(), mixer()];
    return {
        channel,
        texMap,
        texCoord,
        colorIn: colour.inputs,
        colorOp: colour.op,
        colorBias: colour.bias,
        colorScale: colour.scale,
        colorReg: colour.reg,
        alphaIn: alpha.inputs,
        alphaOp: alpha.op,
        alphaBias: alpha.bias,
        alphaScale: alpha.scale,
        alphaReg: alpha.reg,
        kColorSel,
        kAlphaSel,
    };
}

/* the chip mixes with a register's lowest eight bits: a pond's 345 lets the ground through as 89 does */
const mixed = (register: number): number => (register < 0 ? 0 : register & 0xff);

export function readTev(f: FileReader): ModTev {
    const registers = [0, 1, 2].map((): Rgba => {
        const colour: Rgba = [mixed(f.s16()), mixed(f.s16()), mixed(f.s16()), mixed(f.s16())];
        f.skip(8);
        skipKeys(f, 4 + 3 * 12);
        skipKeys(f, 4 + 12);
        return colour;
    });
    const konst = [0, 1, 2, 3].map((): Rgba => f.rgba());
    const stages = Array.from({ length: f.u32() }, () => readStage(f));
    return { stages, registers: [...registers, [0, 0, 0, 0]], konst };
}

/** The still place of a texture that has one: scaled and turned about its pivot, then moved. */
function matrixOf([scaleX, scaleY, turn, moveX, moveY, pivotX, pivotY]: readonly number[]): CoordMatrix {
    const [sx, sy, px, py] = [scaleX ?? 1, scaleY ?? 1, pivotX ?? 0, pivotY ?? 0];
    const [sin, cos] = [Math.sin(((turn ?? 0) * Math.PI) / 180), Math.cos(((turn ?? 0) * Math.PI) / 180)];
    return [sx * cos, -sx * sin, -sx * cos * px + sx * sin * py + px + (moveX ?? 0), sy * sin, sy * cos, -sy * sin * px - sy * cos * py + py + (moveY ?? 0)];
}

export function readMaterial(f: FileReader, tevs: readonly ModTev[]): ModMaterial {
    const flags = f.u32();
    f.skip(4);
    const colour = f.rgba();
    const kind: Transparency = flags & FLAG.CUTOUT ? 'cutout' : flags & FLAG.BLEND ? 'translucent' : 'opaque';
    const plain = { transparency: kind, shadow: (flags & FLAG.SHADOW) !== 0, light: undefined, hidden: (flags & FLAG.SKIP) !== 0 };
    if (!(flags & FLAG.PVW)) return { ...plain, tev: undefined, maps: [], colour, colourFromVertex: false, alphaFromVertex: false, coords: new Map(), usesNbt: false };

    const tev = tevs[f.u32()];
    const own = f.rgba();
    f.skip(8);
    skipKeys(f, 4 + 3 * 12);
    skipKeys(f, 4 + 12);
    const light = f.u32();
    f.skip(4);
    const [control, compare, , blend] = [f.u32(), f.u32(), f.u32(), f.u32()];
    const usesNbt = f.u32() !== 0;
    f.skip(12);
    const gens = Array.from({ length: f.u32() }, () => ({ slot: f.u8(), type: f.u8(), source: f.u8(), matrix: f.u8() }));
    const textures = Array.from({ length: f.u32() }, () => {
        const attribute = f.u32();
        f.skip(8);
        const mover = f.u32() & 0xff;
        f.skip(8);
        const [scaleX, scaleY, turn, moveX, moveY, ...pivot] = f.floats(7);
        /* one that moves is drawn where it starts */
        const [scale, turned, moved] = [firstKey(f), firstKey(f), firstKey(f)];
        const still = [scale?.[0] ?? scaleX ?? 1, scale?.[1] ?? scaleY ?? 1, turned?.[2] ?? turn ?? 0, moved?.[0] ?? moveX ?? 0, moved?.[1] ?? moveY ?? 0, ...pivot];
        return { attribute, matrix: mover === NO_MATRIX ? undefined : matrixOf(still) };
    });

    const coords = new Map<number, { set: number; matrix: CoordMatrix | undefined }>();
    let mover = 0;
    for (const gen of gens) {
        const matrix = gen.type === TEXGEN_MATRIX ? textures[mover++]?.matrix : undefined;
        if (gen.source >= FIRST_COORD_SOURCE && gen.source <= LAST_COORD_SOURCE) coords.set(gen.slot, { set: gen.source - FIRST_COORD_SOURCE, matrix });
    }
    /* a material that sets its own pixel mode says it there, not in its flags */
    const own_ = control & 1 ? pixelMode(compare, blend) : undefined;
    return {
        ...plain,
        ...own_,
        tev,
        maps: textures.map(t => t.attribute),
        colour: own,
        colourFromVertex: (light & LIGHT.COLOUR_FROM_VERTEX) !== 0,
        alphaFromVertex: (light & LIGHT.ALPHA_FROM_VERTEX) !== 0,
        coords,
        usesNbt,
    };
}

function pixelMode(compare: number, blend: number): Pick<ModMaterial, 'transparency' | 'light'> {
    const first = { how: compare & 0xf, ref: (compare >> 4) & 0xff };
    const second = { how: (compare >> 20) & 0xf, ref: (compare >> 24) & 0xff };
    if ((blend & 0xf) !== BLEND_MODE_BLEND) return { transparency: first.how !== GX_ALWAYS || second.how !== GX_ALWAYS ? 'cutout' : 'opaque', light: undefined };
    const factors: Blend = { mode: BLEND_MODE_BLEND, src: (blend >> 4) & 0xf, dst: (blend >> 8) & 0xf };
    if (factors.dst !== GX_ONE) return { transparency: 'translucent', light: undefined };
    const join = (compare >> 16) & 0xf;
    const passes = ({ how, ref }: typeof first, alpha: number): boolean => COMPARE[how]?.(alpha, ref) ?? true;
    guard(join === GX_AND || join === GX_OR, () => `a material joins its two tests by ${join}, which no level's does`);
    const shows = (alpha: number): boolean => (join === GX_AND ? passes(first, alpha) && passes(second, alpha) : passes(first, alpha) || passes(second, alpha));
    return { transparency: 'translucent', light: { blend: factors, shows } };
}

/** A corner's place on the texture, moved as its material moves it. */
export const movedCoords = (v: ModelVertex, m: CoordMatrix | undefined): ModelVertex =>
    m ? { ...v, u: m[0] * v.u + m[1] * v.v + m[2], v: m[3] * v.u + m[4] * v.v + m[5] } : v;
