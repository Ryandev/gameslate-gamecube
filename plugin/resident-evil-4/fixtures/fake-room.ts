import { writer } from '../../gamecube/fixtures/fake-disc.js';
import type { Point3 } from '../tools/collision.js';

/*
 * Hand-made Resident Evil 4 files for tests, each written from its layout as the readers in tools/
 * describe it, holding only shapes and numbers the tests choose. No byte is the game's.
 */

type Tri = readonly [Point3, Point3, Point3];

/** An archive's body: its parts by tag, in this order. */
export function buildParts(parts: ReadonlyArray<readonly [string, Uint8Array]>): Uint8Array {
    const w = writer().u32(parts.length).pad(0x10);
    let at = 0x10 + parts.length * 8;
    for (const [, data] of parts) {
        w.u32(at);
        at += data.length;
    }
    for (const [tag] of parts) w.ascii(tag, 4);
    for (const [, data] of parts) w.raw(data);
    return w.done();
}

/** A room's archive with its body as it is, or packed. */
export const buildDas = (body: Uint8Array): Uint8Array => writer().pad(0x400).raw(body).done();

export interface FakeFloor {
    readonly kind?: 'floor' | 'slope' | 'wall';
    readonly points: Tri;
    readonly attributes?: number;
}

const KINDS = ['floor', 'slope', 'wall'] as const;

export function buildCollision(triangles: readonly FakeFloor[]): Uint8Array {
    const groups = KINDS.map(kind => triangles.filter(t => (t.kind ?? 'floor') === kind));
    const all = groups.flat();
    const w = writer().u8(0xff).u8(0).u16(all.length * 3).u16(0).u16(0).u16(0).u16(all.length);
    w.u16(groups[0]?.length ?? 0).u16(groups[1]?.length ?? 0).pad(0x14);
    for (const t of all) for (const p of t.points) for (const n of p) w.f32(n);
    all.forEach((t, i) => w.u16(i * 3).u16(i * 3 + 1).u16(i * 3 + 2).pad(w.length + 10).u32(t.attributes ?? 0));
    return w.done();
}

/** A list of collision files, as a room with moving pieces has: the first is the room. */
export function buildCollisionList(files: readonly Uint8Array[]): Uint8Array {
    const w = writer().u8(0x80).u8(files.length).u16(0);
    let at = 4 + files.length * 4;
    for (const f of files) {
        w.u32(at);
        at += f.length;
    }
    for (const f of files) w.raw(f);
    return w.done();
}

export interface FakeArea {
    readonly kind: number;
    readonly no?: number;
    /** four corners as [x, z], or one middle */
    readonly corners: ReadonlyArray<readonly [number, number]>;
    readonly floor?: number;
    /** what follows the area's own fields, from its first byte */
    readonly payload?: (w: ReturnType<typeof writer>) => void;
}

const AREA_BYTES = 0x9c;
const PAYLOAD_AT = 0x5c;

export function buildAreas(magic: 'AEV' | 'ITA', areas: readonly FakeArea[]): Uint8Array {
    const w = writer().ascii(magic, 4).u16(0).u16(areas.length).pad(0x10);
    for (const a of areas) {
        const start = w.length;
        const four = a.corners.length === 4;
        w.pad(start + 5).u8(four ? 1 : 2).pad(start + 8).f32(a.floor ?? 0).pad(start + 0x14);
        for (const [x, z] of a.corners) w.f32(x).f32(z);
        w.pad(start + 0x35).u8(a.kind).u8(a.no ?? 0).pad(start + PAYLOAD_AT);
        a.payload?.(w);
        w.pad(start + AREA_BYTES);
    }
    return w.done();
}

export const doorArea = (to: number, at: readonly [number, number], arrives: Point3, no = 0): FakeArea => ({
    kind: 1,
    no,
    corners: [at],
    payload: w => arrives.reduce((o, n) => o.f32(n), w).f32(0).u16(to).u8(2).u8(9),
});

export interface FakeItem {
    readonly item: number;
    readonly stands: Point3;
    readonly no?: number;
    readonly takenFlag?: number;
    readonly roomFlag?: number;
    readonly shotDown?: boolean;
}

export const itemArea = ({ item, stands, no = 0, takenFlag = 0, roomFlag = 0, shotDown = false }: FakeItem): FakeArea => ({
    kind: 3,
    no,
    corners: [[stands[0], stands[2]]],
    payload: w => {
        const start = w.length;
        for (const n of stands) w.f32(n);
        w.pad(start + 0x1c).u16(item).u16(takenFlag).u16(10).u16(roomFlag).pad(start + 0x28).u8(shotDown ? 0x10 : 0);
    },
});

export function buildFurniture(pieces: ReadonlyArray<{ readonly model: number; readonly no: number; readonly at: Point3 }>): Uint8Array {
    const w = writer().u16(pieces.length).pad(0x10);
    for (const p of pieces) {
        const start = w.length;
        w.u16(p.model).u16(p.no).pad(start + 0x10).f32(0).f32(1).f32(0);
        for (const n of p.at) w.f32(n);
        w.pad(start + 0x28);
    }
    return w.done();
}

export interface FakeCorner {
    readonly at: Point3;
    readonly uv?: readonly [number, number];
    readonly alpha?: number;
}

export interface FakePart {
    readonly texture: number;
    readonly alphaTexture?: number;
    /** a GX primitive (0x90, triangles) and its corners */
    readonly op?: number;
    readonly corners: readonly FakeCorner[];
}

/** A model whose vertices are whole numbers, with a corner's alpha where one is given. */
export function buildModel(parts: readonly FakePart[], shift = 0): Uint8Array {
    const corners = parts.flatMap(p => p.corners);
    const fades = corners.some(c => c.alpha !== undefined);
    const coloursAt = 0x40;
    const coordsAt = coloursAt + corners.length * 4;
    const verticesAt = coordsAt + corners.length * 4;
    const partsAt = verticesAt + corners.length * 8;
    const w = writer().pad(0xc).u32(coloursAt).u32(coordsAt).pad(0x1a).u16(parts.length).u32(partsAt);
    w.u32(fades ? 0xc0000000 : 0x80000000).pad(0x28).u8(shift).pad(0x30).u32(verticesAt).pad(0x38).u16(corners.length).pad(0x3c).u32(0x20010801);
    for (const c of corners) w.u8(255).u8(255).u8(255).u8(c.alpha ?? 0);
    for (const { uv: [u, v] = [0, 0] } of corners) w.u16(u * 256).u16(v * 256);
    for (const { at } of corners) w.u16(at[0]).u16(at[1]).u16(at[2]).u16(0);
    let first = 0;
    for (const p of parts) {
        const start = w.length;
        const list = 3 + p.corners.length * 8;
        const padded = Math.ceil(list / 0x20) * 0x20;
        w.pad(start + 0xb).u8(p.alphaTexture === undefined ? 0 : 4).u8(p.texture).u8(0).u8(p.alphaTexture ?? 0).pad(start + 0x18).u32(padded).pad(start + 0x20);
        w.u8(p.op ?? 0x90).u16(p.corners.length);
        p.corners.forEach((_, i) => w.u16(first + i).u16(0).u16(first + i).u16(first + i));
        w.pad(start + 0x20 + padded);
        first += p.corners.length;
    }
    return w.done();
}

/* GX's RGBA8: a tile of 4 × 4 is sixteen alpha and red pairs, then sixteen green and blue */
const RGBA8 = 6;
export type FakeColour = readonly [number, number, number, number];

/** A list of 4 × 4 textures, each of one colour. */
export function buildTextures(colours: readonly FakeColour[]): Uint8Array {
    const listAt = 0xc;
    const headersAt = listAt + colours.length * 8;
    const dataAt = headersAt + colours.length * 12;
    const w = writer().u32(0x0020af30).u32(colours.length).u32(listAt);
    colours.forEach((_, i) => w.u32(headersAt + i * 12).u32(0));
    colours.forEach((_, i) => w.u16(4).u16(4).u32(RGBA8).u32(dataAt + i * 64));
    for (const [r, g, b, a] of colours) {
        for (let i = 0; i < 16; i++) w.u8(a).u8(r);
        for (let i = 0; i < 16; i++) w.u8(g).u8(b);
    }
    return w.done();
}

export interface FakePiece {
    readonly at?: Point3;
    readonly turn?: Point3;
    readonly size?: Point3;
    readonly model?: number;
    readonly textures?: number;
    readonly id?: number;
    readonly shared?: boolean;
}

const table = (entries: readonly Uint8Array[]): Uint8Array => {
    const w = writer();
    let at = entries.length * 4;
    for (const e of entries) {
        w.u32(at);
        at += e.length;
    }
    for (const e of entries) w.raw(e);
    return w.done();
};

export function buildScene({ pieces, models, textures }: { pieces: readonly FakePiece[]; models: readonly Uint8Array[]; textures: readonly Uint8Array[] }): Uint8Array {
    const modelsAt = 0x10 + pieces.length * 0x48;
    const modelTable = table(models);
    const w = writer().u8(0).u8(0).u16(pieces.length).u32(modelsAt).u32(modelsAt + modelTable.length).pad(0x10);
    for (const p of pieces) {
        const start = w.length;
        for (const three of [p.at ?? [0, 0, 0], p.turn ?? [0, 0, 0], p.size ?? [1, 1, 1]] satisfies Point3[]) for (const n of three) w.f32(n);
        w.u8(p.model ?? 0).u8(p.textures ?? 0).u8(0).u8(p.id ?? 0).pad(start + 0x44).u32(p.shared ? 0x10 : 0);
    }
    return w.raw(modelTable).raw(table(textures)).done();
}

export interface FakeLook {
    readonly id: number;
    readonly sides?: number;
    readonly colour?: readonly [number, number, number];
    readonly blend?: number;
}

export function buildLooks(looks: readonly FakeLook[]): Uint8Array {
    const w = writer().u8(0).u8(looks.length).pad(0x10);
    for (const { id, sides = 0, colour: [r, g, b] = [0, 0, 0], blend = 0 } of looks) {
        const start = w.length;
        w.u8(id).u8(0).u8(0).u8(sides).pad(start + 0xc).u8(r).u8(g).u8(b).u8(blend).pad(start + 0x90);
    }
    return w.done();
}

/** A message file whose English list holds these, as the game's letters. */
export function buildMessages(texts: ReadonlyArray<readonly number[]>): Uint8Array {
    const list = 0x20;
    const w = writer().u32(2).u32(0).u32(list).pad(list).u32(0).u32(texts.length);
    let at = 8 + texts.length * 4;
    for (const t of texts) {
        w.u32(at);
        at += (t.length + 1) * 2;
    }
    for (const t of texts) t.concat(1).forEach(code => w.u16(code));
    return w.done();
}

export function buildPeople(people: ReadonlyArray<{ readonly kind: number; readonly room: number; readonly at: Point3; readonly type?: number; readonly carries?: number; readonly begins?: number; readonly manner?: number; readonly unused?: boolean }>): Uint8Array {
    const w = writer();
    for (const p of people) {
        const start = w.length;
        w.u8(p.unused ? 0 : 1).u8(p.kind).u8(p.type ?? 0).u8(p.begins ?? 0).u32(p.carries ?? 0).pad(start + 0xb).u8(p.manner ?? 0);
        for (const n of p.at) w.u16(n / 10);
        w.pad(start + 0x18).u16(p.room).pad(start + 0x20);
    }
    return w.done();
}
