import { decodeHeights, isValidAssetOutput, type FloorplanLayer, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { BRIDGE_OUTLINE, groundEdges, groundHeights, groundLines, heightAt, GROUND_OUTLINE, onGround, shadeGround, type GroundEdge } from './heights.js';
import type { Triangle } from './raster.js';

const at = (x: number, y: number, z: number) => ({ x, y, z });

/** A level floor from (x0, z0) to (x1, z1). */
function floor(y: number, x0: number, z0: number, x1: number, z1: number): Triangle[] {
    const [a, b, c, d] = [at(x0, y, z0), at(x0, y, z1), at(x1, y, z1), at(x1, y, z0)];
    return [[a, b, c], [a, c, d]];
}
const SLOPE: Triangle = [at(0, 0, 0), at(0, 0, 100), at(100, 200, 0)];
const ends = (list: readonly GroundEdge[]) => list.map(e => e.map(p => `${p.x},${p.y},${p.z}`).sort().join('|')).sort();
const bridges = (ground: readonly Triangle[]) => groundLines(ground, groundEdges(ground)).bridges;

describe('the ground under a spot', () => {
    it("reads a slope's height, and none outside it or on an upright face", () => {
        expect(heightAt(SLOPE, 25, 10)).toBeCloseTo(50);
        expect(heightAt(SLOPE, 80, 80)).toBeNull();
        expect(heightAt([at(0, 0, 0), at(100, 0, 0), at(50, 90, 0)], 50, 0)).toBeNull();
    });

    it('finds every floor at a spot, on the ground’s own far corner too, and none past it', () => {
        const heights = groundHeights([...floor(0, -500, -500, 500, 500), ...floor(300, 400, 400, 500, 500)]);
        expect([...new Set(heights(450, 470))].sort()).toEqual([0, 300]);
        expect(new Set(heights(500, 500))).toEqual(new Set([0, 300]));
        expect(new Set(heights(-500, -500))).toEqual(new Set([0]));
        expect(heights(501, 0)).toEqual([]);
        expect(heights(0, -501)).toEqual([]);
        expect(groundHeights([])(0, 0)).toEqual([]);
    });
});

describe("the ground's edges", () => {
    it('are the sides one triangle has, a side written twice a hair apart counted as shared', () => {
        const square = ends([[at(0, 5, 0), at(0, 5, 10)], [at(0, 5, 10), at(10, 5, 10)], [at(10, 5, 10), at(10, 5, 0)], [at(10, 5, 0), at(0, 5, 0)]]);
        expect(ends(groundEdges(floor(5, 0, 0, 10, 10)))).toEqual(square);
        const apart = floor(5.2, 0, 0, 10, 10)[1];
        if (!apart) throw new Error('no triangle');
        expect(groundEdges([...floor(5, 0, 0, 10, 10).slice(0, 1), apart])).toHaveLength(4);
    });

    it('keep the outline of a triangle stored twice, and the ledge between floors at two heights', () => {
        expect(groundEdges([SLOPE, [SLOPE[1], SLOPE[2], SLOPE[0]]])).toHaveLength(3);
        expect(groundEdges([...floor(0, 0, 0, 10, 10), ...floor(50, 10, 0, 20, 10)])).toHaveLength(8);
    });

    it('TWW-59: a bridge’s are found where they cross other ground, each one line, and only there', () => {
        /* crosses the lower floor from side to side and sticks out 1000 past it at each end */
        const found = bridges([...floor(0, 0, 0, 2000, 2000), ...floor(400, -1000, 800, 3000, 1200)]);
        expect(ends(found)).toEqual(ends([[at(0, 400, 800), at(2000, 400, 800)], [at(0, 400, 1200), at(2000, 400, 1200)]]));
    });

    it('TWW-59: a ramp over other ground is a bridge only where it is high enough to walk under', () => {
        /* climbs from the ground at x 0 to 400 at x 1000: past 200, the half from x 500 on */
        const [a, b, c, d] = [at(0, 0, 500), at(0, 0, 700), at(1000, 400, 700), at(1000, 400, 500)];
        const found = bridges([...floor(0, -500, 0, 2000, 2000), [a, b, c], [a, c, d]]);
        expect(ends(found)).toEqual(ends([[at(500, 200, 500), d], [at(500, 200, 700), c], [c, d]]));
    });

    it('TWW-59: a seam inside level ground is no line, though its two sides are cut at different corners', () => {
        /* a loft of one wide floor against two narrow ones, over other ground */
        const loft = [...floor(400, 0, 0, 500, 1000), ...floor(400, 500, 0, 1000, 500), ...floor(400, 500, 500, 1000, 1000)];
        const ground = [...floor(0, -1000, -1000, 2000, 2000), ...loft];
        expect(groundEdges(loft).some(([p, q]) => p.x === 500 && q.x === 500)).toBe(true);
        const { edges, bridges: over } = groundLines(ground, groundEdges(ground));
        for (const lines of [edges, over]) expect(lines.filter(([p, q]) => p.x === 500 && q.x === 500)).toEqual([]);
        const round = over.reduce((sum, [p, q]) => sum + Math.hypot(p.x - q.x, p.z - q.z), 0);
        expect(round).toBeCloseTo(4000);
        /* a ledge between two heights is still an edge, and only the level part of a side is a seam */
        const ledge = [...floor(0, 0, 0, 1000, 1000), ...floor(60, 1000, 0, 2000, 1000)];
        expect(groundLines(ledge, groundEdges(ledge)).edges).toHaveLength(8);
        /* whichever way round its sides run */
        expect(groundLines(ledge, groundEdges(ledge).map(([p, q]): GroundEdge => [q, p])).edges).toHaveLength(8);
        const part = [...floor(0, 0, 0, 1000, 1000), ...floor(0, 1000, 0, 2000, 400)];
        expect(ends(groundLines(part, groundEdges(part)).edges.filter(([p, q]) => p.x === 1000 && q.x === 1000))).toEqual(ends([[at(1000, 0, 400), at(1000, 0, 1000)]]));
    });

    it('TWW-59: a drop, or a step too low to walk under, is no bridge; of three floors the upper two are', () => {
        const low = floor(0, 0, 0, 2000, 2000);
        for (const [x0, z0, x1, z1] of [[2000, 0, 4000, 2000], [-2000, 0, 0, 2000], [0, 2000, 2000, 4000], [0, -2000, 2000, 0]] as const)
        {
            const ground = [...low, ...floor(400, x0, z0, x1, z1)];
            /* an edge may run either way round */
            for (const edges of [groundEdges(ground), groundEdges(ground).map(([p, q]): GroundEdge => [q, p])]) expect(groundLines(ground, edges).bridges).toEqual([]);
        }
        expect(bridges([...low, ...floor(199, 500, 500, 1500, 1500)])).toEqual([]);
        expect(bridges([...low, ...floor(200, 500, 500, 1500, 1500)])).toHaveLength(4);
        const three = bridges([...low, ...floor(400, 500, 500, 1500, 1500), ...floor(800, 800, 800, 1200, 1200)]);
        expect(three.map(([p]) => p.y).sort()).toEqual([400, 400, 400, 400, 800, 800, 800, 800]);
    });
});

describe('pins on the ground', () => {
    const pin = (y: number, kind: MapLandmark['kind'] = 'enemy', x = 50): MapLandmark => ({ id: 'p', label: 'P', world: [x, y, 50], kind });
    const ground = [...floor(0, 0, 0, 100, 100), ...floor(1000, 0, 0, 100, 100)];
    const heightOf = (p: MapLandmark) => onGround(ground, [p])[0]?.world[1];

    it('TWW-60: puts a creature in the air on the ground below it, never on a floor over its head', () => {
        expect(heightOf(pin(900))).toBe(0);
        expect(heightOf(pin(1700, 'npc'))).toBe(1000);
        /* a little under its ground is on it, and one waiting under all of it comes up through it */
        expect(heightOf(pin(940))).toBe(1000);
        expect(heightOf(pin(939))).toBe(0);
        expect(heightOf(pin(-400))).toBe(0);
    });

    it('TWW-60: leaves a creature with no ground at its spot, and every other pin, at the height the disc gives', () => {
        expect(heightOf(pin(900, 'enemy', 500))).toBe(900);
        expect(heightOf(pin(900, 'poi'))).toBe(900);
        expect(heightOf(pin(900, 'exit'))).toBe(900);
    });
});

describe('a map’s shaded ground', () => {
    const affine = { scale: 0.5, tx: 100, ty: 200 };
    const water: FloorplanLayer[] = [{ fill: '#0000ff', paths: ['M0 0L1 0L1 1Z'] }];
    const flat: FloorplanLayer[] = [{ fill: '#00ff00', paths: ['M0 0L1 0L1 1Z'] }, { stroke: '#ffffff', paths: ['M0 0L1 0'] }];

    it("TWW-57: hands over each corner where the map draws it, with the game's own height, and each edge its span", () => {
        const { heights } = shadeGround(affine, [SLOPE], { under: [], flat });
        expect(heights?.reach).toBe(3000);
        const { triangles, walls } = decodeHeights(heights?.data ?? new Uint8Array());
        expect([...triangles]).toEqual([100, 200, 0, 100, 250, 0, 150, 200, 200]);
        const spans = Array.from({ length: walls.length / 6 }, (_, i) => [...walls.subarray(i * 6, i * 6 + 6)].join());
        expect(spans.sort()).toEqual(['100,200,100,250,0,0', '100,250,150,200,0,200', '150,200,100,200,0,200']);
    });

    it('TWW-58, TWW-59: marks the flat ground for the app to swap, with water under it and a bridge’s edges over it', () => {
        const drawn = shadeGround(affine, [...floor(0, 0, 0, 2000, 2000), ...floor(400, 500, 500, 1500, 1500)], { under: water, flat });
        expect(drawn.layers.map(l => (l.ground ? 'ground' : 'line'))).toEqual(['line', 'line', 'ground', 'ground', 'line']);
        expect(drawn.layers[0]).toEqual(water[0]);
        expect(drawn.layers.slice(2, 4)).toEqual(flat.map(l => ({ ...l, ground: true })));
        expect(drawn.layers[1]).toMatchObject({ stroke: GROUND_OUTLINE, strokeWidth: 3 });
        const lines = (l: FloorplanLayer | undefined) => l?.paths.join('').split('M').slice(1).map(p => p.split('L').sort().join(' to ')).sort();
        const square = (lo: string, hi: string, top: string, low: string) => [`${lo} ${top} to ${lo} ${low}`, `${lo} ${top} to ${hi} ${top}`, `${lo} ${low} to ${hi} ${low}`, `${hi} ${top} to ${hi} ${low}`];
        const sorted = (list: string[]) => list.map(p => p.split(' to ').sort().join(' to ')).sort();
        const loft = square('350', '850', '450', '950');
        expect(lines(drawn.layers[1])).toEqual(sorted([...square('100', '1100', '200', '1200'), ...loft]));
        expect(drawn.layers[4]?.stroke).toBe(BRIDGE_OUTLINE);
        expect(lines(drawn.layers[4])).toEqual(sorted(loft));
        expect(isValidAssetOutput({ kind: 'floorplan', id: 'm', drawing: { width: 1000, height: 950, ...drawn } })).toBe(true);
    });

    it('draws a map with no ground (a lake alone) as it was, with nothing to shade', () => {
        expect(shadeGround(affine, [], { under: water, flat: [] })).toEqual({ layers: water });
    });
});
