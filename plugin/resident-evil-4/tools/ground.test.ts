import { describe, expect, it } from 'vitest';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import { drawnAs, square, wall } from '../fixtures/fake-ground.js';
import type { CollisionTriangle, Point3 } from './collision.js';
import { groundOf } from './ground.js';

const areaOf = (ground: readonly Triangle[]): number => ground.reduce((sum, [a, b, c]) => sum + Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2, 0) / 10_000;

const hall = square(0, 0, 20_000, 10_000);
const middle = (gap: readonly [number, number] | undefined, foot?: number, top?: number, attributes?: number) =>
    gap ? [...wall([10_000, 0], [10_000, gap[0]], foot, top, attributes), ...wall([10_000, gap[1]], [10_000, 10_000], foot, top, attributes)] : wall([10_000, 0], [10_000, 10_000], foot, top, attributes);
/* a hall of 200 square metres cut in two by a wall, from a spot in its left half */
const walked = (walls: readonly CollisionTriangle[], floors = hall, spots: { stood?: Point3[]; items?: Point3[] } = {}, drawn = floors) =>
    areaOf(groundOf([...floors, ...walls], drawnAs(drawn), { stood: spots.stood ?? [[2000, 0, 5000]], items: spots.items ?? [] }).ground());

describe('REFOUR-03: the ground a player walks to', () => {
    it.each([
        ['stops at a wall', middle(undefined), 100],
        ['goes through a doorway', middle([4000, 6000]), 200],
        ['goes under a wall that starts over a head', middle(undefined, 2500, 6000), 200],
        ['goes over what ends under a knee', middle(undefined, 0, 300), 200],
        ['goes through a wall that only stops the others', middle(undefined, 0, 3000, 0x00400000), 200],
    ])('%s', (_, walls, squareMetres) => {
        expect(walked(walls)).toBeGreaterThan(squareMetres * 0.95);
        expect(walked(walls)).toBeLessThan(squareMetres * 1.05);
    });

    it('goes up a step, not up a ledge', () => {
        const up = (y: number) => [...square(0, 0, 10_000, 10_000), ...square(10_000, 0, 20_000, 10_000, y)];
        expect(walked([], up(300))).toBeGreaterThan(190);
        expect(walked([], up(1200))).toBeLessThan(110);
    });

    it('is only where the room draws ground', () => {
        expect(walked([], hall, {}, square(0, 0, 10_000, 10_000))).toBeLessThan(110);
    });

    it('is also a small place only an item lies in, but not the country outside', () => {
        const items: Point3[] = [[15_000, 500, 5000]];
        const cupboard = [...square(0, 0, 10_000, 10_000), ...square(14_000, 4000, 17_000, 7000)];
        expect(walked([], cupboard, { items })).toBeGreaterThan(105);
        const country = [...square(0, 0, 10_000, 10_000), ...square(12_000, 0, 40_000, 20_000)];
        expect(walked([], country, { items })).toBeLessThan(105);
    });

    /* the timeout is room for a loaded machine, not a budget */
    it('is nothing where nobody stands, and a floor of kilometres costs no more than its near part', () => {
        expect(groundOf(hall, drawnAs(hall), { stood: [], items: [] }).ground()).toEqual([]);
        const sea = square(-5_000_000, -5_000_000, 5_000_000, 5_000_000);
        expect(walked([], sea)).toBeLessThan(200_000);
    }, 120_000);
});
