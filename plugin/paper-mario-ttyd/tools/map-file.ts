/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the map file's structs (include/driver/mapdrv.h) and how the game walks them (src/driver/mapdrv.c, src/driver/hitdrv.c) */
import { Bytes, guard } from '@mabelguide/sdk';

/*
 * A map's `d` file: one archive holding a tree of joints (each with a place, a turn, a size and
 * its parts, a part being a material and a mesh), the shared lists of corners, and the names of
 * the map's textures. Two of the tree's branches matter: the one the game draws, and the one it
 * walks on. Every pointer counts from the end of the header.
 */

const HEADER = 0x20;
const PUBLIC_BYTES = 8;
/* the game sizes both trees up by this as it loads them; every script's numbers are after it */
const WORLD_SCALE = 10;
const PACKED_VERSION = 'ver1.02';
const JOINT_PARTS_AT = 0x60;
const NORMAL_BIT = 1;
const FIRST_COLOUR_BIT = 2;
const FIRST_UV_BIT = 4;
const UV_SETS = 8;
/* GX: a triangle strip drawn with the first vertex format */
const STRIP = 0x98;
const NO_INDEX = 0xffff;
const JOINTS_MAX = 8192;

/** A 3 x 4 matrix, row by row. */
export type Matrix = readonly number[];

export interface Sampler {
    /** the texture's name, a key into `MapFile.textures` */
    readonly name: string;
    /** as the file has it: 0 clamp, 1 repeat, 2 mirror */
    readonly wrapS: number;
    readonly wrapT: number;
    readonly blend: number;
    /** moves (u, v) onto the texture: u' = a u + b v + c, v' = d u + e v + f */
    readonly place: readonly [number, number, number, number, number, number];
}

export interface Material {
    readonly name: string;
    readonly colour: readonly [number, number, number, number];
    /** the corners' own colours are drawn, not the material's one */
    readonly cornerColours: boolean;
    readonly blend: number;
    readonly samplers: readonly Sampler[];
    /** how clear the whole material is: 255 solid */
    readonly alpha: number;
    /** how its textures are laid over one another: the game's own number */
    readonly combine: number;
}

/** A part's triangles, three corners each: places in the world, colours, and a (u, v) for each texture. */
export interface Part {
    readonly material: Material;
    readonly count: number;
    readonly places: Float32Array;
    readonly colours: Uint8Array;
    readonly uvs: readonly Float32Array[];
}

export interface Joint {
    readonly name: string;
    readonly parent: Joint | undefined;
    readonly matrix: Matrix;
    /** how the joint asks to be drawn: 0 by its materials, 1 solid, 2 cut out, 3 see-through */
    readonly blend: number;
    /** 0 the front is cut away, 1 the back, 2 all of it, 3 nothing */
    readonly cull: number;
    readonly mode: number;
    readonly hit: number;
    readonly parts: () => Part[];
}

export interface MapFile {
    readonly drawn: readonly Joint[];
    readonly walked: readonly Joint[];
    /** the textures' names, in the order of the map's texture file */
    readonly textures: readonly string[];
}

/** One matrix after another: what `b` does, then what `a` does. */
export function concat(a: Matrix, b: Matrix): number[] {
    const out: number[] = [];
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
            const at = (k: number): number => (a[r * 4 + k] ?? 0) * (b[k * 4 + c] ?? 0);
            out.push(at(0) + at(1) + at(2) + (c === 3 ? (a[r * 4 + 3] ?? 0) : 0));
        }
    }
    return out;
}

/** Its size, then its turn about x, y and z, then its place: the game's own order. */
function jointMatrix(size: readonly number[], turn: readonly number[], place: readonly number[]): number[] {
    const [cx = 1, cy = 1, cz = 1] = turn.map(d => Math.cos((d * Math.PI) / 180));
    const [sx = 0, sy = 0, sz = 0] = turn.map(d => Math.sin((d * Math.PI) / 180));
    const [w = 1, h = 1, d = 1] = size;
    const [x = 0, y = 0, z = 0] = place;
    return [
        cz * cy * w, (cz * sy * sx - sz * cx) * h, (cz * sy * cx + sz * sx) * d, x,
        sz * cy * w, (sz * sy * sx + cz * cx) * h, (sz * sy * cx - cz * sx) * d, y,
        -sy * w, cy * sx * h, cy * cx * d, z,
    ];
}

/** The game's texture matrix (mapSetTextureMatrix): it slides, then sizes, then turns about a middle. */
function samplerPlace(move: readonly number[]): Sampler['place'] {
    const [tx = 0, ty = 0, sx = 1, sy = 1, rot = 0, cx = 0, cy = 0] = move;
    /* sizes of nothing leave the texture as it is */
    const [w, h] = sx === 0 && sy === 0 ? [1, 1] : [sx, sy];
    const [c, s] = [Math.cos((-rot * Math.PI) / 180), Math.sin((-rot * Math.PI) / 180)];
    const [mx, my] = [0.5 * cx * sx, (1 - 0.5 * cy) * sy];
    const [px, py] = [w * tx - (rot === 0 ? 0 : mx), h * -ty - (rot === 0 ? 0 : my)];
    const back = rot === 0 ? [0, 0] : [mx, my];
    return [c * w, -s * h, c * px - s * py + (back[0] ?? 0), s * w, c * h, s * px + c * py + (back[1] ?? 0)];
}

class Reader {
    readonly b: Bytes;
    private readonly v: DataView;
    private readonly publics = new Map<string, number>();
    readonly packed: boolean;
    private readonly materials = new Map<number, Material>();

    constructor(data: Uint8Array) {
        guard(data.length > HEADER, 'a map file shorter than its header');
        this.b = new Bytes(data);
        this.v = new DataView(data.buffer, data.byteOffset, data.byteLength);
        guard(this.b.readUInt32BE(0) === data.length, () => `a map file of ${data.length} bytes says it has ${this.b.readUInt32BE(0)}`);
        const table = HEADER + this.b.readUInt32BE(4) + this.b.readUInt32BE(8) * 4;
        const count = this.b.readUInt32BE(12);
        const symbols = table + (count + this.b.readUInt32BE(16)) * PUBLIC_BYTES;
        for (let i = 0; i < count; i++) {
            const at = table + i * PUBLIC_BYTES;
            this.publics.set(this.text(symbols + this.b.readUInt32BE(at + 4)), HEADER + this.b.readUInt32BE(at));
        }
        this.packed = this.name(this.public('information')) === PACKED_VERSION;
    }

    public(name: string): number {
        const at = this.publics.get(name);
        guard(at !== undefined, () => `the map file has no ${name}`);
        return at;
    }

    private text(at: number): string {
        const end = this.b.indexOf(0, at);
        guard(end >= at, 'a name that never ends');
        return this.b.toString('latin1', at, end);
    }

    /** Where the pointer at `at` leads, 0 for none. */
    pointer(at: number): number {
        const to = this.v.getUint32(at);
        return to === 0 ? 0 : HEADER + to;
    }

    name(at: number): string {
        const to = this.pointer(at);
        return to === 0 ? '' : this.text(to);
    }

    floats(at: number, count: number): number[] {
        return Array.from({ length: count }, (_, i) => this.v.getFloat32(at + i * 4));
    }

    material(at: number): Material {
        const known = this.materials.get(at);
        if (known) return known;
        const samplers = Array.from({ length: Math.min(UV_SETS, this.v.getUint8(at + 0xb)) }, (_, i): Sampler => {
            const s = this.pointer(at + 0xc + i * 4);
            guard(s !== 0, 'a material counts a texture it does not have');
            return {
                name: this.name(this.pointer(s)),
                wrapS: this.v.getUint8(s + 8),
                wrapT: this.v.getUint8(s + 9),
                blend: this.v.getUint8(s + 0xa),
                place: samplerPlace(this.floats(at + 0x2c + i * 0x1c, 7)),
            };
        });
        const combine = this.pointer(at + 0x110);
        const c = (i: number): number => this.v.getUint8(at + 4 + i);
        const material: Material = {
            name: this.name(at),
            colour: [c(0), c(1), c(2), c(3)],
            cornerColours: this.v.getUint8(at + 8) === 1,
            blend: this.v.getUint8(at + 0xa),
            samplers,
            alpha: this.v.getUint8(at + 0x10c),
            combine: combine === 0 ? 0 : this.v.getUint8(combine),
        };
        this.materials.set(at, material);
        return material;
    }

    /** A strip's corners as numbers into the lists: place, colour and each texture's (u, v). */
    private strips(mesh: number, uvSets: number): number[][] {
        const { v } = this;
        const count = v.getUint32(mesh + 4);
        const mask = v.getUint32(mesh + 8);
        const out: number[][] = [];
        const colours = [0, 1].filter(i => mask & (1 << (FIRST_COLOUR_BIT + i))).length;
        const fields = 1 + (mask & (1 << NORMAL_BIT) ? 1 : 0) + Math.min(1, colours) + uvSets;
        for (let i = 0; i < count; i++) {
            const at = this.pointer(mesh + 0x10 + i * (this.packed ? 8 : 4));
            const corners: number[] = [];
            if (this.packed) {
                guard((v.getUint8(at) & 0xf8) === STRIP, () => `a mesh draws with 0x${v.getUint8(at).toString(16)}, not strips`);
                for (let n = v.getUint16(at + 1), p = at + 3; n > 0; n--, p += fields * 2) {
                    corners.push(v.getUint16(p), v.getUint16(p + 4));
                    for (let k = 0; k < uvSets; k++) corners.push(v.getUint16(p + 6 + k * 2));
                }
            } else {
                for (let n = v.getUint32(at), p = at + 4; n > 0; n--, p += 0x18) {
                    corners.push(v.getUint16(p), v.getUint16(p + 4));
                    for (let k = 0; k < uvSets; k++) corners.push(v.getUint16(p + 8 + k * 2));
                }
            }
            out.push(corners);
        }
        return out;
    }

    part(material: Material, mesh: number, matrix: Matrix): Part {
        const { v, packed } = this;
        const vcd = this.pointer(mesh + 0xc);
        const mask = v.getUint32(mesh + 8);
        const listed = packed ? Array.from({ length: UV_SETS }, (_, i) => i).filter(i => mask & (1 << (FIRST_UV_BIT + i))).length : v.getUint32(vcd + 0x14);
        const strips = this.strips(mesh, listed);
        const per = 2 + listed;
        const count = strips.reduce((n, s) => n + Math.max(0, s.length / per - 2), 0);
        const places = new Float32Array(count * 9);
        const colours = new Uint8Array(count * 12);
        const uvs = material.samplers.map(() => new Float32Array(count * 6));
        const shared = this.pointer(this.public('vcd_table')) === 0 ? vcd : this.public('vcd_table');
        const placeAt = this.pointer(vcd) + 4;
        const colourAt = this.pointer(vcd + 0xc) + 4;
        const uvAt = material.samplers.map((_, k) => this.pointer(vcd + 0x18 + k * 4) + 4);
        const placeUnit = packed ? 1 / (1 << v.getUint32(shared + 0x44)) : 1;
        const uvUnits = material.samplers.map((_, k) => (packed ? 1 / (1 << v.getUint32(shared + 0x48 + k * 4)) : 1));
        let n = 0;
        const corner = (s: readonly number[], i: number): void => {
            const p = placeAt + (s[i * per] ?? 0) * (packed ? 6 : 12);
            const x = packed ? v.getInt16(p) * placeUnit : v.getFloat32(p);
            const y = packed ? v.getInt16(p + 2) * placeUnit : v.getFloat32(p + 4);
            const z = packed ? v.getInt16(p + 4) * placeUnit : v.getFloat32(p + 8);
            for (let r = 0; r < 3; r++) places[n * 3 + r] = (matrix[r * 4] ?? 0) * x + (matrix[r * 4 + 1] ?? 0) * y + (matrix[r * 4 + 2] ?? 0) * z + (matrix[r * 4 + 3] ?? 0);
            const c = s[i * per + 1] ?? 0;
            for (let k = 0; k < 4; k++) colours[n * 4 + k] = material.cornerColours && colourAt > 4 ? v.getUint8(colourAt + c * 4 + k) : (material.colour[k] ?? 255);
            uvs.forEach((uv, k) => {
                const index = s[i * per + 2 + k] ?? NO_INDEX;
                if (index === NO_INDEX) return;
                const at = (uvAt[k] ?? 0) + index * (packed ? 4 : 8);
                const unit = uvUnits[k] ?? 1;
                uv[n * 2] = packed ? v.getInt16(at) * unit : v.getFloat32(at);
                uv[n * 2 + 1] = packed ? v.getInt16(at + 2) * unit : v.getFloat32(at + 4);
            });
            n++;
        };
        for (const s of strips) {
            for (let i = 0; i + 2 < s.length / per; i++) {
                corner(s, i);
                corner(s, i % 2 === 0 ? i + 1 : i + 2);
                corner(s, i % 2 === 0 ? i + 2 : i + 1);
            }
        }
        return { material, count, places, colours, uvs };
    }

    findJoint(from: number, name: string): number {
        for (let at = from; at !== 0; at = this.pointer(at + 0x10)) {
            if (this.name(at) === name) return at;
            const child = this.pointer(at + 0xc);
            const under = child === 0 ? 0 : this.findJoint(child, name);
            if (under !== 0) return under;
        }
        return 0;
    }

    joint(at: number, parent: Joint | undefined, above: Matrix): Joint {
        const drawMode = this.pointer(at + 0x58);
        const matrix = concat(above, jointMatrix(this.floats(at + 0x18, 3), this.floats(at + 0x24, 3), this.floats(at + 0x30, 3)));
        const byte = (i: number): number => (drawMode === 0 ? 0 : this.v.getUint8(drawMode + i));
        const partCount = this.v.getUint32(at + 0x5c);
        const read = (): Part[] =>
            Array.from({ length: partCount }, (_, i) => at + JOINT_PARTS_AT + i * 8)
                .filter(p => this.pointer(p) !== 0 && this.pointer(p + 4) !== 0)
                .map(p => this.part(this.material(this.pointer(p)), this.pointer(p + 4), matrix));
        let made: Part[] | undefined;
        const parts = (): Part[] => (made ??= read());
        return { name: this.name(at), parent, matrix, blend: byte(0), cull: byte(1), mode: byte(2), hit: drawMode === 0 ? 0 : this.v.getInt32(drawMode + 8), parts };
    }

    /** A joint and all under it, each after the one it hangs from. */
    tree(root: number): Joint[] {
        const out: Joint[] = [];
        const walk = (first: number, parent: Joint | undefined, above: Matrix, alone: boolean): void => {
            for (let at = first; at !== 0; at = alone ? 0 : this.pointer(at + 0x10)) {
                guard(out.length < JOINTS_MAX, 'a map file whose joints never end');
                const joint = this.joint(at, parent, above);
                out.push(joint);
                walk(this.pointer(at + 0xc), joint, joint.matrix, false);
            }
        };
        const scale = [WORLD_SCALE, 0, 0, 0, 0, WORLD_SCALE, 0, 0, 0, 0, WORLD_SCALE, 0];
        walk(root, undefined, scale, true);
        return out;
    }
}

export function readMapFile(data: Uint8Array): MapFile {
    const r = new Reader(data);
    const info = r.public('information');
    const root = r.pointer(info + 4);
    const branch = (at: number): Joint[] => {
        const joint = r.findJoint(root, r.name(at));
        guard(joint !== 0, () => `the map file has no joint ${r.name(at)}`);
        return r.tree(joint);
    };
    const table = r.public('texture_table');
    return {
        drawn: branch(info + 8),
        walked: branch(info + 0xc),
        textures: Array.from({ length: r.b.readUInt32BE(table) }, (_, i) => r.name(table + 4 + i * 4)),
    };
}
