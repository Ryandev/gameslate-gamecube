import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { readObjectCollision } from './collision.js';
import type { RoomFormat } from './room-file.js';

const u32 = (...list: number[]): number[] => list.flatMap(n => [n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
const u16 = (...list: number[]): number[] => list.flatMap(n => [n >> 8, n & 0xff]);
const f32 = (...list: number[]): number[] => [...new Uint8Array(Float32Array.from(list).buffer)].map((_, i, all) => all[(i & ~3) + 3 - (i & 3)] ?? 0);

const FLIPPED = 2;
const format: RoomFormat = { groupBytes: 4, afterModel: 0, collision: { materialBytes: 4, hasExtraList: false, holds: low => (low & 1) !== 0, isFlipped: low => (low & FLIPPED) !== 0 } };

/** One triangle, its edges as a file may give them, and the nodes that find it: a box, then the triangles of a leaf. */
const LEAF = [...Array.from({ length: 60 }, () => 0), 1, ...u32(1), ...u16(0)];
const BRANCH = [...Array.from({ length: 60 }, () => 0), 0, ...LEAF, ...LEAF];
const treeOf = ({ material = 1, edges = [[0, 1], [1, 2], [2, 0]], x = 0, nodes = LEAF }: { material?: number; edges?: number[][]; x?: number; nodes?: number[] } = {}): number[] => [
    ...u32(0xdeafbabe, 3, 0),
    ...u32(1, material),
    ...u32(3), 0, 0, 0,
    ...u32(3), 0, 0, 0,
    ...u32(1), 0,
    ...u32(3), ...u16(...edges.flat()),
    ...u32(3), ...u16(0, 1, 2),
    ...u32(3), ...f32(x, 0, 0, x + 1, 0, 0, x, 1, 0),
    ...nodes,
];
const read = (...trees: number[][]) => readObjectCollision(new Bytes(Uint8Array.from([...u32(trees.length), ...trees.flat()])), format);

describe('what stops her at a thing', () => {
    it.each([
        ['one after another', [[0, 1], [1, 2], [2, 0]]],
        ['with the second the other way round', [[0, 1], [2, 1], [2, 0]]],
        ['with the second from the first’s start', [[0, 1], [0, 2], [2, 1]]],
    ])('is wound the same whichever way its edges run: %s', (_, edges) => {
        expect([...read(treeOf({ edges })).corners]).toEqual([0, 1, 2]);
        expect([...read(treeOf({ edges, material: 1 | FLIPPED })).corners]).toEqual([1, 0, 2]);
    });

    it('is all of its parts, past the nodes of each', () => {
        const both = read(treeOf({ nodes: BRANCH }), treeOf({ x: 5 }));
        expect([...both.corners]).toEqual([0, 1, 2, 3, 4, 5]);
        expect(both.points[9]).toBe(5);
    });

    it('leaves out what doesn’t hold her, and refuses another file', () => {
        expect(read(treeOf({ material: 0 })).corners).toHaveLength(0);
        expect(() => read(u32(1, 2, 3))).toThrow(/not an object’s collision/);
    });
});
