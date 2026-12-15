/*! Derived from zeldaret/tww (CC0-1.0): GX's primitive, attribute, component and colour numbers (GXPrimitive, GXAttr, GXAttrType, GXCompType, GXCompCnt in dolphin/gx/GXEnum.h) */
import { Bytes } from '@gameslate/sdk';

/*
 * GX display lists, the GPU's command stream: a draw command names a primitive and a vertex
 * count, then each vertex's attributes in the order the shape's descriptor lists them, each an
 * index into its vertex array (8 or 16 bits) or a direct byte (a matrix slot). The other commands
 * (register loads, cache flushes) carry fixed-size arguments a map has no use for.
 */

/** A vertex array as VTX1 describes it. */
export interface VertexFormat {
    readonly attr: number;
    /** GXCompCnt: XY or XYZ, S or ST, RGB or RGBA */
    readonly count: number;
    /** GXCompType for positions and coordinates, the colour format for colours */
    readonly type: number;
    /** fixed-point fraction bits */
    readonly frac: number;
    readonly data: Uint8Array;
}

export interface DlVertex {
    x: number;
    y: number;
    z: number;
    u: number;
    v: number;
    r: number;
    g: number;
    b: number;
    a: number;
    /** the matrix slot (PNMTXIDX / 3) */
    matrix: number;
}

export const GX_ATTR = { PNMTXIDX: 0, TEX0MTXIDX: 1, TEX7MTXIDX: 8, POS: 9, NRM: 10, CLR0: 11, CLR1: 12, TEX0: 13, TEX7: 20, NBT: 0x19 } as const;
export const GX_ATTR_TYPE = { NONE: 0, DIRECT: 1, INDEX8: 2, INDEX16: 3 } as const;
const COMP = { U8: 0, S8: 1, U16: 2, S16: 3, F32: 4 } as const;
const COLOUR = { RGB565: 0, RGB8: 1, RGBX8: 2, RGBA4: 3, RGBA6: 4, RGBA8: 5 } as const;
const PRIMITIVE = { QUADS: 0x80, QUADS2: 0x88, TRIANGLES: 0x90, STRIP: 0x98, FAN: 0xa0, LINES: 0xa8, LINESTRIP: 0xb0, POINTS: 0xb8 } as const;

/* bytes a command's arguments take, for the commands that aren't draws */
const NOP = 0x00;
const LOAD_CP = 0x08;
const LOAD_XF = 0x10;
const LOAD_INDX_FIRST = 0x20;
const LOAD_INDX_LAST = 0x38;
const CALL_DL = 0x40;
const INVALIDATE_VTX = 0x48;
const LOAD_BP = 0x61;
const DRAW_FIRST = 0x80;

const componentBytes = (type: number): number => {
    switch (type) {
        case COMP.U8:
        case COMP.S8:
            return 1;
        case COMP.U16:
        case COMP.S16:
            return 2;
        case COMP.F32:
            return 4;
    }
    throw new Error(`GX component type ${type} isn't one GameSlate reads`);
};

const colourBytes = (type: number): number => {
    switch (type) {
        case COLOUR.RGB565:
        case COLOUR.RGBA4:
            return 2;
        case COLOUR.RGB8:
        case COLOUR.RGBA6:
            return 3;
        case COLOUR.RGBX8:
        case COLOUR.RGBA8:
            return 4;
    }
    throw new Error(`GX colour format ${type} isn't one GameSlate reads`);
};

const isColour = (attr: number): boolean => attr === GX_ATTR.CLR0 || attr === GX_ATTR.CLR1;
const isTexCoord = (attr: number): boolean => attr >= GX_ATTR.TEX0 && attr <= GX_ATTR.TEX7;

/** How many numbers a position or coordinate element has, and its bytes. */
function elementShape(f: VertexFormat): { comps: number; bytes: number } {
    if (isColour(f.attr)) return { comps: 4, bytes: colourBytes(f.type) };
    const comps = f.attr === GX_ATTR.POS ? 2 + f.count : isTexCoord(f.attr) ? 1 + f.count : 3;
    return { comps, bytes: comps * componentBytes(f.type) };
}

function readComponent(b: Bytes, at: number, type: number, scale: number): number {
    switch (type) {
        case COMP.U8:
            return b.readUInt8(at) * scale;
        case COMP.S8:
            return b.readInt8(at) * scale;
        case COMP.U16:
            return b.readUInt16BE(at) * scale;
        case COMP.S16:
            return b.readInt16BE(at) * scale;
        case COMP.F32:
            return b.readFloatBE(at);
    }
    throw new Error(`GX component type ${type} isn't one GameSlate reads`);
}

function readColour(b: Bytes, at: number, type: number): [number, number, number, number] {
    switch (type) {
        case COLOUR.RGB565: {
            const c = b.readUInt16BE(at);
            const e5 = (v: number) => (v << 3) | (v >> 2);
            return [e5(c >> 11), ((c >> 5) & 0x3f) * 4 + (((c >> 5) & 0x3f) >> 4), e5(c & 0x1f), 255];
        }
        case COLOUR.RGB8:
        case COLOUR.RGBX8:
            return [b.readUInt8(at), b.readUInt8(at + 1), b.readUInt8(at + 2), 255];
        case COLOUR.RGBA4: {
            const c = b.readUInt16BE(at);
            return [(c >> 12) * 17, ((c >> 8) & 0xf) * 17, ((c >> 4) & 0xf) * 17, (c & 0xf) * 17];
        }
        case COLOUR.RGBA6: {
            const c = (b.readUInt8(at) << 16) | (b.readUInt8(at + 1) << 8) | b.readUInt8(at + 2);
            const e6 = (v: number) => (v << 2) | (v >> 4);
            return [e6(c >> 18), e6((c >> 12) & 0x3f), e6((c >> 6) & 0x3f), e6(c & 0x3f)];
        }
        case COLOUR.RGBA8:
            return [b.readUInt8(at), b.readUInt8(at + 1), b.readUInt8(at + 2), b.readUInt8(at + 3)];
    }
    throw new Error(`GX colour format ${type} isn't one GameSlate reads`);
}

interface ArrayReader {
    count: number;
    read(index: number, out: DlVertex): void;
}

function arrayReader(f: VertexFormat, texCoordSet: number | undefined): ArrayReader | undefined {
    const b = new Bytes(f.data);
    const { comps, bytes } = elementShape(f);
    const count = Math.floor(f.data.length / bytes);
    const scale = 1 / 2 ** f.frac;
    const comp = isColour(f.attr) ? 0 : componentBytes(f.type);
    const at = (index: number): number => {
        if (index >= count) throw new Error(`a vertex names element ${index} of attribute ${f.attr}'s ${count}`);
        return index * bytes;
    };
    if (f.attr === GX_ATTR.POS) {
        return {
            count,
            read(i, out) {
                const p = at(i);
                out.x = readComponent(b, p, f.type, scale);
                out.y = readComponent(b, p + comp, f.type, scale);
                out.z = comps > 2 ? readComponent(b, p + 2 * comp, f.type, scale) : 0;
            },
        };
    }
    if (f.attr === GX_ATTR.CLR0) {
        return {
            count,
            read(i, out) {
                [out.r, out.g, out.b, out.a] = readColour(b, at(i), f.type);
            },
        };
    }
    if (texCoordSet !== undefined && f.attr === GX_ATTR.TEX0 + texCoordSet) {
        return {
            count,
            read(i, out) {
                const p = at(i);
                out.u = readComponent(b, p, f.type, scale);
                out.v = comps > 1 ? readComponent(b, p + comp, f.type, scale) : 0;
            },
        };
    }
    return undefined;
}

/** The triangles of a display list: quads, strips and fans split, lines and points left out, each
 * corner's position before its matrix, the texture coordinates of `texCoordSet` and colour 0
 * (opaque white when the shape has none). */
export function drawnTriangles(
    dl: Uint8Array,
    attrs: ReadonlyArray<{ attr: number; type: number }>,
    formats: readonly VertexFormat[],
    texCoordSet: number | undefined,
): Array<[DlVertex, DlVertex, DlVertex]> {
    const b = new Bytes(dl);
    const readers = attrs.map(({ attr, type }) => {
        if (type === GX_ATTR_TYPE.NONE) return { attr, type, size: 0, reader: undefined };
        if (type === GX_ATTR_TYPE.DIRECT) {
            if (attr > GX_ATTR.TEX7MTXIDX) throw new Error(`attribute ${attr} is sent direct, which GameSlate doesn't read`);
            return { attr, type, size: 1, reader: undefined };
        }
        if (type !== GX_ATTR_TYPE.INDEX8 && type !== GX_ATTR_TYPE.INDEX16) throw new Error(`attribute ${attr} has type ${type}`);
        const f = formats.find(x => x.attr === attr);
        if (!f && (attr === GX_ATTR.POS || attr === GX_ATTR.CLR0)) throw new Error(`attribute ${attr} has no vertex array`);
        return { attr, type, size: type === GX_ATTR_TYPE.INDEX8 ? 1 : 2, reader: f && arrayReader(f, texCoordSet) };
    });
    if (!attrs.some(a => a.attr === GX_ATTR.POS)) throw new Error('a shape draws with no positions');
    if (texCoordSet !== undefined) {
        const tex = readers.find(r => r.attr === GX_ATTR.TEX0 + texCoordSet);
        if (!tex?.reader) throw new Error(`a shape's material shows texture coordinates ${texCoordSet}, which the shape doesn't send`);
    }
    const vertexBytes = readers.reduce((n, r) => n + r.size, 0);
    const out: Array<[DlVertex, DlVertex, DlVertex]> = [];
    let p = 0;
    while (p < dl.length) {
        const op = b.readUInt8(p++);
        if (op === NOP || op === INVALIDATE_VTX) continue;
        if (op === LOAD_CP) { p += 5; continue; }
        if (op === LOAD_BP) { p += 4; continue; }
        if (op === LOAD_XF) { p += 4 + (b.readUInt16BE(p) + 1) * 4; continue; }
        if (op >= LOAD_INDX_FIRST && op <= LOAD_INDX_LAST && (op & 7) === 0) { p += 4; continue; }
        if (op === CALL_DL) throw new Error('a display list calls another, which GameSlate doesn\'t follow');
        if (op < DRAW_FIRST) throw new Error(`display list command ${op.toString(16)} at ${p - 1} isn't one GameSlate reads`);
        const prim = op & 0xf8;
        const n = b.readUInt16BE(p);
        p += 2;
        if (p + n * vertexBytes > dl.length) throw new Error(`a draw of ${n} vertices runs off its display list`);
        const verts: DlVertex[] = [];
        for (let i = 0; i < n; i++) {
            const v: DlVertex = { x: 0, y: 0, z: 0, u: 0, v: 0, r: 255, g: 255, b: 255, a: 255, matrix: 0 };
            for (const r of readers) {
                if (!r.size) continue;
                const value = r.size === 1 ? b.readUInt8(p) : b.readUInt16BE(p);
                p += r.size;
                if (r.attr === GX_ATTR.PNMTXIDX) v.matrix = value / 3;
                else r.reader?.read(value, v);
            }
            verts.push(v);
        }
        for (const t of trianglesOf(prim, verts)) out.push(t);
    }
    return out;
}

/** A primitive's triangles, each wound as the strip's first. */
export function trianglesOf<T>(prim: number, v: readonly T[]): Array<[T, T, T]> {
    const tri = (a: number, b: number, c: number): [T, T, T] => {
        const [x, y, z] = [v[a], v[b], v[c]];
        if (x === undefined || y === undefined || z === undefined) throw new Error('a primitive ran short of vertices');
        return [x, y, z];
    };
    const out: Array<[T, T, T]> = [];
    switch (prim) {
        case PRIMITIVE.TRIANGLES:
            for (let i = 0; i + 2 < v.length; i += 3) out.push(tri(i, i + 1, i + 2));
            return out;
        case PRIMITIVE.STRIP:
            for (let i = 0; i + 2 < v.length; i++) out.push(i % 2 ? tri(i + 1, i, i + 2) : tri(i, i + 1, i + 2));
            return out;
        case PRIMITIVE.FAN:
            for (let i = 1; i + 1 < v.length; i++) out.push(tri(0, i, i + 1));
            return out;
        case PRIMITIVE.QUADS:
        case PRIMITIVE.QUADS2:
            for (let i = 0; i + 3 < v.length; i += 4) out.push(tri(i, i + 1, i + 2), tri(i, i + 2, i + 3));
            return out;
        case PRIMITIVE.LINES:
        case PRIMITIVE.LINESTRIP:
        case PRIMITIVE.POINTS:
            return out;
    }
    throw new Error(`GX primitive ${prim.toString(16)} isn't one GameSlate reads`);
}
