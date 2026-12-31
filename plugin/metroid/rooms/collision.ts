/*! Derived from PrimeDecomp/echoes and PrimeDecomp/prime (CC0-1.0): a room's collision as its CAreaOctTree and CCollisionPrimitiveData read it, an object's as its COBBTree does, and the materials' bits (EMaterialTypes) */
import { guard, type Bytes } from '@mabelguide/sdk';
import type { Vec3 } from '../cursor.js';
import type { RoomFile, RoomFormat } from './room-file.js';

/*
 * What stops Samus in a room and what she stands on: triangles, each of three edges between two
 * points, with a material whose bits say what it is. In the world's own place already.
 */
const TREE_AT = 8 + 24;

export interface Collision {
    /** x, y, z of each point, z up */
    readonly points: Float32Array;
    /** three points a triangle, wound so it faces the side it stops her from */
    readonly corners: Uint16Array;
}

/** Where the data starts: the next whole word after the section's first byte. */
const DATA_AT = 4 + 4;

export function readCollision(room: RoomFile): Collision {
    const v = viewOf(room.section(room.collision));
    const at = DATA_AT + TREE_AT;
    /* past the tree the game searches them by */
    return readTriangles(v, at + 8 + v.getUint32(at + 4), room.format.collision);
}

const OBJECT_MAGIC = 0xdeafbabe;

/** The collision of an object a script places (DCLN), in its own axes. */
export function readObjectCollision(file: Bytes, format: RoomFormat): Collision {
    const v = viewOf(file);
    let at = 4;
    /* a thing of several parts has a tree for each */
    const trees = Array.from({ length: v.getUint32(0) }, () => {
        guard(v.getUint32(at) === OBJECT_MAGIC, 'not an object’s collision (DCLN)');
        /* past its version and the memory it takes too */
        const read = readTriangles(v, at + 12, format.collision);
        at = pastNodes(v, read.end);
        return read;
    });
    return joined(trees);
}

/* a node of the tree the game searches a thing's triangles by: a box, then whether it is a leaf */
const NODE_BOX_BYTES = 60;

/** Where a tree's nodes end: a leaf lists its triangles, and any other node has two under it. */
function pastNodes(v: DataView, start: number): number {
    let at = start;
    for (let left = 1; left > 0; left--) {
        const isLeaf = v.getUint8(at + NODE_BOX_BYTES) !== 0;
        at += NODE_BOX_BYTES + 1;
        if (isLeaf) at += 4 + v.getUint32(at) * 2;
        else left += 2;
    }
    return at;
}

/** Several collisions as one. */
export function joined(all: readonly Collision[]): Collision {
    const points = new Float32Array(all.reduce((sum, c) => sum + c.points.length, 0));
    const corners = new Uint16Array(all.reduce((sum, c) => sum + c.corners.length, 0));
    let [p, k] = [0, 0];
    for (const c of all) {
        points.set(c.points, p);
        for (const i of c.corners) corners[k++] = i + p / 3;
        p += c.points.length;
    }
    return { points, corners };
}

const viewOf = ({ data }: Bytes): DataView => new DataView(data.buffer, data.byteOffset, data.byteLength);

/** The top of a box, which holds her as a floor does. */
export const topOf = ([x, y]: Vec3, [toX, toY, top]: Vec3): Collision => ({
    points: Float32Array.from([x, y, top, toX, y, top, toX, toY, top, x, toY, top]),
    corners: Uint16Array.from([0, 1, 2, 0, 2, 3]),
});

/** The lists both keep: materials, then edges, triangles and points. */
function readTriangles(v: DataView, start: number, { materialBytes, hasExtraList, holds, isFlipped }: RoomFormat['collision']): Collision & { readonly end: number } {
    let at = start;
    const list = (size: number) => {
        const count = v.getUint32(at);
        const from = at + 4;
        at = from + count * size;
        guard(at <= v.byteLength, 'a collision runs off its file');
        return { count, from };
    };
    const materials = list(materialBytes);
    list(1);
    list(1);
    const surfaces = list(1);
    const edges = list(4);
    const sides = list(2);
    if (hasExtraList) list(2);
    const points = list(12);
    const corners = new Uint16Array(sides.count);
    let kept = 0;
    const edge = (i: number, end: 0 | 2) => v.getUint16(edges.from + v.getUint16(sides.from + i * 2) * 4 + end);
    for (let t = 0; t < sides.count / 3; t++) {
        const material = materials.from + v.getUint8(surfaces.from + t) * materialBytes;
        const [low, high] = [v.getUint32(material + materialBytes - 4), materialBytes === 8 ? v.getUint32(material) : 0];
        if (!holds(low, high)) continue;
        const flipped = isFlipped(low, high);
        corners[kept] = edge(t * 3, flipped ? 2 : 0);
        corners[kept + 1] = edge(t * 3, flipped ? 0 : 2);
        /* the second edge's end that isn't on the first: only the second game keeps its edges in order */
        const [third, other] = [edge(t * 3 + 1, 0), edge(t * 3 + 1, 2)];
        corners[kept + 2] = third === corners[kept] || third === corners[kept + 1] ? other : third;
        kept += 3;
    }
    return { points: Float32Array.from({ length: points.count * 3 }, (_, i) => v.getFloat32(points.from + i * 4)), corners: corners.subarray(0, kept), end: at };
}
