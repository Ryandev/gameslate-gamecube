import type { Rgba } from '../tev.js';
import { writer } from './fake-disc.js';

/* GXTexGenType: a matrix on a vertex attribute, or the lookup by a lit colour; GXTexGenSrc's first colour */
const GX_TG_MTX2X4 = 1;
const GX_TG_SRTG = 10;
const GX_TG_COLOR0 = 19;

/*
 * Hand-made J3D models for tests, written from the block layouts j3d.ts and j3d-material.ts read
 * (J3DGraphLoader's, from zeldaret/tww): one joint per entry of `joints`, one shape a material,
 * every vertex attribute indexed by 16 bits through one index per corner. Only bytes the tests
 * choose.
 */

export interface FakeStage {
    /** the texture map sampled, and the coordinate it's sampled at (0xff: none) */
    readonly texMap?: number;
    readonly texCoord?: number;
    readonly colorIn: readonly [number, number, number, number];
    readonly alphaIn: readonly [number, number, number, number];
    /** GXTevRegID the stage writes: 0 PREV (the default) */
    readonly reg?: number;
    readonly op?: number;
    /** the alpha half's settings where they differ from the colour half's (op, reg) */
    readonly alphaReg?: number;
    readonly alphaOp?: number;
    readonly bias?: number;
    readonly scale?: number;
    readonly kColorSel?: number;
    /** the lit channel it takes, by GXChannelID: 4, the first, unless given */
    readonly channel?: number;
}

export interface FakeMaterial {
    readonly name: string;
    readonly stages: readonly FakeStage[];
    /** the model's texture each map holds */
    readonly maps?: readonly number[];
    /** each texture coordinate's source: GX_TG_TEX0 (4) and up from the vertex, others generated
     * (a colour, GX_TG_COLOR0 (19) and up, as the SRTG lookup an actor's toon ramp takes) */
    readonly texGens?: readonly number[];
    readonly tevColours?: readonly Rgba[];
    readonly konst?: readonly Rgba[];
    /** leaves every TEV register and constant but the first unset */
    readonly unsetColours?: boolean;
    /** blended: by the material's mode, its blend mode or both (true) */
    readonly translucent?: boolean | 'mode' | 'blend';
    /** an alpha test (GX_GREATER), or the comparison both its halves make */
    readonly cutout?: boolean | number;
    /** the alpha test's GXAlphaOp (AND unless given), and its second comparison where it differs */
    readonly alphaOp?: number;
    readonly alphaComp1?: number;
    readonly cull?: number;
    /** colour channel 0 takes this register colour, not the vertex's */
    readonly matColour?: Rgba;
    /** alpha channel 0's own entry, where it differs from colour channel 0's: the vertex's alpha or the register's */
    readonly alphaChannel?: 'vertex' | 'register';
    /** has a second colour channel, and whether lights fall on it */
    readonly second?: 'lit' | 'unlit';
    /** leaves the material colour and every channel entry unset */
    readonly unsetChannels?: boolean;
}

export interface FakeTexture {
    readonly format: number;
    readonly width: number;
    readonly height: number;
    readonly data: readonly number[];
    readonly wrapS?: number;
    readonly wrapT?: number;
}

export interface FakeModel {
    readonly joints?: ReadonlyArray<{ scale?: readonly number[]; rot?: readonly number[]; trans?: readonly number[] }>;
    readonly positions: ReadonlyArray<readonly [number, number, number]>;
    readonly colours?: readonly Rgba[];
    readonly uvs?: ReadonlyArray<readonly [number, number]>;
    /** a second set of places, for a second texture */
    readonly uvs2?: ReadonlyArray<readonly [number, number]>;
    readonly shapes: ReadonlyArray<{ material: number; joint?: number; primitive?: number; corners: readonly number[] }>;
    readonly materials: readonly FakeMaterial[];
    readonly textures?: readonly FakeTexture[];
}

export const PRIMITIVE_TRIANGLES = 0x90;
export const PRIMITIVE_STRIP = 0x98;
const NONE16 = 0xffff;
const ATTR = { POS: 9, CLR0: 11, TEX0: 13, TEX1: 14 } as const;
const INDEX16 = 3;
const F32 = 4;
const RGBA8 = 5;

type W = ReturnType<typeof writer>;

/** A block: its tag, size, then the body `fill` writes given its start, padded to 32 bytes. */
function block(tag: string, fill: (w: W) => void): Uint8Array {
    const w = writer().ascii(tag).u32(0);
    fill(w);
    w.pad(Math.ceil(w.length / 32) * 32);
    const out = w.done();
    new DataView(out.buffer).setUint32(4, out.length);
    return out;
}

/** Writes tables at offsets the header slots (from the block's start) point to. */
function tables(w: W, headerEnd: number, slots: ReadonlyArray<[number, (w: W) => void]>): void {
    w.pad(headerEnd);
    for (const [slot, write] of slots) {
        while (w.length % 4) w.u8(0);
        const at = w.length;
        write(w);
        w.bytes[slot] = (at >>> 24) & 0xff;
        w.bytes[slot + 1] = (at >>> 16) & 0xff;
        w.bytes[slot + 2] = (at >>> 8) & 0xff;
        w.bytes[slot + 3] = at & 0xff;
    }
}

function names(w: W, list: readonly string[]): void {
    w.u16(list.length).u16(0xffff);
    let at = 4 + list.length * 4;
    for (const n of list) {
        w.u16(0).u16(at);
        at += n.length + 1;
    }
    for (const n of list) w.ascii(n).u8(0);
}

function inf1(m: FakeModel): Uint8Array {
    const joints = m.joints?.length ?? 1;
    return block('INF1', w => {
        w.u16(0).u16(0xffff).u32(m.shapes.length).u32(m.positions.length);
        tables(w, 0x18, [
            [0x14, t => {
                for (let j = 0; j < joints; j++) t.u16(0x10).u16(j).u16(0x01).u16(0);
                for (const [s, shape] of m.shapes.entries()) t.u16(0x11).u16(shape.material).u16(0x01).u16(0).u16(0x12).u16(s).u16(0x02).u16(0);
                for (let j = 0; j < joints; j++) t.u16(0x02).u16(0);
                t.u16(0).u16(0);
            }],
        ]);
    });
}

function jnt1(m: FakeModel): Uint8Array {
    const joints = m.joints ?? [{}];
    return block('JNT1', w => {
        w.u16(joints.length).u16(0xffff);
        tables(w, 0x18, [
            [0x0c, t => {
                for (const j of joints) {
                    t.u16(0).u8(0).u8(0);
                    for (const v of j.scale ?? [1, 1, 1]) t.f32(v);
                    for (const v of j.rot ?? [0, 0, 0]) t.u16(v & 0xffff);
                    t.u16(0);
                    for (const v of j.trans ?? [0, 0, 0]) t.f32(v);
                    t.pad(t.length + 0x40 - 0x24);
                }
            }],
            [0x10, t => joints.forEach((_, i) => t.u16(i))],
            [0x14, t => names(t, joints.map((_, i) => `joint${i}`))],
        ]);
    });
}

function drw1(m: FakeModel): Uint8Array {
    const joints = m.joints?.length ?? 1;
    return block('DRW1', w => {
        w.u16(joints).u16(0xffff);
        tables(w, 0x14, [
            [0x0c, t => { for (let j = 0; j < joints; j++) t.u8(0); }],
            [0x10, t => { for (let j = 0; j < joints; j++) t.u16(j); }],
        ]);
    });
}

function attrsOf(m: FakeModel): number[] {
    return [ATTR.POS, ...(m.colours ? [ATTR.CLR0] : []), ...(m.uvs ? [ATTR.TEX0] : []), ...(m.uvs2 ? [ATTR.TEX1] : [])];
}

type Slot = [number, (w: W) => void];
const colourTable = (m: FakeModel): Slot[] => (m.colours ? [[0x18, t => { for (const c of m.colours ?? []) for (const v of c) t.u8(v); }]] : []);
const uvTable = (slot: number, uvs: FakeModel['uvs']): Slot[] => (uvs ? [[slot, t => { for (const uv of uvs) for (const v of uv) t.f32(v); }]] : []);

function vtx1(m: FakeModel): Uint8Array {
    return block('VTX1', w => {
        w.u32(0);
        tables(w, 0x40, [
            [0x08, t => {
                t.u32(ATTR.POS).u32(1).u32(F32).u8(0).pad(t.length + 3);
                if (m.colours) t.u32(ATTR.CLR0).u32(1).u32(RGBA8).u8(0).pad(t.length + 3);
                if (m.uvs) t.u32(ATTR.TEX0).u32(1).u32(F32).u8(0).pad(t.length + 3);
                if (m.uvs2) t.u32(ATTR.TEX1).u32(1).u32(F32).u8(0).pad(t.length + 3);
                t.u32(0xff).u32(0).u32(0).u32(0);
            }],
            [0x0c, t => { for (const p of m.positions) for (const v of p) t.f32(v); }],
            ...colourTable(m),
            ...uvTable(0x20, m.uvs),
            ...uvTable(0x24, m.uvs2),
        ]);
    });
}

function shp1(m: FakeModel): Uint8Array {
    const attrs = attrsOf(m);
    const lists = m.shapes.map(s => {
        const dl = writer().u8(s.primitive ?? PRIMITIVE_TRIANGLES).u16(s.corners.length);
        for (const c of s.corners) for (let a = 0; a < attrs.length; a++) dl.u16(c);
        dl.pad(Math.ceil(dl.length / 32) * 32);
        return dl.done();
    });
    return block('SHP1', w => {
        w.u16(m.shapes.length).u16(0xffff);
        tables(w, 0x2c, [
            [0x0c, t => m.shapes.forEach((_, i) => t.u8(0).u8(0xff).u16(1).u16(0).u16(i).u16(i).pad(t.length + 0x28 - 10))],
            [0x10, t => m.shapes.forEach((_, i) => t.u16(i))],
            [0x18, t => { for (const a of attrs) t.u32(a).u32(INDEX16); t.u32(0xff).u32(0); }],
            [0x1c, t => t.u16(0)],
            [0x20, t => lists.forEach(l => t.raw(l))],
            [0x24, t => m.shapes.forEach(s => t.u16(s.joint ?? 0).u16(1).u32(0))],
            [0x28, t => {
                let at = 0;
                for (const l of lists) {
                    t.u32(l.length).u32(at);
                    at += l.length;
                }
            }],
        ]);
    });
}

const STAGES = 16;

function mat3(m: FakeModel): Uint8Array {
    const mats = m.materials;
    const flat = <T>(f: (mat: FakeMaterial) => readonly T[]): T[] => mats.flatMap(f);
    const firstOf = (f: (mat: FakeMaterial) => readonly unknown[]) => mats.map((_, i) => mats.slice(0, i).reduce((n, x) => n + f(x).length, 0));
    const stageAt = firstOf(x => x.stages);
    const genAt = firstOf(x => x.texGens ?? []);
    const mapAt = firstOf(x => x.maps ?? []);
    const entry = (w: W, mat: FakeMaterial, i: number): void => {
        const start = w.length;
        const u16s = (count: number, f: (k: number) => number) => { for (let k = 0; k < count; k++) w.u16(f(k)); };
        w.u8(mat.translucent === true || mat.translucent === 'mode' ? 4 : 1).u8(i).u8(0).u8(0).u8(i).u8(0).u8(0).u8(0);
        u16s(2, k => (k === 0 && !mat.unsetChannels ? i : NONE16));
        u16s(4, k => (mat.unsetChannels || k === 3 || (k === 2 && !mat.second) ? NONE16 : mats.length * k + i));
        w.pad(start + 0x28);
        u16s(8, k => (k < (mat.texGens?.length ?? 0) ? (genAt[i] ?? 0) + k : NONE16));
        w.pad(start + 0x84);
        u16s(8, k => (k < (mat.maps?.length ?? 0) ? (mapAt[i] ?? 0) + k : NONE16));
        u16s(4, k => (mat.unsetColours && k > 0 ? NONE16 : i * 4 + k));
        for (let k = 0; k < STAGES; k++) w.u8(mat.stages[k]?.kColorSel ?? 0x0c);
        for (let k = 0; k < STAGES; k++) w.u8(0x1c);
        u16s(STAGES, k => (k < mat.stages.length ? (stageAt[i] ?? 0) + k : NONE16));
        u16s(4, k => (mat.unsetColours && k > 0 ? NONE16 : i * 4 + k));
        u16s(STAGES, k => (k < mat.stages.length ? (stageAt[i] ?? 0) + k : NONE16));
        w.pad(start + 0x146);
        w.u16(mat.cutout === undefined || mat.cutout === false ? NONE16 : i).u16(i).u16(NONE16);
    };
    return block('MAT3', w => {
        w.u16(mats.length).u16(0xffff);
        tables(w, 0x84, [
            [0x0c, t => mats.forEach((mat, i) => entry(t, mat, i))],
            [0x10, t => mats.forEach((_, i) => t.u16(i))],
            [0x14, t => names(t, mats.map(x => x.name))],
            [0x1c, t => mats.forEach(x => t.u32(x.cull ?? 2))],
            [0x20, t => mats.forEach(x => { for (const v of x.matColour ?? [255, 255, 255, 255]) t.u8(v); })],
            [0x28, t => {
                mats.forEach(x => t.u8(1).u8(x.matColour ? 0 : 1).u8(0).u8(0).u8(0).u8(0).u16(0));
                mats.forEach(x => t.u8(1).u8((x.alphaChannel ?? (x.matColour ? 'register' : 'vertex')) === 'register' ? 0 : 1).u8(0).u8(0).u8(0).u8(0).u16(0));
                mats.forEach(x => t.u8(x.second === 'lit' ? 1 : 0).u8(0).u8(0).u8(0).u8(0).u8(0).u16(0));
            }],
            [0x38, t => flat(x => x.texGens ?? []).forEach(src => t.u8(src >= GX_TG_COLOR0 ? GX_TG_SRTG : GX_TG_MTX2X4).u8(src).u8(60).u8(0))],
            [0x48, t => flat(x => x.maps ?? []).forEach(n => t.u16(n))],
            [0x4c, t => flat(x => x.stages).forEach(s => t.u8(s.texCoord ?? 0xff).u8(s.texMap ?? 0xff).u8(s.channel ?? 4).u8(0))],
            [0x50, t => mats.forEach(x => { for (let k = 0; k < 4; k++) for (const v of x.tevColours?.[k] ?? [0, 0, 0, 0]) t.u16(v & 0xffff); })],
            [0x54, t => mats.forEach(x => { for (let k = 0; k < 4; k++) for (const v of x.konst?.[k] ?? [255, 255, 255, 255]) t.u8(v); })],
            [0x58, t => mats.forEach(x => t.u8(x.stages.length))],
            [0x5c, t => flat(x => x.stages).forEach(s => {
                t.u8(0xff).raw(s.colorIn).u8(s.op ?? 0).u8(s.bias ?? 0).u8(s.scale ?? 0).u8(1).u8(s.reg ?? 0);
                t.raw(s.alphaIn).u8(s.alphaOp ?? s.op ?? 0).u8(s.bias ?? 0).u8(s.scale ?? 0).u8(1).u8(s.alphaReg ?? s.reg ?? 0).u8(0xff);
            })],
            [0x6c, t => mats.forEach(x => { const c = typeof x.cutout === 'number' ? x.cutout : 4; t.u8(c).u8(0).u8(x.alphaOp ?? 0).u8(x.alphaComp1 ?? c).u8(0).u8(0).u16(0); })],
            [0x70, t => mats.forEach(x => t.u8(x.translucent === true || x.translucent === 'blend' ? 1 : 0).u8(4).u8(5).u8(0))],
        ]);
    });
}

function tex1(textures: readonly FakeTexture[]): Uint8Array {
    return block('TEX1', w => {
        w.u16(textures.length).u16(0xffff);
        tables(w, 0x14, [
            [0x0c, t => {
                const headers = t.length;
                let image = textures.length * 0x20;
                textures.forEach((x, i) => {
                    const at = headers + i * 0x20;
                    t.u8(x.format).u8(0).u16(x.width).u16(x.height).u8(x.wrapS ?? 1).u8(x.wrapT ?? 1).u8(0).u8(0).u16(0).u32(0);
                    t.pad(at + 0x1c).u32(image - i * 0x20);
                    image += x.data.length;
                });
                for (const x of textures) t.raw(x.data);
            }],
        ]);
    });
}

/** A J3D model file holding `m`. */
export function buildJ3d(m: FakeModel): Uint8Array {
    const blocks = [inf1(m), vtx1(m), jnt1(m), shp1(m), mat3(m), tex1(m.textures ?? []), drw1(m)];
    const w = writer().ascii('J3D2bdl4').u32(0).u32(blocks.length).pad(0x20);
    for (const b of blocks) w.raw(b);
    const out = w.done();
    new DataView(out.buffer).setUint32(8, out.length);
    return out;
}
