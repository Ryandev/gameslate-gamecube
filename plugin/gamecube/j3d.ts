/*! Derived from zeldaret/tww (CC0-1.0): the J3D model blocks' layouts (J3DGraphLoader: J3DModelLoader.h, J3DShapeFactory.h, J3DJointFactory.h, J3DMaterialFactory.h; J3DStruct.h), the joint matrix (J3DGetTranslateRotateMtx) and how a shape loads its matrices (J3DShapeMtx, J3DShapeMtxMulti) */
import { Bytes } from '@mabelguide/sdk';
import { readSmallestTimg, readTimg, TIMG_BYTES, type TimgTexture } from './j3d-texture.js';
import { drawnTriangles, type VertexFormat } from './gx-display-list.js';
import { readMaterials, type ModelMaterial, type ShownMap } from './j3d-material.js';

export type { Blend, ModelMaterial, Transparency } from './j3d-material.js';

/*
 * A J3D model (`.bmd`, `.bdl`: JSystem's, which The Wind Waker draws its rooms with) as world-space
 * triangles: the joints' matrices from JNT1 and the scene graph (INF1), each shape's display
 * lists (SHP1) read through the vertex arrays (VTX1) and the matrix tables (DRW1, EVP1), and for
 * each shape its material (MAT3, `j3d-material.ts`) with the textures (TEX1). Each corner carries
 * the coordinates of the texture its material shows. Texture matrices and lights are left out: a
 * map needs the surface's look, not the game's animation or lighting.
 */

export interface ModelVertex {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly u: number;
    readonly v: number;
    /** colour 0, 0-255 each */
    readonly r: number;
    readonly g: number;
    readonly b: number;
    readonly a: number;
}

export interface ModelTriangle {
    readonly v: readonly [ModelVertex, ModelVertex, ModelVertex];
    readonly material: number;
    /** the joint its shape hangs from, a number into the model's `joints` */
    readonly joint: number;
}

export interface J3dModel {
    readonly triangles: readonly ModelTriangle[];
    readonly materials: readonly ModelMaterial[];
    /** each joint's name */
    readonly joints: readonly string[];
    /** where each joint holds what hangs from it: three rows of four */
    readonly jointPlaces: readonly (readonly number[])[];
    readonly textureCount: number;
    /** a texture decoded on first use */
    texture(index: number): TimgTexture;
    /** the texture's smallest copy, which the GPU reads far away */
    farTexture(index: number): TimgTexture;
}

type Mtx = number[];

const MAGIC = 'J3D2';
const BLOCKS_AT = 0x20;
const NONE16 = 0xffff;
const NONE8 = 0xff;

interface Blocks {
    bytes: Bytes;
    data: Uint8Array;
    at: Map<string, number>;
}

function blocksOf(data: Uint8Array, isTable = false): Blocks {
    const bytes = new Bytes(data);
    if (data.length < BLOCKS_AT || bytes.toString('latin1', 0, 4) !== MAGIC) throw new Error('not a J3D model');
    const count = bytes.readUInt32BE(0xc);
    const at = new Map<string, number>();
    let p = BLOCKS_AT;
    for (let i = 0; i < count; i++) {
        /* a table of materials counts a block it hasn't got, where it has only pictures */
        if (isTable && p === data.length) break;
        if (p + 8 > data.length) throw new Error(`J3D block ${i} runs off the end`);
        const size = bytes.readUInt32BE(p + 4);
        if (size < 8 || p + size > data.length) throw new Error(`J3D block ${i} has size ${size}`);
        at.set(bytes.toString('latin1', p, p + 4), p);
        p += size;
    }
    return { bytes, data, at };
}

function blockAt(b: Blocks, magic: string): number {
    const at = b.at.get(magic);
    if (at === undefined) throw new Error(`the model has no ${magic} block`);
    return at;
}

/** A name table (ResNTAB): a count, then a hash and an offset per name, offsets from its start. */
function namesAt(b: Blocks, at: number): string[] {
    const count = b.bytes.readUInt16BE(at);
    const names: string[] = [];
    for (let i = 0; i < count; i++) {
        const start = at + b.bytes.readUInt16BE(at + 4 + i * 4 + 2);
        const end = b.bytes.indexOf(0, start);
        if (end < 0) throw new Error('a J3D name runs off the end');
        names.push(b.bytes.toString('latin1', start, end));
    }
    return names;
}

/* ---- joints ---- */

const IDENTITY: Mtx = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export function multiply(a: Mtx, b: Mtx): Mtx {
    const out: Mtx = [];
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
            const t = c === 3 ? (a[r * 4 + 3] ?? 0) : 0;
            out.push((a[r * 4] ?? 0) * (b[c] ?? 0) + (a[r * 4 + 1] ?? 0) * (b[4 + c] ?? 0) + (a[r * 4 + 2] ?? 0) * (b[8 + c] ?? 0) + t);
        }
    }
    return out;
}

const ANGLE = Math.PI / 0x8000;

/** A joint's own matrix: scale, then the rotation J3DGetTranslateRotateMtx builds, then the move. */
export function jointMatrix(scale: readonly number[], rot: readonly number[], trans: readonly number[]): Mtx {
    const [sx, cx] = [Math.sin((rot[0] ?? 0) * ANGLE), Math.cos((rot[0] ?? 0) * ANGLE)];
    const [sy, cy] = [Math.sin((rot[1] ?? 0) * ANGLE), Math.cos((rot[1] ?? 0) * ANGLE)];
    const [sz, cz] = [Math.sin((rot[2] ?? 0) * ANGLE), Math.cos((rot[2] ?? 0) * ANGLE)];
    const r: Mtx = [
        cz * cy, sx * cz * sy - cx * sz, cx * cz * sy + sx * sz, trans[0] ?? 0,
        sz * cy, sx * sz * sy + cx * cz, cx * sz * sy - sx * cz, trans[1] ?? 0,
        -sy, cy * sx, cy * cx, trans[2] ?? 0,
    ];
    const s = [scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1];
    return r.map((v, i) => (i % 4 === 3 ? v : v * (s[i % 4] ?? 1)));
}

const JOINT_BYTES = 0x40;

function jointLocals(b: Blocks): Mtx[] {
    const at = blockAt(b, 'JNT1');
    const count = b.bytes.readUInt16BE(at + 8);
    const init = at + b.bytes.readUInt32BE(at + 0xc);
    const index = at + b.bytes.readUInt32BE(at + 0x10);
    const locals: Mtx[] = [];
    for (let i = 0; i < count; i++) {
        const j = init + b.bytes.readUInt16BE(index + i * 2) * JOINT_BYTES;
        const f = (k: number) => b.bytes.readFloatBE(j + 4 + k * 4);
        const s16 = (k: number) => b.bytes.readInt16BE(j + 0x10 + k * 2);
        locals.push(jointMatrix([f(0), f(1), f(2)], [s16(0), s16(1), s16(2)], [f(5), f(6), f(7)]));
    }
    return locals;
}

function jointNames(b: Blocks): string[] {
    const at = blockAt(b, 'JNT1');
    return namesAt(b, at + b.bytes.readUInt32BE(at + 0x14));
}

const NODE = { END: 0x00, OPEN: 0x01, CLOSE: 0x02, JOINT: 0x10, MATERIAL: 0x11, SHAPE: 0x12 } as const;

/** The scene graph: each joint's world matrix (its parents' times its own) and each shape's material. */
function sceneGraph(b: Blocks, locals: readonly Mtx[]): { joints: Mtx[]; shapeMaterial: Map<number, number>; shapeJoint: Map<number, number> } {
    const at = blockAt(b, 'INF1');
    let p = at + b.bytes.readUInt32BE(at + 0x14);
    const end = at + b.bytes.readUInt32BE(at + 4);
    const joints: Mtx[] = locals.map(() => IDENTITY);
    const shapeMaterial = new Map<number, number>();
    const shapeJoint = new Map<number, number>();
    let current = { joint: IDENTITY, jointIndex: 0, material: -1 };
    let last = current;
    const stack: Array<typeof current> = [];
    for (; p + 4 <= end; p += 4) {
        const type = b.bytes.readUInt16BE(p);
        const index = b.bytes.readUInt16BE(p + 2);
        if (type === NODE.END) return { joints, shapeMaterial, shapeJoint };
        if (type === NODE.OPEN) {
            stack.push(current);
            current = last;
        } else if (type === NODE.CLOSE) {
            const up = stack.pop();
            if (!up) throw new Error('the model graph closes more than it opens');
            current = up;
            last = up;
        } else if (type === NODE.JOINT) {
            const local = locals[index];
            if (!local) throw new Error(`the model graph names joint ${index} of ${locals.length}`);
            const world = multiply(current.joint, local);
            joints[index] = world;
            last = { ...current, joint: world, jointIndex: index };
        } else if (type === NODE.MATERIAL) {
            last = { ...current, material: index };
        } else if (type === NODE.SHAPE) {
            if (current.material < 0 && last.material < 0) throw new Error(`shape ${index} has no material over it`);
            shapeMaterial.set(index, last.material >= 0 ? last.material : current.material);
            shapeJoint.set(index, last.jointIndex);
        } else throw new Error(`the model graph has a node of type ${type}`);
    }
    throw new Error('the model graph has no end');
}

/* ---- matrices a shape names (DRW1, EVP1) ---- */

function drawMatrices(b: Blocks, joints: readonly Mtx[]): Mtx[] {
    const drw = blockAt(b, 'DRW1');
    const count = b.bytes.readUInt16BE(drw + 8);
    const flags = drw + b.bytes.readUInt32BE(drw + 0xc);
    const indices = drw + b.bytes.readUInt32BE(drw + 0x10);
    const envelopes = b.at.has('EVP1') ? envelopeMatrices(b, joints) : [];
    const out: Mtx[] = [];
    for (let i = 0; i < count; i++) {
        const weighted = b.bytes.readUInt8(flags + i) !== 0;
        const index = b.bytes.readUInt16BE(indices + i * 2);
        const m = weighted ? envelopes[index] : joints[index];
        if (!m) throw new Error(`draw matrix ${i} names ${weighted ? 'envelope' : 'joint'} ${index}, which the model hasn't`);
        out.push(m);
    }
    return out;
}

function envelopeMatrices(b: Blocks, joints: readonly Mtx[]): Mtx[] {
    const at = blockAt(b, 'EVP1');
    const count = b.bytes.readUInt16BE(at + 8);
    const mixNum = at + b.bytes.readUInt32BE(at + 0xc);
    const mixIndex = at + b.bytes.readUInt32BE(at + 0x10);
    const mixWeight = at + b.bytes.readUInt32BE(at + 0x14);
    const invBind = at + b.bytes.readUInt32BE(at + 0x18);
    const out: Mtx[] = [];
    let k = 0;
    for (let e = 0; e < count; e++) {
        const sum: Mtx = new Array<number>(12).fill(0);
        const n = b.bytes.readUInt8(mixNum + e);
        for (let i = 0; i < n; i++, k++) {
            const joint = b.bytes.readUInt16BE(mixIndex + k * 2);
            const weight = b.bytes.readFloatBE(mixWeight + k * 4);
            const world = joints[joint];
            if (!world) throw new Error(`envelope ${e} names joint ${joint}, which the model hasn't`);
            const inv: Mtx = [];
            for (let c = 0; c < 12; c++) inv.push(b.bytes.readFloatBE(invBind + joint * 48 + c * 4));
            multiply(world, inv).forEach((v, c) => (sum[c] = (sum[c] ?? 0) + v * weight));
        }
        out.push(sum);
    }
    return out;
}

/* ---- vertex arrays (VTX1) ---- */

const ARRAY_SLOT: Readonly<Record<number, number>> = { 9: 0xc, 10: 0x10, 11: 0x18, 12: 0x1c, 0x19: 0x14 };
const arraySlot = (attr: number): number | undefined => ARRAY_SLOT[attr] ?? (attr >= 13 && attr <= 20 ? 0x20 + (attr - 13) * 4 : undefined);

function vertexFormats(b: Blocks): VertexFormat[] {
    const at = blockAt(b, 'VTX1');
    let p = at + b.bytes.readUInt32BE(at + 8);
    const formats: VertexFormat[] = [];
    for (;;) {
        const attr = b.bytes.readUInt32BE(p);
        if (attr === NONE8) return formats;
        const slot = arraySlot(attr);
        const offset = slot === undefined ? 0 : b.bytes.readUInt32BE(at + slot);
        if (offset) {
            formats.push({
                attr,
                count: b.bytes.readUInt32BE(p + 4),
                type: b.bytes.readUInt32BE(p + 8),
                frac: b.bytes.readUInt8(p + 12),
                data: b.data.subarray(at + offset, at + b.bytes.readUInt32BE(at + 4)),
            });
        }
        p += 16;
    }
}

/* ---- textures (TEX1) ---- */

function textureReader(b: Blocks): { count: number; texture: (i: number) => TimgTexture; far: (i: number) => TimgTexture } {
    const at = b.at.get('TEX1');
    if (at === undefined) {
        const none = (i: number): never => { throw new Error(`the model has no texture ${i}`); };
        return { count: 0, texture: none, far: none };
    }
    const count = b.bytes.readUInt16BE(at + 8);
    const headers = at + b.bytes.readUInt32BE(at + 0xc);
    const cache = new Map<number, TimgTexture>();
    return {
        count,
        texture(i) {
            if (!Number.isInteger(i) || i < 0 || i >= count) throw new Error(`the model has no texture ${i} (${count})`);
            const known = cache.get(i);
            if (known) return known;
            const t = readTimg(b.data, headers + i * TIMG_BYTES);
            cache.set(i, t);
            return t;
        },
        far(i) {
            if (!Number.isInteger(i) || i < 0 || i >= count) throw new Error(`the model has no texture ${i} (${count})`);
            return readSmallestTimg(b.data, headers + i * TIMG_BYTES);
        },
    };
}

/* ---- shapes (SHP1) ---- */

const SHAPE_BYTES = 0x28;
const SHAPE_MTX_MULTI = 3;

function looksIn(b: Blocks, shown: ShownMap | undefined): { mats: ModelMaterial[]; names: string[]; tex: ReturnType<typeof textureReader> } {
    const tex = textureReader(b);
    const at = b.at.get('MAT3');
    if (at === undefined) return { mats: [], names: [], tex };
    const names = namesAt(b, at + b.bytes.readUInt32BE(at + 0x14));
    return { mats: readMaterials(b.bytes, at, { names, textureCount: tex.count, shown }), names, tex };
}

/** A model's looks, in a table's where it wears one: the materials of the same name, and every picture (J3DModelData::setMaterialTable). */
function looksOf(b: Blocks, shown: ShownMap | undefined, wears: Uint8Array | undefined): Pick<ReturnType<typeof looksIn>, 'mats' | 'tex'> {
    const own = looksIn(b, shown);
    if (!wears) return own;
    const worn = looksIn(blocksOf(wears, true), shown);
    return { mats: own.mats.map((mat, i) => worn.mats[worn.names.indexOf(own.names[i] ?? '')] ?? mat), tex: worn.tex.count > 0 ? worn.tex : own.tex };
}

/** A J3D model's triangles in world space, with its materials and textures; `shown` picks the texture its corners' places are read for, and `wears` is the table of materials (.bmt) the game dresses it in. */
export function readJ3d(data: Uint8Array, shown?: ShownMap, wears?: Uint8Array): J3dModel {
    const b = blocksOf(data);
    const locals = jointLocals(b);
    const { joints, shapeMaterial, shapeJoint } = sceneGraph(b, locals);
    const draw = drawMatrices(b, joints);
    const formats = vertexFormats(b);
    if (!b.at.has('MAT3')) throw new Error(b.at.has('MAT2') ? 'the model has materials in an older layout (MAT2)' : 'the model has no MAT3 block');
    const { mats, tex } = looksOf(b, shown, wears);
    const at = blockAt(b, 'SHP1');
    const table = (offset: number) => at + b.bytes.readUInt32BE(at + offset);
    const count = b.bytes.readUInt16BE(at + 8);
    const triangles: ModelTriangle[] = [];
    for (let s = 0; s < count; s++) {
        const material = shapeMaterial.get(s);
        if (material === undefined) throw new Error(`shape ${s} isn't in the model graph`);
        const mat = mats[material];
        if (!mat) throw new Error(`shape ${s} names material ${material} of ${mats.length}`);
        const shape = table(0xc) + b.bytes.readUInt16BE(table(0x10) + s * 2) * SHAPE_BYTES;
        const type = b.bytes.readUInt8(shape);
        const groups = b.bytes.readUInt16BE(shape + 2);
        const desc = table(0x18) + b.bytes.readUInt16BE(shape + 4);
        const mtxInit = table(0x24) + b.bytes.readUInt16BE(shape + 6) * 8;
        const drawInit = table(0x28) + b.bytes.readUInt16BE(shape + 8) * 8;
        const attrs: Array<{ attr: number; type: number }> = [];
        for (let p = desc; ; p += 8) {
            const attr = b.bytes.readUInt32BE(p);
            if (attr === NONE8) break;
            attrs.push({ attr, type: b.bytes.readUInt32BE(p + 4) });
        }
        const slots: Array<Mtx | undefined> = [];
        for (let g = 0; g < groups; g++) {
            const useIndex = b.bytes.readUInt16BE(mtxInit + g * 8);
            const useCount = b.bytes.readUInt16BE(mtxInit + g * 8 + 2);
            const first = b.bytes.readUInt32BE(mtxInit + g * 8 + 4);
            /* a multi shape loads its table into the slots (0xffff keeps the slot's matrix); any other loads slot 0 */
            const load = type === SHAPE_MTX_MULTI ? Array.from({ length: useCount }, (_, i) => b.bytes.readUInt16BE(table(0x1c) + (first + i) * 2)) : [useIndex];
            load.forEach((d, i) => {
                if (d === NONE16) return;
                const m = draw[d];
                if (!m) throw new Error(`shape ${s} names draw matrix ${d} of ${draw.length}`);
                slots[i] = m;
            });
            const size = b.bytes.readUInt32BE(drawInit + g * 8);
            const start = table(0x20) + b.bytes.readUInt32BE(drawInit + g * 8 + 4);
            for (const v of drawnTriangles(data.subarray(start, start + size), attrs, formats, mat.main?.texCoord)) {
                const place = (k: 0 | 1 | 2): ModelVertex => {
                    const p = v[k];
                    const m = slots[p.matrix];
                    if (!m) throw new Error(`shape ${s} uses matrix slot ${p.matrix} before loading it`);
                    const [r, g, bl] = mat.colour === 'vertex' ? [p.r, p.g, p.b] : mat.colour;
                    const a = mat.alpha === 'vertex' ? p.a : mat.alpha;
                    return {
                        u: p.u,
                        v: p.v,
                        r,
                        g,
                        b: bl,
                        a,
                        x: (m[0] ?? 0) * p.x + (m[1] ?? 0) * p.y + (m[2] ?? 0) * p.z + (m[3] ?? 0),
                        y: (m[4] ?? 0) * p.x + (m[5] ?? 0) * p.y + (m[6] ?? 0) * p.z + (m[7] ?? 0),
                        z: (m[8] ?? 0) * p.x + (m[9] ?? 0) * p.y + (m[10] ?? 0) * p.z + (m[11] ?? 0),
                    };
                };
                triangles.push({ v: [place(0), place(1), place(2)], material, joint: shapeJoint.get(s) ?? 0 });
            }
        }
    }
    return {
        triangles,
        materials: mats,
        joints: jointNames(b),
        jointPlaces: joints,
        textureCount: tex.count,
        texture: tex.texture,
        farTexture: tex.far,
    };
}
