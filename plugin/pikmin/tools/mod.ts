/*! Derived from projectPiki/pikmin (CC0-1.0): the .mod model's chunks (BaseShape::read, Mesh::read, MtxGroup::read, Joint::read, TexImg::read, TexAttr::read, BaseCollTriInfo::read), its vertices' order (DGXGraphics::setupVtxDesc) and what a map triangle's code says (MapCode) */
import { guard, guardNotNull } from '@mabelguide/sdk';
import { decodeBti, GX_TF, imageBytes } from '../../gamecube/bti.js';
import { drawnTriangles, GX_ATTR, GX_ATTR_TYPE, type VertexFormat } from '../../gamecube/gx-display-list.js';
import { jointMatrix, multiply, type ModelVertex } from '../../gamecube/j3d.js';
import { GX_WRAP, type TimgTexture } from '../../gamecube/j3d-texture.js';
import type { TevSetup } from '../../gamecube/tev.js';
import type { Vec3 } from '../../wind-waker/tools/dzb.js';
import { readMaterial, readTev, type ModMaterial } from './mod-material.js';
import { FileReader } from './reader.js';

/*
 * The game's own model file: chunks one after another, each a kind and a length, then its data on
 * the next 32-byte line. A level's model also holds what is walked on, each triangle with a code
 * for what it is made of.
 */

const CHUNK = {
    VERTEX: 0x10,
    COLOUR: 0x13,
    TEXCOORD0: 0x18,
    TEXCOORD7: 0x1f,
    TEXTURE: 0x20,
    TEXTURE_ATTRIBUTE: 0x22,
    MATERIAL: 0x30,
    VERTEX_MATRIX: 0x40,
    MESH: 0x50,
    JOINT: 0x60,
    COLLISION: 0x100,
    END: 0xffff,
} as const;

const MESH_FLAG = { MATRIX: 1, TEX1_MATRIX: 2, COLOUR: 4, FIRST_COORDS: 8, NBT: 1 << 16 } as const;
const COORD_SETS = 8;
const GX_F32 = 4;
const GX_RGBA8 = 5;
/* the game's texture formats, as the graphics chip numbers them */
const FORMATS: readonly number[] = [GX_TF.RGB565, GX_TF.CMPR, GX_TF.RGB5A3, GX_TF.I4, GX_TF.I8, GX_TF.IA4, GX_TF.IA8, GX_TF.RGBA8];
const WRAP = { CLAMP_S: 1, MIRROR_S: 2, CLAMP_T: 0x100, MIRROR_T: 0x200 } as const;
/* which side of a face is left out, as the chip numbers it: its list says 1 for the front, 0 for the back */
const GX_CULL = { NONE: 0, FRONT: 1, BACK: 2 } as const;
const S16_A_RADIAN = 0x8000 / Math.PI;

export const SURFACE = { SOLID: 0, ROCK: 1, GRASS: 2, WOOD: 3, MUD: 4, WATER: 5, HOLE: 6 } as const;

export interface ModTriangle {
    readonly v: readonly [ModelVertex, ModelVertex, ModelVertex];
    readonly material: number;
    readonly cull: number;
    /** the part of the model it hangs on */
    readonly joint: number;
}

export interface CollisionTriangle {
    readonly a: Vec3;
    readonly b: Vec3;
    readonly c: Vec3;
    /** what it is made of (`SURFACE`) */
    readonly surface: number;
    /** 0 holds, 1 and 2 let a walker slide down */
    readonly slip: number;
    /** which way is up from it: 1 flat ground, 0 a wall */
    readonly up: number;
}

export interface ModModel {
    readonly triangles: readonly ModTriangle[];
    readonly materials: readonly ModMaterial[];
    readonly collision: readonly CollisionTriangle[];
    /** the text after the model: the paths its Pikmin walk, its lights */
    readonly trailer: Uint8Array;
    /** a texture attribute's texture, decoded when first asked for */
    texture(attribute: number): TimgTexture;
}

interface Draw {
    readonly flags: number;
    readonly cull: number;
    /** per matrix slot, the vertex matrix it holds */
    readonly slots: readonly number[];
    readonly list: Uint8Array;
}
interface Mesh {
    readonly joint: number;
    readonly draws: readonly Draw[];
}
interface Joint {
    readonly parent: number;
    readonly own: readonly number[];
    readonly shown: ReadonlyArray<{ readonly material: number; readonly mesh: number }>;
}
interface Image {
    readonly width: number;
    readonly height: number;
    readonly format: number;
    readonly data: Uint8Array;
}

/** What the chunks hold, before they are put together. */
interface Parts {
    positions: Uint8Array;
    colours: Uint8Array | undefined;
    readonly coords: Map<number, Uint8Array>;
    images: Image[];
    attributes: { image: number; wrap: number }[];
    materials: ModMaterial[];
    /** the joint each hangs on; undefined for a corner several joints share, stored where it stands */
    matrices: { joint: number | undefined }[];
    meshes: Mesh[];
    joints: Joint[];
    collision: CollisionTriangle[];
    trailer: Uint8Array;
}

const counted = <T>(f: FileReader, read: () => T): T[] => {
    const count = f.u32();
    f.pad();
    return Array.from({ length: count }, read);
};
const block = (f: FileReader, stride: number): Uint8Array => {
    const count = f.u32();
    f.pad();
    return f.bytes(count * stride);
};

function readImage(f: FileReader): Image {
    const [width, height] = [f.s16(), f.s16()];
    const kind = f.u32();
    f.skip(5 * 4);
    const format = FORMATS[kind];
    guardNotNull(format, () => `a texture of format ${kind}, which Mabel doesn't read`);
    return { width, height, format, data: f.bytes(f.u32()) };
}

function readMesh(f: FileReader): Mesh {
    const [joint, flags] = [f.s32(), f.u32()];
    const draws: Draw[] = [];
    /* a slot a group leaves alone keeps what the group before put there */
    let slots: number[] = [];
    for (let groups = f.u32(); groups > 0; groups--) {
        const named = Array.from({ length: f.u32() }, () => f.s16());
        slots = named.map((n, i) => (n === -1 ? (slots[i] ?? -1) : n));
        for (let lists = f.u32(); lists > 0; lists--) {
            const side = f.u32() & 3;
            f.skip(4);
            const length = f.u32();
            f.pad();
            draws.push({ flags, cull: side === 0 ? GX_CULL.BACK : side === 1 ? GX_CULL.FRONT : GX_CULL.NONE, slots, list: f.bytes(length) });
        }
    }
    return { joint, draws };
}

function readJoint(f: FileReader): Joint {
    const parent = f.s32();
    /* its flags, its box, a number the game drops */
    f.skip(4 + 6 * 4 + 4);
    const [scale, turn, move] = [f.vec3(), f.vec3(), f.vec3()];
    const own = jointMatrix(scale, turn.map(r => r * S16_A_RADIAN), move);
    return { parent, own, shown: Array.from({ length: f.u32() }, () => ({ material: f.s16(), mesh: f.s16() })) };
}

const cornerOf = (positions: FileReader, index: number): Vec3 => {
    positions.at = index * 12;
    const [x, y, z] = positions.vec3();
    return { x, y, z };
};

function readCollision(f: FileReader, positions: Uint8Array): CollisionTriangle[] {
    const [count, rooms] = [f.u32(), f.u32()];
    f.pad();
    f.skip(rooms * 4);
    f.pad();
    const corners = new FileReader(positions);
    return Array.from({ length: count }, () => {
        const code = f.u32();
        const [i, j, k] = [f.u32(), f.u32(), f.u32()];
        f.skip(4 * 2);
        const [, up] = f.vec3();
        f.skip(4);
        return { a: cornerOf(corners, i), b: cornerOf(corners, j), c: cornerOf(corners, k), surface: code >>> 29, slip: (code >>> 27) & 3, up };
    });
}

function readParts(data: Uint8Array): Parts {
    const parts: Parts = { positions: new Uint8Array(), colours: undefined, coords: new Map(), images: [], attributes: [], materials: [], matrices: [], meshes: [], joints: [], collision: [], trailer: new Uint8Array() };
    const f = new FileReader(data);
    for (;;) {
        const kind = f.u32();
        const length = f.u32();
        const next = f.at + length;
        guard(kind === CHUNK.END || next <= data.length, () => `model chunk ${kind.toString(16)} runs off its file`);
        switch (kind) {
            case CHUNK.END:
                f.at = next;
                f.pad();
                parts.trailer = data.subarray(f.at);
                return parts;
            case CHUNK.VERTEX:
                parts.positions = block(f, 12);
                break;
            case CHUNK.COLOUR:
                parts.colours = block(f, 4);
                break;
            case CHUNK.TEXTURE:
                parts.images = counted(f, () => readImage(f));
                break;
            case CHUNK.TEXTURE_ATTRIBUTE:
                parts.attributes = counted(f, () => {
                    const image = f.s16();
                    f.skip(2);
                    const wrap = f.s16();
                    f.skip(6);
                    return { image, wrap };
                });
                break;
            case CHUNK.MATERIAL: {
                const [materials, tevCount] = [f.u32(), f.u32()];
                f.pad();
                const tevs: TevSetup[] = Array.from({ length: tevCount }, () => readTev(f));
                parts.materials = Array.from({ length: materials }, () => readMaterial(f, tevs));
                break;
            }
            case CHUNK.VERTEX_MATRIX:
                parts.matrices = counted(f, () => {
                    const n = f.s16();
                    return { joint: n >= 0 ? n : undefined };
                });
                break;
            case CHUNK.MESH:
                parts.meshes = counted(f, () => readMesh(f));
                break;
            case CHUNK.JOINT:
                parts.joints = counted(f, () => readJoint(f));
                break;
            case CHUNK.COLLISION:
                parts.collision = readCollision(f, parts.positions);
                break;
            default:
                /* normals, names, the walkers' grid: a map has no use for them */
                if (kind >= CHUNK.TEXCOORD0 && kind <= CHUNK.TEXCOORD7) parts.coords.set(kind - CHUNK.TEXCOORD0, block(f, 8));
        }
        f.at = next;
        f.pad();
    }
}

/** Every part's place, each hung on its parent. */
function jointMatrices(joints: readonly Joint[]): number[][] {
    const placed: number[][] = [];
    joints.forEach(({ parent, own }) => {
        const over = placed[parent];
        placed.push(over ? multiply(over, [...own]) : [...own]);
    });
    return placed;
}

const at = (m: readonly number[], row: number, { x, y, z }: { x: number; y: number; z: number }): number =>
    (m[row] ?? 0) * x + (m[row + 1] ?? 0) * y + (m[row + 2] ?? 0) * z + (m[row + 3] ?? 0);

/** The coordinates a material's texture is laid by; undefined where it shows none. */
export function shownStage(mat: ModMaterial): { readonly map: number; readonly coord: number } | undefined {
    const stage = mat.tev?.stages.find(s => mat.maps[s.texMap] !== undefined && mat.coords.has(s.texCoord));
    return stage && { map: stage.texMap, coord: stage.texCoord };
}

function attributesOf({ flags }: Draw, nbt: boolean): { attr: number; type: number }[] {
    const list = [];
    if (flags & MESH_FLAG.MATRIX) list.push({ attr: GX_ATTR.PNMTXIDX, type: GX_ATTR_TYPE.DIRECT });
    if (flags & MESH_FLAG.TEX1_MATRIX) list.push({ attr: GX_ATTR.TEX0MTXIDX + 1, type: GX_ATTR_TYPE.DIRECT });
    list.push({ attr: GX_ATTR.POS, type: GX_ATTR_TYPE.INDEX16 }, { attr: nbt ? GX_ATTR.NBT : GX_ATTR.NRM, type: GX_ATTR_TYPE.INDEX16 });
    if (flags & MESH_FLAG.COLOUR) list.push({ attr: GX_ATTR.CLR0, type: GX_ATTR_TYPE.INDEX16 });
    for (let set = 0; set < COORD_SETS; set++) if (flags & (MESH_FLAG.FIRST_COORDS << set)) list.push({ attr: GX_ATTR.TEX0 + set, type: GX_ATTR_TYPE.INDEX16 });
    return list;
}

function drawn(parts: Parts): ModTriangle[] {
    const places = jointMatrices(parts.joints);
    const formats: VertexFormat[] = [
        { attr: GX_ATTR.POS, count: 1, type: GX_F32, frac: 0, data: parts.positions },
        ...(parts.colours ? [{ attr: GX_ATTR.CLR0, count: 1, type: GX_RGBA8, frac: 0, data: parts.colours }] : []),
        ...[...parts.coords].map(([set, data]) => ({ attr: GX_ATTR.TEX0 + set, count: 1, type: GX_F32, frac: 0, data })),
    ];
    const triangles: ModTriangle[] = [];
    parts.joints.forEach((joint, j) => {
        for (const { material, mesh } of joint.shown) {
            const [mat, shape] = [parts.materials[material], parts.meshes[mesh]];
            guard(mat !== undefined && shape !== undefined, () => `part ${j} draws mesh ${mesh} with material ${material}, and the model has no such pair`);
            if (mat.hidden) continue;
            const coord = shownStage(mat)?.coord;
            const set = coord === undefined ? undefined : mat.coords.get(coord)?.set;
            for (const d of shape.draws) {
                const attrs = attributesOf(d, mat.usesNbt || (d.flags & MESH_FLAG.NBT) !== 0);
                const sends = set !== undefined && attrs.some(a => a.attr === GX_ATTR.TEX0 + set) ? set : undefined;
                for (const t of drawnTriangles(d.list, attrs, formats, sends)) {
                    const placed = t.map((v): ModelVertex => {
                        const hung = parts.matrices[d.slots[v.matrix] ?? -1]?.joint;
                        const place = hung === undefined ? undefined : places[hung];
                        return place ? { ...v, x: at(place, 0, v), y: at(place, 4, v), z: at(place, 8, v) } : v;
                    });
                    const [a, b, c] = placed;
                    if (a && b && c) triangles.push({ v: [a, b, c], material, cull: d.cull, joint: j });
                }
            }
        }
    });
    return triangles;
}

const HEADER_BYTES = 0x20;

/** An image given the header the console's own texture files have, for the shared decoder. */
function decode({ width, height, format, data }: Image, wrap: number): TimgTexture {
    const bytes = imageBytes(format, width, height);
    const file = new Uint8Array(HEADER_BYTES + bytes);
    file.set([format, 0, width >> 8, width & 0xff, height >> 8, height & 0xff]);
    file[0x1f] = HEADER_BYTES;
    file.set(data.subarray(0, bytes), HEADER_BYTES);
    const mode = (clamp: number, mirror: number): number => (wrap & clamp ? GX_WRAP.CLAMP : wrap & mirror ? GX_WRAP.MIRROR : GX_WRAP.REPEAT);
    return { image: decodeBti(file), wrapS: mode(WRAP.CLAMP_S, WRAP.MIRROR_S), wrapT: mode(WRAP.CLAMP_T, WRAP.MIRROR_T) };
}

export function readMod(data: Uint8Array): ModModel {
    const parts = readParts(data);
    const decoded = new Map<number, TimgTexture>();
    return {
        triangles: drawn(parts),
        materials: parts.materials,
        collision: parts.collision,
        trailer: parts.trailer,
        texture(attribute) {
            const known = decoded.get(attribute);
            if (known) return known;
            const named = parts.attributes[attribute];
            const image = named && parts.images[named.image];
            guard(named !== undefined && image !== undefined, () => `the model has no texture ${attribute}`);
            const made = decode(image, named.wrap);
            decoded.set(attribute, made);
            return made;
        },
    };
}
