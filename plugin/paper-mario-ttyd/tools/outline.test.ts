import { describe, expect, it } from 'vitest';
import type { Loop, Triangle } from '../../wind-waker/tools/raster.js';
import { layOnEdges, ownEdges } from './outline.js';

const at = (x: number, z: number): Triangle[number] => ({ x, z }) as Triangle[number];
const square = (a: Triangle[number], b: Triangle[number], c: Triangle[number], d: Triangle[number]): Triangle[] => [[a, b, c], [a, c, d]] as unknown as Triangle[];

/* a floor whose right side slants, and the stairs the cells climb along it */
const FLOOR = square(at(0, 0), at(100, 0), at(140, 80), at(0, 80));
const STAIRS: Loop = [[0, 0], [100, 0], ...Array.from({ length: 10 }, (_, i): [number, number][] => [[100 + i * 4 + 4, i * 8], [100 + i * 4 + 4, i * 8 + 8]]).flat(), [0, 80]];
const CELL = 8;

const offTheLine = ([x, z]: readonly [number, number]): number => Math.abs(x - (100 + z / 2));

describe('TTYD-05: outlines', () => {
    it('knows a floor by the edges only one of its triangles has', () => {
        const edges = ownEdges(FLOOR);
        expect(edges).toHaveLength(4);
        expect(edges).not.toContainEqual([[0, 0], [140, 80]]);
    });

    it('lays stairs along a straight edge on that edge, corner to corner', () => {
        expect(STAIRS.filter(p => p[0] > 100 && offTheLine(p) > 1).length).toBeGreaterThan(5);
        const [loop = []] = layOnEdges([STAIRS], ownEdges(FLOOR), CELL);
        expect(loop.length).toBeLessThan(8);
        expect(loop.filter(p => p[0] > 100).every(p => offTheLine(p) < 0.5)).toBe(true);
        for (const corner of [[0, 0], [100, 0], [140, 80], [0, 80]]) expect(Math.min(...loop.map(([x, z]) => Math.hypot(x - (corner[0] ?? 0), z - (corner[1] ?? 0)))), corner.join()).toBeLessThan(1);
    });

    it('smooths nothing where the ground has no edge', () => {
        const far = STAIRS.map(([x, z]): [number, number] => [x + 1000, z]);
        const [loop = []] = layOnEdges([far], ownEdges(FLOOR), CELL);
        expect(loop.filter(p => offTheLine([p[0] - 1000, p[1]]) > 1).length).toBeGreaterThan(5);
    });
});
