/*! Derived from PrimeDecomp/echoes (CC0-1.0): a room's shapes as its CGameArea, CCubeModel, CCubeSurface and CCubeMaterial read them, the materials' flags, and the vertex list's packing */
import { guard, type Bytes } from '@mabelguide/sdk';
import type { RoomFile, RoomFormat } from './room-file.js';
import { call, put, read, scratch } from './wasm.js';

/*
 * A room's shapes as the game draws them: surfaces, each a list of strips and fans in one material.
 * The game lights a room by a picture of its light (a lightmap) times the surface's own texture, and
 * adds what glows; those three are what a material gives here. A sheen that moves with the eye is
 * left out: seen from above it would be a guess. A thing's own picture can have both its light and its sheen.
 */

/** A texture on a surface, and which of its vertices' coordinates place it. */
export interface Paint {
    readonly texture: number;
    readonly coordinates: number;
}

export interface Material {
    readonly look: 'solid' | 'holes' | 'see-through';
    readonly light: Paint | undefined;
    readonly surface: Paint | undefined;
    readonly glow: Paint | undefined;
    /** it only adds light to what is behind it */
    readonly adds?: boolean;
}

/** The coordinates of a sheen: no vertex has them, for they go by where the eye is (withSheen). */
export const SHEEN = -1;

/** Coordinates a triangle's corner keeps: x and y from above, its height, then light, surface and glow. */
export const CORNER_VALUES = 9;

export interface RoomModel {
    readonly materials: readonly (Material | undefined)[];
    /** CORNER_VALUES a corner, three corners a triangle */
    readonly corners: Float32Array;
    /** each triangle's material */
    readonly of: Uint16Array;
}

const FLAG = { konst: 0x8, seeThrough: 0x10, holes: 0x20, shadowOnly: 0x200, indirect: 0x400, packedLight: 0x2000, hidden: 0x8000 } as const;
/* a blend that adds to what is behind it: a beam of light or a flare, not a thing */
const BLEND_ADDS = 0x10001;

/* a stage's four colour inputs, 5 bits each: what it does, by what it mixes */
const inputs = (a: number, b: number, c: number, d: number) => a | (b << 5) | (c << 10) | (d << 15);
const STAGE_LIGHT = inputs(15, 4, 8, 10);
const STAGE_SURFACE = inputs(15, 2, 8, 15);
const STAGE_GLOW = inputs(15, 8, 12, 0);
const STAGE_ALONE = inputs(15, 12, 8, 15);
/* a thing the script places: its texture by what the room's lamps throw on it */
const STAGE_BY_LAMPS = inputs(15, 10, 8, 15);
const NO_MAP = 0xff;
/* a coordinate made of a vertex's own: the first of them is source 4; of which way it faces, source 1 */
const FIRST_SOURCE = 4;
const FACING_SOURCE = 1;
const STAGE_WORDS = 5;

const viewOf = ({ data }: Bytes): DataView => new DataView(data.buffer, data.byteOffset, data.byteLength);

interface RawMaterial extends Material {
    /** two bits a vertex attribute, from its position on */
    readonly vertex: number;
    readonly packedLight: boolean;
}

function readMaterial(v: DataView, start: number, { textures, groupBytes, glows }: { readonly textures: readonly number[]; readonly groupBytes: number; readonly glows: boolean }): RawMaterial | undefined {
    let at = start;
    const u32 = () => v.getUint32((at += 4) - 4);
    /* past a list of words, by its count: never `at += u32()`, which adds to where it stood before the read */
    const passList = () => {
        const count = u32();
        at += 4 * count;
    };
    const flags = u32();
    const maps = Array.from({ length: u32() }, () => textures[u32()] ?? 0);
    const vertex = u32();
    at += groupBytes;
    if (flags & FLAG.konst) passList();
    const blend = u32();
    if (flags & (FLAG.shadowOnly | FLAG.hidden) || (blend === BLEND_ADDS && !glows)) return undefined;
    if (flags & FLAG.indirect) at += 4;
    passList();
    const stages = u32();
    const orders = at + stages * STAGE_WORDS * 4;
    const sources = orders + stages * 4 + 4;
    const paintOf = (stage: number): Paint | undefined => {
        const order = v.getUint32(orders + stage * 4);
        const [coordinate, map] = [order & 0xff, (order >> 8) & 0xff];
        if (map === NO_MAP) return undefined;
        const source = (v.getUint32(sources + coordinate * 4) >> 4) & 0x1f;
        if (glows && source === FACING_SOURCE) return { texture: maps[map] ?? 0, coordinates: SHEEN };
        return source < FIRST_SOURCE ? undefined : { texture: maps[map] ?? 0, coordinates: source - FIRST_SOURCE };
    };
    const paints: { light?: Paint | undefined; surface?: Paint | undefined; glow?: Paint | undefined } = {};
    for (let i = 0; i < stages; i++) {
        const mix = v.getUint32(at + i * STAGE_WORDS * 4);
        if (mix === STAGE_LIGHT) paints.light = paintOf(i);
        else if (mix === STAGE_SURFACE || mix === STAGE_ALONE || mix === STAGE_BY_LAMPS) paints.surface = paintOf(i);
        else if (mix === STAGE_GLOW) paints.glow = paintOf(i);
    }
    const adds = blend === BLEND_ADDS;
    /* a pane shows what is behind it; with nothing there it is the thing itself */
    const pane = glows ? 'holes' : 'see-through';
    const look = adds ? 'solid' : flags & FLAG.holes ? 'holes' : flags & FLAG.seeThrough ? pane : 'solid';
    return { look, adds, light: paints.light, surface: paints.surface, glow: paints.glow, vertex, packedLight: (flags & FLAG.packedLight) !== 0 };
}

function readMaterials(v: DataView, { groupBytes }: RoomFormat, glows = false): { textures: number[]; materials: (RawMaterial | undefined)[] } {
    const words = (from: number) => Array.from({ length: v.getUint32(from) }, (_, i) => v.getUint32(from + 4 + i * 4));
    const textures = words(0);
    const endsAt = 4 + textures.length * 4;
    const ends = words(endsAt);
    const start = endsAt + 4 + ends.length * 4;
    return { textures, materials: ends.map((_, i) => readMaterial(v, start + (ends[i - 1] ?? 0), { textures, groupBytes, glows })) };
}

/* the sections of a model before its surfaces, by their place in it */
const POSITIONS = 1;
const COORDINATES = 4;
const PACKED = 5;
const SURFACES = 6;
/* a surface's own: where its material, its list's size and what its header has more are, and where a plain one's list starts */
const SURFACE = { material: 12, size: 16, more: 28, list: 0x48 + 7 } as const;
const MOST_ATTRIBUTES = 12;
/* the attributes: position, normal, two colours, then the coordinates */
const FIRST_COORDINATES = 4;
const FIRST_MATRIX = 24;

const bytesOf = (v: DataView): Uint8Array => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);

const floatsOf = (v: DataView): Float32Array => {
    const out = new Float32Array(v.byteLength >> 2);
    for (let i = 0; i < out.length; i++) out[i] = v.getFloat32(i * 4);
    return out;
};

/** How the module finds a list's numbers kept (turn). */
const NUMBERS = { whole: 0, bigFloats: 1, halves: 2 } as const;

/** What a model is made of, gathered for the module to read in one go: bytes, and the tables that say what they are. */
class Work {
    private readonly parts: { readonly at: number; readonly bytes: Uint8Array }[] = [];
    private length = 0;
    readonly numbers: number[] = [];
    readonly surfaces: number[] = [];
    /** triangles at most: a corner makes one */
    most = 0;

    add(bytes: Uint8Array): number {
        const at = this.length;
        this.parts.push({ at, bytes });
        this.length = Math.ceil((at + bytes.length) / 4) * 4;
        return at;
    }

    /** A list of numbers; its place among them. */
    list(bytes: Uint8Array, kept: keyof typeof NUMBERS): number {
        this.numbers.push(this.add(bytes), Math.floor(bytes.length / (kept === 'halves' ? 2 : 4)), NUMBERS[kept]);
        return this.numbers.length / 3 - 1;
    }

    data(): Uint8Array {
        const all = new Uint8Array(this.length);
        for (const { at, bytes } of this.parts) all.set(bytes, at);
        return all;
    }
}

/** A model's own sections, each by its place among them. */
interface Sections {
    readonly part: (no: number) => DataView;
    /** whether it has the coordinates packed in two bytes, which come before the surfaces */
    readonly hasPacked: boolean;
}

/** Adds a model's surfaces that have a material to `work`; the sections it takes. */
function addShapes({ part, hasPacked }: Sections, materials: readonly (RawMaterial | undefined)[], work: Work, place?: (points: Float32Array) => void): number {
    const placed = place && floatsOf(part(POSITIONS));
    if (placed) place(placed);
    const positions = placed ? work.list(new Uint8Array(placed.buffer), 'whole') : work.list(bytesOf(part(POSITIONS)), 'bigFloats');
    const coordinates = work.list(bytesOf(part(COORDINATES)), 'bigFloats');
    const packed = hasPacked ? work.list(bytesOf(part(PACKED)), 'halves') : NO_LIST;
    const first = hasPacked ? SURFACES : SURFACES - 1;
    const surfaces = part(first).getUint32(0);
    for (let i = 0; i < surfaces; i++) {
        const v = part(first + 1 + i);
        const no = v.getUint32(SURFACE.material);
        const material = materials[no];
        if (material) addSurface(v, { material, no, positions, coordinates, packed }, work);
    }
    return first + 1 + surfaces;
}

/** The triangles of `work`'s surfaces that face the sky. */
function gather(materials: readonly (RawMaterial | undefined)[], work: Work): RoomModel {
    return scratch(() => {
        const [numbers, surfaces] = [Int32Array.from(work.numbers), Int32Array.from(work.surfaces)];
        const answer = call('gather', put(work.data()), put(numbers), numbers.length / 3, put(surfaces), surfaces.length / SURFACE_NUMBERS, work.most);
        const [count = 0, corners = 0, of = 0] = new Int32Array(read(answer, 12).slice().buffer);
        guard(count >= 0, () => `a room’s surface ${-1 - count} draws with a list we can’t read`);
        /* its own copies, so each starts on a whole number */
        return { materials, corners: new Float32Array(read(corners >>> 0, count * 3 * CORNER_VALUES * 4).slice().buffer), of: new Uint16Array(read(of >>> 0, count * 2).slice().buffer) };
    });
}

/** A room's triangles that face the sky, in the world's own place, and their materials. */
export function readRoomModel(room: RoomFile): RoomModel {
    const { materials } = readMaterials(viewOf(room.section(0)), room.format);
    const work = new Work();
    /* the first section is the materials, and each model starts with its header */
    let from = 1;
    for (let i = 0; i < room.models; i++) from += addShapes({ part: no => viewOf(room.section(from + no)), hasPacked: true }, materials, work) + room.format.afterModel;
    return gather(materials, work);
}

const OBJECT_MAGIC = 0xdeadbabe;
const OBJECT = { flags: 8, sections: 36, looks: 40, sizes: 44, packed: 4 } as const;
const ALIGN = 32;

/** The same of an object a script places (CMDL); with `glows`, what is made of light too, its sheens and its panes. */
export function readObjectModel(file: Bytes, format: RoomFormat, place: (points: Float32Array) => void, glows = false): RoomModel {
    guard(file.readUInt32BE(0) === OBJECT_MAGIC, 'not an object’s model (CMDL)');
    const looks = file.readUInt32BE(OBJECT.looks);
    let at = Math.ceil((OBJECT.sizes + file.readUInt32BE(OBJECT.sections) * 4) / ALIGN) * ALIGN;
    const sections = Array.from({ length: file.readUInt32BE(OBJECT.sections) }, (_, i) => {
        at += file.readUInt32BE(OBJECT.sizes + i * 4);
        return viewOf(file.subarray(at - file.readUInt32BE(OBJECT.sizes + i * 4), at));
    });
    const section = (no: number): DataView => {
        const v = sections[no];
        guard(v !== undefined, () => `an object’s model has no part ${no}`);
        return v;
    };
    const { materials } = readMaterials(section(0), format, glows);
    /* its other looks' materials come after the first's; its lists follow them */
    const sectionsOf = { part: (no: number) => section(looks - 1 + no), hasPacked: (file.readUInt32BE(OBJECT.flags) & OBJECT.packed) !== 0 };
    const work = new Work();
    addShapes(sectionsOf, materials, work, place);
    return gather(materials, work);
}

const NO_LIST = -1;
/* a surface's row in the module's table: six numbers, and three for each of three paints */
const SURFACE_NUMBERS = 15;

/** A surface's material and its lists of numbers, by their places in the work. */
interface Drawn {
    readonly material: RawMaterial;
    readonly no: number;
    readonly positions: number;
    readonly coordinates: number;
    readonly packed: number;
}

function addSurface(v: DataView, { material, no, positions, coordinates, packed }: Drawn, work: Work): void {
    const bytes: number[] = [];
    for (let i = 0; i < MOST_ATTRIBUTES; i++) bytes.push([0, 1, 1, 2][(material.vertex >> (i * 2)) & 3] ?? 0);
    const places: number[] = [];
    /* a matrix a corner, a byte each, comes before the rest: it turns a sheen, not the shape */
    let size = 0;
    for (let bit = FIRST_MATRIX; bit < 32; bit++) size += (material.vertex >>> bit) & 1;
    const position = size;
    for (const b of bytes) {
        places.push(size);
        size += b;
    }
    guard(bytes[0] === 2, 'a room’s surface whose places aren’t named by two bytes');
    const start = (SURFACE.list + v.getUint32(SURFACE.more)) & ~31;
    const length = Math.min(v.getUint32(SURFACE.size) & 0x7fffffff, v.byteLength - start);
    work.surfaces.push(work.add(bytesOf(v).subarray(start, start + length)), length, size, position, positions, no);
    for (const paint of [material.light, material.surface, material.glow]) {
        const a = FIRST_COORDINATES + (paint?.coordinates ?? 0);
        const list = material.packedLight && paint?.coordinates === 0 ? packed : coordinates;
        /* the middle one is the module's own, for how many there are */
        work.surfaces.push(paint && paint.coordinates !== SHEEN && bytes[a] === 2 ? list : NO_LIST, 0, places[a] ?? 0);
    }
    work.most += Math.ceil(length / size);
}
