import { selectMapLayer, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import { drawnAs, square } from '../fixtures/fake-ground.js';
import { spotId, toMap } from '../units.js';
import type { CollisionTriangle, Point3 } from './collision.js';
import { groundOf } from './ground.js';
import { layersOf, type GroundLayer } from './layers.js';

/* places are in the game's units, thousandths of a metre */
const mapsOf = (floors: readonly CollisionTriangle[], stood: readonly Point3[]): GroundLayer[] => layersOf(groundOf(floors, drawnAs(floors), { stood, items: [] }));
const at = (p: Point3) => {
    const [x, y, z] = toMap(p);
    return { x, y, z };
};
const areaOf = (ground: readonly Triangle[]): number => Math.round(ground.reduce((sum, [a, b, c]) => sum + Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2, 0) / 10_000);

/** The map the core shows a player who stands here, by its own rule. */
function shownAt(layers: readonly GroundLayer[], p: Point3): string {
    const config = layers.map(
        (l, i): MapLayer => ({
            id: `m${i}`, name: l.name, priority: i + 1, rooms: [...l.spots], ...(l.isElsewhere ? { yRange: [-1e6, 1e6] as [number, number] } : {}),
            svg: '', affine: [1, 0, 0, 0, 1, 0], headingOffsetDeg: 0, headingSign: 1, landmarks: [],
        }),
    );
    const position = { ...at(p), headingDeg: 0, roomId: spotId(toMap(p)) };
    const { layerId } = selectMapLayer({ viewBox: [1000, 950], hysteresisMs: 0, layers: config }, position, null, 0);
    return layers[Number(layerId.slice(1))]?.name ?? '';
}

describe('REFOUR-18: a room whose parts lie far apart', () => {
    /* 200 square metres in the west, 100 forty metres east of it, and a ledge of 4 beyond that */
    const floors = [...square(0, 0, 20_000, 10_000), ...square(60_000, 0, 70_000, 10_000), ...square(85_000, 0, 87_000, 2000)];
    const layers = mapsOf(floors, [[1000, 0, 1000], [61_000, 0, 1000], [86_000, 0, 1000]]);

    it('has a map of each, the largest first, and one of them all; a ledge goes with the nearest part', () => {
        expect(layers.map(l => [l.name, areaOf(l.ground)])).toEqual([['West part', 200], ['East part', 104], ['Whole place', 304]]);
    });

    it('leaves each part where the game has it', () => {
        const xs = layers.map(l => l.ground.flat().map(c => c.x));
        expect(xs.map(x => [Math.min(...x), Math.max(...x)])).toEqual([[0, 2000], [6000, 8700], [0, 8700]]);
    });

    it.each([
        ['on a part', [10_000, 0, 5000], 'West part'],
        ['on the other', [65_000, 0, 5000], 'East part'],
        ['in the air over one, in a jump', [65_000, 2500, 5000], 'East part'],
        ['on the way from one to the other', [40_000, 0, 5000], 'Whole place'],
    ] as const)('shows him the map he is on: %s', (_, p, name) => {
        expect(shownAt(layers, p)).toBe(name);
    });

    it('marks a thing on its own part’s map and on the whole one', () => {
        expect(layers.map(l => l.hasPlace(at([61_000, 900, 1000])))).toEqual([false, true, true]);
    });

    it('calls parts by number where two lie on one side', () => {
        const four = [0, 40_000, 80_000, 120_000];
        const names = mapsOf(four.flatMap(x => square(x, 0, x + 25_000, 10_000)), four.map((x): Point3 => [x + 1000, 0, 1000])).map(l => l.name);
        expect(names).toEqual(['Part 1', 'Part 2', 'Part 3', 'Part 4', 'Whole place']);
    });

    it('has no map of them all where they would be dots on it: on his way between he sees the largest', () => {
        const stations = mapsOf([...square(0, 0, 20_000, 10_000), ...square(200_000, 0, 210_000, 10_000)], [[1000, 0, 1000], [201_000, 0, 1000]]);
        expect(stations.map(l => l.name)).toEqual(['West part', 'East part']);
        expect(shownAt(stations, [205_000, 0, 5000])).toBe('East part');
        expect(shownAt(stations, [100_000, 0, 5000])).toBe('West part');
    });

    it('gives a ledge far from everything a map too, so the rest isn’t tiny beside it', () => {
        const far = mapsOf([...square(0, 0, 20_000, 10_000), ...square(80_000, 0, 82_000, 2000)], [[1000, 0, 1000], [81_000, 0, 1000]]);
        expect(far.map(l => [l.name, areaOf(l.ground)])).toEqual([['West part', 200], ['East part', 4], ['Whole place', 204]]);
    });

    it('stays one map where the parts are near', () => {
        const near = mapsOf([...square(0, 0, 20_000, 10_000), ...square(24_000, 0, 34_000, 10_000)], [[1000, 0, 1000], [25_000, 0, 1000]]);
        expect(near.map(l => [l.name, areaOf(l.ground)])).toEqual([['', 300]]);
    });
});

describe('REFOUR-19: floors over each other', () => {
    /* a yard of 200 square metres, and over its west end a floor of 50, 3 m up, that runs 2 m past the yard */
    const loft = [...square(0, 0, 20_000, 10_000), ...square(-2000, 0, 5000, 7000, 3000)];
    const layers = mapsOf(loft, [[1000, 0, 1000], [1000, 3000, 1000]]);

    it('has a map from the sky, and one without the upper floor, its overhang too', () => {
        expect(layers.map(l => l.name)).toEqual(['Upper level', 'Lower level']);
        const [upper, lower] = layers;
        expect(areaOf(upper?.ground ?? [])).toBe(249);
        expect(lower?.ground.flat().every(c => c.y === 0)).toBe(true);
        expect(areaOf(lower?.ground ?? [])).toBe(200);
        /* and both fit the same page */
        expect(lower?.frame).toBe(upper?.frame);
        expect(layers.map(l => l.isUnder)).toEqual([false, true]);
    });

    it.each([
        ['on the upper floor', [1000, 3000, 1000], 'Upper level'],
        ['under it', [1000, 0, 1000], 'Lower level'],
        ['in the open', [15_000, 0, 5000], 'Upper level'],
    ] as const)('shows him the map of his own floor: %s', (_, p, name) => {
        expect(shownAt(layers, p)).toBe(name);
    });

    it('marks a thing on every map its floor is on', () => {
        const on = (p: Point3): boolean[] => layers.map(l => l.hasPlace(at(p)));
        expect(on([1000, 3800, 1000])).toEqual([true, false]);
        expect(on([1000, 800, 1000])).toEqual([true, true]);
    });

    it('takes only what lies over the ground where a bridge runs on into a hillside', () => {
        /* 600 square metres of hill, its bridge, and 20 square metres of a stream's bed under that */
        const bridge = [...square(0, 0, 30_000, 20_000, 5000), ...square(30_000, 0, 40_000, 2000, 5000), ...square(30_000, -5000, 40_000, 5000)];
        const [, lower] = mapsOf(bridge, [[1000, 5000, 1000], [35_000, 0, -4000]]);
        expect(areaOf((lower?.ground ?? []).filter(t => t[0].y > 0))).toBeGreaterThan(590);
        expect(lower?.ground.flat().filter(c => c.y > 0 && c.x > 3100)).toEqual([]);
    });

    it('is a level each, from the ground up, where there are three', () => {
        const tower = [0, 3000, 6000].flatMap(y => square(0, 0, 10_000, 10_000, y));
        const levels = mapsOf(tower, [[1000, 0, 1000], [1000, 3000, 1000], [1000, 6000, 1000]]);
        expect(levels.map(l => [l.name, Math.max(...l.ground.flat().map(c => c.y))])).toEqual([['Level 3', 600], ['Level 2', 300], ['Level 1', 0]]);
        expect([0, 3000, 6000].map(y => shownAt(levels, [5000, y, 5000]))).toEqual(['Level 1', 'Level 2', 'Level 3']);
    });

    it.each([
        ['too low to stand under', square(0, 0, 5000, 7000, 1200)],
        ['too small to hide anything', square(0, 0, 3000, 3000, 3000)],
    ])('stays one map under a floor that is %s', (_, over) => {
        expect(mapsOf([...square(0, 0, 20_000, 10_000), ...over], [[10_000, 0, 5000], [1000, 3000, 1000]])).toHaveLength(1);
    });
});
