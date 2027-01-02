/*! Derived from zeldaret/tww (CC0-1.0): J3D's defaults for an unset material index (J3DMaterialFactory's newColorChan, newTevColor, newTevKColor; J3DTevs.cpp's j3dDefaultColorChanInfo, j3dDefaultColInfo), the MAT3 block's layout (J3DMaterialBlock, J3DMaterialInitData, J3DTevOrderInfo, J3DTevStageInfo, J3DTexCoordInfo, J3DColorChanInfo, J3DAlphaCompInfo, J3DBlendInfo in J3DGraphLoader) and which materials draw see-through (J3DMaterialFactory's material modes) */
import type { Bytes } from '@mabelguide/sdk';
import type { Rgba, TevSetup, TevStage } from './tev.js';

/*
 * A J3D model's materials (MAT3): each one's TEV stages, registers and constants, which of the
 * model's textures each texture map holds, which vertex coordinates each texture coordinate
 * comes from, its colour source, culling and whether it draws see-through. Texture matrices,
 * swap tables, indirect stages and lights are left out: the maps draw a surface's look, not the
 * game's animation or lighting.
 */

export type Transparency = 'opaque' | 'cutout' | 'translucent';

/** How a see-through surface joins what is behind it (J3DBlendInfo): GXBlendMode 1 mixes the two by
 * its factors (GXBlendFactor), 3 takes the surface away from what is behind. */
export interface Blend {
    readonly mode: number;
    readonly src: number;
    readonly dst: number;
}

export interface ModelMaterial {
    readonly name: string;
    readonly transparency: Transparency;
    /** undefined where the material sets none */
    readonly blend: Blend | undefined;
    /** GXCullMode: 0 none, 1 front, 2 back, 3 all */
    readonly cull: number;
    /** colour channel 0's source: the vertex's colour, or the material's own (GX_SRC_REG) */
    readonly colour: 'vertex' | Rgba;
    /** alpha channel 0's, which J3D sets apart (its second channel entry, ALPHA0) */
    readonly alpha: 'vertex' | number;
    readonly tev: TevSetup;
    /** the model's texture each of the eight texture maps holds */
    readonly maps: ReadonlyArray<number | undefined>;
    /** where each of the eight texture coordinates comes from: the vertex's own set (0 to 7), or
     * undefined for one made some other way */
    readonly coords: ReadonlyArray<number | undefined>;
    /** the stage whose texture the surface shows (see `mainStage`); undefined when none samples one */
    readonly main: { readonly texture: number; readonly texCoord: number } | undefined;
    /** the texture maps a stage samples at a coordinate made from the lit colour (GX_TG_SRTG from
     * GX_TG_COLOR0): an actor's toon ramp, a lookup by how lit the surface is, not a place on it */
    readonly toonMaps: ReadonlySet<number>;
    /** the texture maps a stage samples at a coordinate made from the surface's own shape (its normal,
     * binormal, tangent or position): a sheen that slides over it, not a place on it */
    readonly sheenMaps: ReadonlySet<number>;
}

const MATERIAL_BYTES = 0x14c;
const MATERIAL_MODE_TRANSLUCENT = 4;
const GX_BM_BLEND = 1;
const GX_ALWAYS = 7;
/* GXAlphaOp */
const GX_AOP_AND = 0;
const GX_AOP_OR = 1;
/* the GXTexGenSrcs before it: the position, the normal, the binormal and the tangent */
const GX_TG_TEX0 = 4;
const GX_TG_TEX7 = 11;
/* GXTexGenType's lookup by a colour's red and green (SRTG), and GXTexGenSrc's lit colour 0 */
const GX_TG_SRTG = 10;
const GX_TG_COLOR0 = 19;
const GX_SRC_REG = 0;
const NONE16 = 0xffff;
const NONE8 = 0xff;
const MAPS = 8;
const STAGE_BYTES = 20;
const TEVC_TEXC = 8;
const TEVC_TEXA = 9;

interface Tables {
    readonly bytes: Bytes;
    /** a table's start, from its offset's place in the block header */
    readonly table: (offset: number) => number;
}

const rgbaAt = (bytes: Bytes, at: number): Rgba => [bytes.readUInt8(at), bytes.readUInt8(at + 1), bytes.readUInt8(at + 2), bytes.readUInt8(at + 3)];

/* J3D's defaults for an unset index (J3DMaterialFactory, J3DTevs.cpp): a channel takes the
 * material colour (j3dDefaultColorChanInfo's GX_SRC_REG), which is white (j3dDefaultColInfo); a
 * TEV register is clear and a constant white (newTevColor, newTevKColor) */
const DEFAULT_COLOUR: Rgba = [255, 255, 255, 255];
const DEFAULT_REGISTER: Rgba = [0, 0, 0, 0];
const DEFAULT_KONST: Rgba = [255, 255, 255, 255];

/** Where channel `slot` (0 COLOR0, 1 ALPHA0) takes its value: the vertex, or material colour 0. */
function channelSource({ bytes, table }: Tables, m: number, slot: number): 'vertex' | Rgba {
    const chan = bytes.readUInt16BE(m + 0xc + slot * 2);
    if (chan !== NONE16 && bytes.readUInt8(table(0x28) + chan * 8 + 1) !== GX_SRC_REG) return 'vertex';
    const idx = bytes.readUInt16BE(m + 0x8);
    return idx === NONE16 ? DEFAULT_COLOUR : rgbaAt(bytes, table(0x20) + idx * 4);
}

function alphaSource(t: Tables, m: number): ModelMaterial['alpha'] {
    const source = channelSource(t, m, 1);
    return source === 'vertex' ? source : source[3];
}

function blendOf({ bytes, table }: Tables, m: number): Blend | undefined {
    const index = bytes.readUInt16BE(m + 0x148);
    if (index === NONE16) return undefined;
    const at = table(0x70) + index * 4;
    return { mode: bytes.readUInt8(at), src: bytes.readUInt8(at + 1), dst: bytes.readUInt8(at + 2) };
}

function transparencyOf({ bytes, table }: Tables, m: number): Transparency {
    const blend = bytes.readUInt16BE(m + 0x148);
    const blendMode = blend === NONE16 ? 0 : bytes.readUInt8(table(0x70) + blend * 4);
    if (bytes.readUInt8(m) & MATERIAL_MODE_TRANSLUCENT || blendMode === GX_BM_BLEND) return 'translucent';
    const comp = bytes.readUInt16BE(m + 0x146);
    if (comp === NONE16) return 'opaque';
    const c = table(0x6c) + comp * 8;
    /* J3DAlphaCompInfo: comp0, ref0, op, comp1, ref1; a test every texel passes draws opaque */
    const always = [bytes.readUInt8(c), bytes.readUInt8(c + 3)].map(f => f === GX_ALWAYS);
    const op = bytes.readUInt8(c + 2);
    const passesAll = op === GX_AOP_OR ? always.some(Boolean) : op === GX_AOP_AND && always.every(Boolean);
    return passesAll ? 'opaque' : 'cutout';
}

/* the TEV settings tev.ts evaluates: add, subtract or a comparison, the three biases, the four scales, the four
 * registers, the colour inputs to ZERO (15) and the alpha inputs to ZERO (7) */
function checkStage(s: number, colorIn: number[], alphaIn: number[], [cOp, cBias, cScale, cReg, aOp, aBias, aScale, aReg]: number[]): void {
    const bad = (what: string, v: number | undefined) => {
        throw new Error(`TEV stage ${s}: ${what} ${v ?? '?'} isn't one Mabel evaluates`);
    };
    for (const [op, bias, scale] of [[cOp, cBias, cScale], [aOp, aBias, aScale]]) {
        if (op === undefined || (op > 1 && op < 8) || op > 15) bad('operation', op);
        /* a comparison takes neither: its bias is the compare mode (3), its scale the test */
        if (op !== undefined && op >= 8) continue;
        if (bias === undefined || bias > 2) bad('bias', bias);
        if (scale === undefined || scale > 3) bad('scale', scale);
    }
    for (const reg of [cReg, aReg]) if (reg === undefined || reg > 3) bad('register', reg);
    for (const c of colorIn) if (c > 15) bad('colour input', c);
    for (const a of alphaIn) if (a > 7) bad('alpha input', a);
}

/* GXChannelID's COLOR1A1, and the material's entry for its colour */
const GX_COLOR1A1 = 5;
const COLOR1_SLOT = 2;

/** Whether a stage's lit colour is the second channel's, and lights fall on that. */
function takesHighlight({ bytes, table }: Tables, m: number, order: number): boolean {
    if (bytes.readUInt8(order + 2) !== GX_COLOR1A1) return false;
    const chan = bytes.readUInt16BE(m + 0xc + COLOR1_SLOT * 2);
    return chan !== NONE16 && bytes.readUInt8(table(0x28) + chan * 8) === 1;
}

function tevOf(t: Tables, m: number): TevSetup {
    const { bytes, table } = t;
    const count = bytes.readUInt8(table(0x58) + bytes.readUInt8(m + 4));
    const stages = Array.from({ length: count }, (_, s): TevStage => {
        const orderIdx = bytes.readUInt16BE(m + 0xbc + s * 2);
        const stageIdx = bytes.readUInt16BE(m + 0xe4 + s * 2);
        if (stageIdx === NONE16) throw new Error(`a material's TEV stage ${s} of ${count} has no settings`);
        const order = orderIdx === NONE16 ? undefined : table(0x4c) + orderIdx * 4;
        const q = table(0x5c) + stageIdx * STAGE_BYTES;
        const u8 = (o: number) => bytes.readUInt8(q + o);
        checkStage(s, [u8(1), u8(2), u8(3), u8(4)], [u8(10), u8(11), u8(12), u8(13)], [u8(5), u8(6), u8(7), u8(9), u8(14), u8(15), u8(16), u8(18)]);
        return {
            texCoord: order === undefined ? NONE8 : bytes.readUInt8(order),
            texMap: order === undefined ? NONE8 : bytes.readUInt8(order + 1),
            colorIn: [u8(1), u8(2), u8(3), u8(4)],
            colorOp: u8(5),
            colorBias: u8(6),
            colorScale: u8(7),
            colorReg: u8(9),
            alphaIn: [u8(10), u8(11), u8(12), u8(13)],
            alphaOp: u8(14),
            alphaBias: u8(15),
            alphaScale: u8(16),
            alphaReg: u8(18),
            kColorSel: bytes.readUInt8(m + 0x9c + s),
            kAlphaSel: bytes.readUInt8(m + 0xac + s),
            ...(order !== undefined && takesHighlight(t, m, order) ? { isHighlight: true as const } : {}),
        };
    });
    const colour = (i: number): Rgba => {
        const idx = bytes.readUInt16BE(m + 0xdc + i * 2);
        if (idx === NONE16) return DEFAULT_REGISTER;
        const at = table(0x50) + idx * 8;
        return [bytes.readInt16BE(at), bytes.readInt16BE(at + 2), bytes.readInt16BE(at + 4), bytes.readInt16BE(at + 6)];
    };
    const konst = (i: number): Rgba => {
        const idx = bytes.readUInt16BE(m + 0x94 + i * 2);
        return idx === NONE16 ? DEFAULT_KONST : rgbaAt(bytes, table(0x54) + idx * 4);
    };
    return { stages, registers: [0, 1, 2, 3].map(colour), konst: [0, 1, 2, 3].map(konst) };
}

/**
 * The stage whose texture a map shows: the first whose colour takes the texel, else the first that
 * samples a texture at all (one whose texel only sets alpha). Its coordinates must come from the
 * vertex: a coordinate the GPU generates (from a normal, a position) has no fixed place on a map.
 * `wanted`: the texture map to show instead, where a stage samples it.
 */
function mainStage(tev: TevSetup, maps: ReadonlyArray<number | undefined>, { texGen, isLookup, wanted }: { readonly texGen: (coord: number) => number | undefined; readonly isLookup: (coord: number) => boolean; readonly wanted: number | undefined }): ModelMaterial['main'] {
    /* an actor's toon ramp, looked up by its light, or a sheen, by its shape, is no surface's texture:
     * the stage after it is */
    const sampling = tev.stages.filter(s => s.texMap !== NONE8 && maps[s.texMap] !== undefined && !isLookup(s.texCoord));
    const stage = sampling.find(s => s.texMap === wanted) ?? sampling.find(s => s.colorIn.some(i => i === TEVC_TEXC || i === TEVC_TEXA)) ?? sampling[0];
    if (!stage) return undefined;
    const texture = maps[stage.texMap];
    const texCoord = texGen(stage.texCoord);
    return texture === undefined || texCoord === undefined ? undefined : { texture, texCoord };
}

function nameOf(names: readonly string[], i: number): string {
    const name = names[i];
    if (name === undefined) throw new Error(`material ${i} has no name (${names.length} names)`);
    return name;
}

/** Which of a material's texture maps a drawing shows; undefined for the usual one (`mainStage`). */
export type ShownMap = (tev: TevSetup) => number | undefined;

/** The model's materials, in the order shapes name them. */
export function readMaterials(bytes: Bytes, at: number, { names, textureCount, shown }: { readonly names: readonly string[]; readonly textureCount: number; readonly shown: ShownMap | undefined }): ModelMaterial[] {
    const table = (offset: number) => at + bytes.readUInt32BE(at + offset);
    const t: Tables = { bytes, table };
    const count = bytes.readUInt16BE(at + 8);
    const init = table(0xc);
    const ids = table(0x10);
    return Array.from({ length: count }, (_, i): ModelMaterial => {
        const m = init + bytes.readUInt16BE(ids + i * 2) * MATERIAL_BYTES;
        const maps = Array.from({ length: MAPS }, (_, k) => {
            const idx = bytes.readUInt16BE(m + 0x84 + k * 2);
            if (idx === NONE16) return undefined;
            const texNo = bytes.readUInt16BE(table(0x48) + idx * 2);
            if (texNo >= textureCount) throw new Error(`material ${i} names texture ${texNo} of ${textureCount}`);
            return texNo;
        });
        const texGen = (coord: number): number | undefined => {
            const idx = coord === NONE8 ? NONE16 : bytes.readUInt16BE(m + 0x28 + coord * 2);
            const src = idx === NONE16 ? -1 : bytes.readUInt8(table(0x38) + idx * 4 + 1);
            return src >= GX_TG_TEX0 && src <= GX_TG_TEX7 ? src - GX_TG_TEX0 : undefined;
        };
        const isToonCoord = (coord: number): boolean => {
            const idx = coord === NONE8 ? NONE16 : bytes.readUInt16BE(m + 0x28 + coord * 2);
            if (idx === NONE16) return false;
            const at = table(0x38) + idx * 4;
            return bytes.readUInt8(at) === GX_TG_SRTG && bytes.readUInt8(at + 1) === GX_TG_COLOR0;
        };
        const isSheenCoord = (coord: number): boolean => {
            const idx = coord === NONE8 ? NONE16 : bytes.readUInt16BE(m + 0x28 + coord * 2);
            return idx !== NONE16 && bytes.readUInt8(table(0x38) + idx * 4 + 1) < GX_TG_TEX0;
        };
        const tev = tevOf(t, m);
        return {
            name: nameOf(names, i),
            transparency: transparencyOf(t, m),
            blend: blendOf(t, m),
            cull: bytes.readUInt32BE(table(0x1c) + bytes.readUInt8(m + 1) * 4),
            colour: channelSource(t, m, 0),
            alpha: alphaSource(t, m),
            tev,
            maps,
            coords: Array.from({ length: MAPS }, (_, c) => texGen(c)),
            main: mainStage(tev, maps, { texGen, isLookup: c => isToonCoord(c) || isSheenCoord(c), wanted: shown?.(tev) }),
            toonMaps: new Set(tev.stages.filter(st => st.texMap !== NONE8 && isToonCoord(st.texCoord)).map(st => st.texMap)),
            sheenMaps: new Set(tev.stages.filter(st => st.texMap !== NONE8 && isSheenCoord(st.texCoord)).map(st => st.texMap)),
        };
    });
}
