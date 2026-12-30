import { encodeHeights, type FloorplanDrawingOutput, type FloorplanLayer, type MapLandmark } from '@mabelguide/sdk';
import type { Affine } from './drawing.js';
import type { Vec3 } from './dzb.js';
import type { Triangle } from './raster.js';

/*
 * A map's ground with its heights, for the app to shade by its height relative to Link (the core's
 * MAP-65 to MAP-92; TWW-57 to TWW-60). The collision's y runs up, as Link's own does. Adapted from
 * mabelguide-ps1's plugin/height-shading.ts (this project's own MIT code; a plugin repo can't
 * import another's).
 *
 * The flat fills and their edges stay in the drawing, marked: the app swaps them for its shading,
 * and an older app or a device that can't shade still draws them.
 */

export type GroundEdge = readonly [Vec3, Vec3];

/** The quiet line round the ground, under it: it keeps the darkest grey apart from the page. */
export const GROUND_OUTLINE = '#6e7586';
/** The edges of ground that runs over other ground. */
export const BRIDGE_OUTLINE = '#a4abbb';
const GROUND_OUTLINE_WIDTH = 3;
const BRIDGE_OUTLINE_WIDTH = 1.6;
/** The height difference where the grey stops changing: a floor up a tower, a cliff on an island.
 * A stair's climb (a few hundred units; Link is about 125 tall) is then half of the way. */
export const REACH = 3000;
/* room for Link to stand under: less is a step or a kerb, not a bridge */
const BRIDGE_CLEARANCE = 200;
/* a side is looked at every so many units, this far each side of it */
const STRETCH = 100;
const BESIDE = 10;
/* ground this near a side's own height is level with it: a slope climbs up to 17 in BESIDE */
const SEAM_STEP = 20;
/* a creature's own height is up to this far under its ground: a slope, a place sunk in the floor */
const STEP = 60;
/** The index's cells along the ground's longer side. */
const INDEX_CELLS = 48;

const tenth = (n: number): number => Math.round(n * 10) / 10;

/** The ground's height at a spot, or null outside the triangle (or on one that stands upright). */
export function heightAt([a, b, c]: Triangle, x: number, z: number): number | null {
    const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (area === 0) return null;
    const p = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area;
    const q = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
    const r = 1 - p - q;
    return p < 0 || q < 0 || r < 0 ? null : p * a.y + q * b.y + r * c.y;
}

/** Finds the heights of the ground at a spot without reading every triangle: an island holds
 * thousands. */
export function groundHeights(ground: readonly Triangle[]): (x: number, z: number) => number[] {
    let [xMin, xMax, zMin, zMax] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const t of ground)
        for (const p of t) {
            xMin = Math.min(xMin, p.x);
            xMax = Math.max(xMax, p.x);
            zMin = Math.min(zMin, p.z);
            zMax = Math.max(zMax, p.z);
        }
    const cell = Math.max(1, xMax - xMin, zMax - zMin) / INDEX_CELLS;
    const column = (x: number): number => Math.floor((x - xMin) / cell);
    const row = (z: number): number => Math.floor((z - zMin) / cell);
    /* a spot on the far edge falls in a cell of its own */
    const across = INDEX_CELLS + 1;
    const cells: Triangle[][] = Array.from({ length: across * across }, () => []);
    for (const t of ground) {
        const [a, b, c] = t;
        for (let i = column(Math.min(a.x, b.x, c.x)); i <= column(Math.max(a.x, b.x, c.x)); i++)
            for (let j = row(Math.min(a.z, b.z, c.z)); j <= row(Math.max(a.z, b.z, c.z)); j++) cells[i * across + j]?.push(t);
    }
    return (x, z) => {
        const heights: number[] = [];
        if (x < xMin || x > xMax || z < zMin || z > zMax) return heights;
        for (const t of cells[column(x) * across + row(z)] ?? []) {
            const h = heightAt(t, x, z);
            if (h !== null) heights.push(h);
        }
        return heights;
    };
}

/** Creatures' pins on the ground under them: a ChuChu waits in the ceiling and a Keese flies, but
 * Link meets them on the ground he can climb to, which the directions' "Higher" and "Lower" are
 * about. One placed under the ground comes up through it. A pin with no ground at its spot, and
 * every other pin, keeps the disc's height: a chest on a platform an actor makes is up there. */
export function onGround(ground: readonly Triangle[], pins: readonly MapLandmark[]): MapLandmark[] {
    const heights = groundHeights(ground);
    return pins.map(p => {
        if (p.kind !== 'enemy' && p.kind !== 'npc') return p;
        const [x, y, z] = p.world;
        const spots = heights(x, z).sort((h, k) => k - h);
        const height = spots.find(h => h <= y + STEP) ?? spots.at(-1);
        return height === undefined ? p : { ...p, world: [x, tenth(height), z] };
    });
}

/** The sides only one triangle has. Corners are matched to the unit:
 * the collision writes some twice, a hair apart. */
export function groundEdges(ground: readonly Triangle[]): GroundEdge[] {
    const ids = new Map<string, number>();
    const idOf = (p: Vec3): number => {
        const key = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`;
        const id = ids.get(key) ?? ids.size;
        ids.set(key, id);
        return id;
    };
    /* more ids than corners there can be, so a pair of them is one number */
    const most = ground.length * 3;
    const seen = new Set<string>();
    const sides = new Map<number, { edge: GroundEdge; count: number }>();
    for (const [a, b, c] of ground) {
        const [i, j, k] = [idOf(a), idOf(b), idOf(c)];
        /* a triangle stored twice would share every side with itself */
        const corners = [i, j, k].sort((m, n) => m - n).join();
        if (seen.has(corners)) continue;
        seen.add(corners);
        for (const [from, to, edge] of [[i, j, [a, b]], [j, k, [b, c]], [k, i, [c, a]]] satisfies [number, number, GroundEdge][]) {
            const key = Math.min(from, to) * most + Math.max(from, to);
            const held = sides.get(key);
            if (held) held.count += 1;
            else sides.set(key, { edge, count: 1 });
        }
    }
    return [...sides.values()].filter(s => s.count === 1).map(s => s.edge);
}

export interface GroundLines {
    /** Where the ground ends: at a wall, a ledge or a drop. */
    readonly edges: GroundEdge[];
    /** Those of them that run over other ground: a bridge's, or a ledge's that hangs over. */
    readonly bridges: GroundEdge[];
}

/** The lines the ground has, from the sides only one triangle has, a stretch at a time. A stretch
 * with ground at its own height on both sides is a seam (a long side against two shorter ones, two
 * rooms' floors meeting), no line at all; one with other ground below on both sides is a bridge's.
 * A plain drop has it on one side only, and the greys show that by themselves. */
export function groundLines(ground: readonly Triangle[], sides: readonly GroundEdge[]): GroundLines {
    const heights = groundHeights(ground);
    const edges: GroundEdge[] = [];
    const bridges: GroundEdge[] = [];
    for (const [a, b] of sides) {
        const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
        const length = Math.hypot(dx, dz);
        if (length === 0) continue;
        const parts = Math.ceil(length / STRETCH);
        const along = (share: number): Vec3 => ({ x: a.x + share * dx, y: a.y + share * dy, z: a.z + share * dz });
        const [ox, oz] = [(-dz / length) * BESIDE, (dx / length) * BESIDE];
        const kindAt = (i: number): 'seam' | 'bridge' | 'edge' => {
            const { x, y, z } = along((i + 0.5) / parts);
            const [left, right] = [heights(x + ox, z + oz), heights(x - ox, z - oz)];
            const level = (h: number): boolean => Math.abs(h - y) <= SEAM_STEP;
            if (left.some(level) && right.some(level)) return 'seam';
            const below = (h: number): boolean => y - h >= BRIDGE_CLEARANCE;
            return left.some(below) && right.some(below) ? 'bridge' : 'edge';
        };
        /* stretches of a kind next to each other are one line */
        const kinds = Array.from({ length: parts }, (_, i) => kindAt(i));
        const lines = (isLine: (kind: string) => boolean, out: GroundEdge[]): void => {
            let from = 0;
            for (let i = 0; i <= parts; i++) {
                const kind = kinds[i];
                if (kind !== undefined && isLine(kind)) continue;
                if (i > from) out.push([along(from / parts), along(i / parts)]);
                from = i + 1;
            }
        };
        lines(kind => kind !== 'seam', edges);
        lines(kind => kind === 'bridge', bridges);
    }
    return { edges, bridges };
}

/** A map's layers with its ground's fills and edges marked, lines added, and its heights. `under`
 * is what lies under the ground (water, lava): it's drawn as it is, whoever draws the ground. */
export function shadeGround(
    a: Affine,
    ground: readonly Triangle[],
    { under, flat }: { under: readonly FloorplanLayer[]; flat: readonly FloorplanLayer[] },
): Pick<FloorplanDrawingOutput, 'layers' | 'heights'> {
    if (ground.length === 0) return { layers: [...under, ...flat] };
    const at = (p: Vec3): [number, number] => [a.scale * p.x + a.tx, a.scale * p.z + a.ty];
    const line = (stroke: string, strokeWidth: number, edges: readonly GroundEdge[]): FloorplanLayer[] =>
        edges.length
            ? [{ stroke, strokeWidth, lineCap: 'round', paths: [edges.map(([p, q]) => `M${at(p).map(tenth).join(' ')}L${at(q).map(tenth).join(' ')}`).join('')] }]
            : [];
    const { edges, bridges } = groundLines(ground, groundEdges(ground));
    return {
        layers: [
            ...under,
            ...line(GROUND_OUTLINE, GROUND_OUTLINE_WIDTH, edges),
            ...flat.map((l): FloorplanLayer => ({ ...l, ground: true })),
            ...line(BRIDGE_OUTLINE, BRIDGE_OUTLINE_WIDTH, bridges),
        ],
        heights: {
            data: encodeHeights({
                triangles: ground.map(t => t.flatMap(p => [...at(p), p.y])),
                walls: edges.map(([p, q]) => [...at(p), ...at(q), Math.min(p.y, q.y), Math.max(p.y, q.y)]),
            }),
            reach: REACH,
        },
    };
}
