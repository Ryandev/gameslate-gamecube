/*! Derived from adonis-singh/re4 (CC0-1.0): tools/motion/meshbin.py, its description of the model file */
import { Bytes, guard } from '@mabelguide/sdk';

/*
 * A model (`BIN`): vertices as 16-bit numbers with a shift, texture coordinates, and one GX display
 * list for each material. A map needs neither the normals nor the bones: vertices are stored in the
 * model's own space at rest.
 */

const VERSIONS: ReadonlySet<number> = new Set([0x20010801, 0x20030818]);
/* every model on the discs has it: signed texture coordinates and a colour array */
const SIGNED_COORDS = 0x80000000;
/* the corners carry how solid they are: a shadow on a floor fades out by it */
const CORNER_ALPHA = 0x40000000;
const HEADER_BYTES = 0x40;
const VERTEX_BYTES = 8;
const COORD_BYTES = 4;
const COLOUR_BYTES = 4;
const COORD_SCALE = 1 / 256;
const MATERIAL_BYTES = 0x20;
const CORNER_BYTES = 8;
const QUADS = 0x80;
const TRIANGLES = 0x90;
const STRIP = 0x98;
const HAS_ALPHA_TEXTURE = 0x04;

export interface ModelCorner {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly u: number;
    readonly v: number;
    /** 0 see-through to 255 solid */
    readonly a: number;
}

export interface ModelPart {
    readonly texture: number;
    /** the texture its see-through comes from, where it has one */
    readonly alphaTexture: number | undefined;
    readonly triangles: ReadonlyArray<readonly [ModelCorner, ModelCorner, ModelCorner]>;
}

/** The corners of each triangle of a primitive, wound as GX winds them. */
function* cornersOf(op: number, count: number): Generator<readonly [number, number, number]> {
    switch (op) {
        case TRIANGLES:
            for (let i = 0; i + 2 < count; i += 3) yield [i, i + 1, i + 2];
            return;
        case QUADS:
            for (let i = 0; i + 3 < count; i += 4) {
                yield [i, i + 1, i + 2];
                yield [i, i + 2, i + 3];
            }
            return;
        case STRIP:
            for (let i = 0; i + 2 < count; i++) yield i % 2 === 0 ? [i, i + 1, i + 2] : [i + 1, i, i + 2];
            return;
    }
    throw new Error(`a model draws with command 0x${op.toString(16)}`);
}

export function readModel(data: Uint8Array): ModelPart[] {
    guard(data.length >= HEADER_BYTES, 'a model shorter than its header');
    const b = new Bytes(data);
    guard(VERSIONS.has(b.readUInt32BE(0x3c)), () => `a model of version 0x${b.readUInt32BE(0x3c).toString(16)}`);
    guard((b.readUInt32BE(0x20) & SIGNED_COORDS) !== 0, 'a model with no colour array');
    const fades = (b.readUInt32BE(0x20) & CORNER_ALPHA) !== 0;
    const coloursAt = b.readUInt32BE(0xc);
    const coordsAt = b.readUInt32BE(0x10);
    const verticesAt = b.readUInt32BE(0x30);
    const vertexCount = b.readUInt16BE(0x38);
    const scale = 1 / (1 << b.readUInt8(0x28));
    const cornerAt = (at: number): ModelCorner => {
        const vertex = b.readUInt16BE(at);
        guard(vertex < vertexCount, () => `vertex ${vertex} of ${vertexCount}`);
        const v = verticesAt + vertex * VERTEX_BYTES;
        const t = coordsAt + b.readUInt16BE(at + 6) * COORD_BYTES;
        return {
            x: b.readInt16BE(v) * scale,
            y: b.readInt16BE(v + 2) * scale,
            z: b.readInt16BE(v + 4) * scale,
            u: b.readInt16BE(t) * COORD_SCALE,
            v: b.readInt16BE(t + 2) * COORD_SCALE,
            a: fades ? b.readUInt8(coloursAt + b.readUInt16BE(at + 4) * COLOUR_BYTES + 3) : 255,
        };
    };
    const parts: ModelPart[] = [];
    let at = b.readUInt32BE(0x1c);
    for (let left = b.readUInt16BE(0x1a); left > 0; left--) {
        const flags = b.readUInt8(at + 0xb);
        const triangles: Array<readonly [ModelCorner, ModelCorner, ModelCorner]> = [];
        const end = at + MATERIAL_BYTES + b.readUInt32BE(at + 0x18);
        /* the list ends at its size, or at the first of the zeros that pad it */
        for (let p = at + MATERIAL_BYTES; p < end && b.readUInt8(p) !== 0; ) {
            const op = b.readUInt8(p);
            const corners = Array.from({ length: b.readUInt16BE(p + 1) }, (_, i) => cornerAt(p + 3 + i * CORNER_BYTES));
            for (const [i, j, k] of cornersOf(op, corners.length)) {
                const [c0, c1, c2] = [corners[i], corners[j], corners[k]];
                if (c0 && c1 && c2) triangles.push([c0, c1, c2]);
            }
            p += 3 + corners.length * CORNER_BYTES;
        }
        parts.push({ texture: b.readUInt8(at + 0xc), alphaTexture: flags & HAS_ALPHA_TEXTURE ? b.readUInt8(at + 0xe) : undefined, triangles });
        at = end;
    }
    return parts;
}
