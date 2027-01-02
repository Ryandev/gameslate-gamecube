/*! Derived from projectPiki/pikmin (CC0-1.0): what a surface is made of (MapCode) */
import { encodeHeights, type AssetOutput, type Condition, type FloorplanDrawingOutput, type FloorplanLayer, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { affineMatrix, filledShapes, linesPath, type Affine, type Extent } from '../../wind-waker/tools/drawing.js';
import type { Vec3 } from '../../wind-waker/tools/dzb.js';
import { groundEdges, groundLines, GROUND_OUTLINE, type GroundEdge } from '../../wind-waker/tools/heights.js';
import { buildMesh } from '../../wind-waker/tools/mesh.js';
import { cellLoops, gridSize, trianglesToCells, type Triangle } from '../../wind-waker/tools/raster.js';
import { renderLayer, textureCache } from '../../wind-waker/tools/render.js';
import type { Scenery, SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { hasBeen } from '../flags.js';
import type { Area } from '../stages.js';
import { SURFACE, type CollisionTriangle, type ModModel } from './mod.js';
import { modScenery } from './scenery.js';

/*
 * An area's map: its own level from straight above, the ground of its collision, and its pins, all
 * in the game's own coordinates.
 */

const CANVAS_W = 1000;
/* a page longer than this shows more of what is round it: a strip would be a thread on a phone */
const LONGEST = 1.8;
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;
const HYSTERESIS_MS = 500;
const CELLS_ACROSS = 220;
/* steeper than this nobody stands on */
const MIN_UP = 0.5;
/* room round the last path, and round a pin, as a share of the page */
const AROUND = 0.06;
/* well apart from the page's own dark: only blue Pikmin cross it */
const WATER = { fill: '#2b7f9e', edge: '#7fc9dd' } as const;
const GROUND = { fill: '#8d6b3f', edge: '#f2dca4' } as const;
const RENDER = { format: 'webp', quality: 88 } as const;
/* the mesh's atlas is seen turned and shrunk, so it may be smaller than the picture from above */
const ATLAS = { format: 'webp', quality: 80 } as const;
const OUTLINE_WIDTH = 3;
/* the lines round the ground are found with steps and gaps measured for someone 125 units tall; the captain is 21 */
const TALLER = 6;
/* a height where the shading of ground above and below the captain is at its most */
const REACH = 300;
const FAR_BELOW = 100;
/* the share of a level's ground that may lie deeper still: a sheet that catches what falls out of it */
const CATCHES = 0.01;

const corners = ({ a, b, c }: CollisionTriangle): Triangle => [a, b, c];

export interface Ground {
    readonly dry: Triangle[];
    /** under water, where only blue Pikmin live */
    readonly wet: Triangle[];
    /** the height under which nothing is of the area any more */
    readonly floor: number;
}

const top = ({ a, b, c }: CollisionTriangle): number => Math.max(a.y, b.y, c.y);

export function groundOf(collision: readonly CollisionTriangle[]): Ground {
    const stood = collision.filter(t => t.up >= MIN_UP && t.surface !== SURFACE.HOLE);
    const heights = stood.map(top).sort((a, b) => a - b);
    const floor = (heights[Math.floor(heights.length * CATCHES)] ?? 0) - FAR_BELOW;
    const on = stood.filter(t => top(t) > floor);
    return { dry: on.filter(t => t.surface !== SURFACE.WATER).map(corners), wet: on.filter(t => t.surface === SURFACE.WATER).map(corners), floor };
}

/** The page: round every path and pin. The level's ground runs on far past where anyone walks. */
export function pageOf(spots: readonly (readonly [number, number])[]): Extent {
    const e = { xMin: Infinity, xMax: -Infinity, zMin: Infinity, zMax: -Infinity };
    for (const [x, z] of spots) {
        e.xMin = Math.min(e.xMin, x);
        e.xMax = Math.max(e.xMax, x);
        e.zMin = Math.min(e.zMin, z);
        e.zMax = Math.max(e.zMax, z);
    }
    const room = AROUND * Math.max(e.xMax - e.xMin, e.zMax - e.zMin);
    return { xMin: e.xMin - room, xMax: e.xMax + room, zMin: e.zMin - room, zMax: e.zMax + room };
}

export interface Canvas {
    readonly page: Extent;
    readonly affine: Affine;
    readonly viewBox: readonly [number, number];
}

const widened = (from: number, to: number, least: number): [number, number] => (to - from >= least ? [from, to] : [(from + to - least) / 2, (from + to + least) / 2]);
const rounded = (n: number, places: number): number => Number(n.toFixed(places));

export function canvasOf(page: Extent): Canvas {
    const [across, down] = [page.xMax - page.xMin, page.zMax - page.zMin];
    const [xMin, xMax] = widened(page.xMin, page.xMax, down / LONGEST);
    const [zMin, zMax] = widened(page.zMin, page.zMax, across / LONGEST);
    const scale = CANVAS_W / (xMax - xMin);
    return { page: { xMin, xMax, zMin, zMax }, affine: { scale: rounded(scale, 7), tx: rounded(-xMin * scale, 2), ty: rounded(-zMin * scale, 2) }, viewBox: [CANVAS_W, Math.round((zMax - zMin) * scale)] };
}

/** A triangle cut at the page's edges, as the triangles left. */
export function onPageOnly(t: Triangle, { xMin, xMax, zMin, zMax }: Extent): Triangle[] {
    const cut = (points: readonly Vec3[], over: (p: Vec3) => number): Vec3[] =>
        points.flatMap((p, i) => {
            const q = points[(i + 1) % points.length] ?? p;
            const [dp, dq] = [over(p), over(q)];
            const kept = dp >= 0 ? [p] : [];
            if (dp >= 0 === dq >= 0) return kept;
            const k = dp / (dp - dq);
            return [...kept, { x: p.x + k * (q.x - p.x), y: p.y + k * (q.y - p.y), z: p.z + k * (q.z - p.z) }];
        });
    const left = cut(cut(cut(cut(t, p => p.x - xMin), p => xMax - p.x), p => p.z - zMin), p => zMax - p.z);
    const [first] = left;
    return first ? left.slice(2).map((p, i): Triangle => [first, left[i + 1] ?? first, p]) : [];
}

const grown = (p: Vec3): Vec3 => ({ x: p.x * TALLER, y: p.y * TALLER, z: p.z * TALLER });
const shrunk = ([a, b]: GroundEdge): GroundEdge => [
    { x: a.x / TALLER, y: a.y / TALLER, z: a.z / TALLER },
    { x: b.x / TALLER, y: b.y / TALLER, z: b.z / TALLER },
];

/** Where the ground ends: at a wall, a ledge or a drop. */
function edgesOf(ground: readonly Triangle[]): GroundEdge[] {
    const tall = ground.map(([a, b, c]): Triangle => [grown(a), grown(b), grown(c)]);
    return groundLines(tall, groundEdges(tall)).edges.map(shrunk);
}

export function outline({ affine, page, viewBox: [width, height] }: Canvas, { dry, wet }: Ground): FloorplanDrawingOutput {
    const g = gridSize(page.xMax - page.xMin, page.zMax - page.zMin, CELLS_ACROSS);
    const cut = (tris: readonly Triangle[]): Triangle[] => tris.flatMap(t => onPageOnly(t, page));
    const shape = (tris: readonly Triangle[]) => cellLoops(trianglesToCells(tris, g), g);
    const [land, water] = [cut(dry), cut(wet)];
    const all = [...land, ...water];
    const edges = edgesOf(all);
    const at = (p: Vec3): [number, number] => [affine.scale * p.x + affine.tx, affine.scale * p.z + affine.ty];
    return {
        width,
        height,
        layers: [
            ...filledShapes(affine, [shape(water)], WATER.fill, WATER.edge),
            { stroke: GROUND_OUTLINE, strokeWidth: OUTLINE_WIDTH, lineCap: 'round', paths: [linesPath(affine, edges.map(([a, b]) => [[a.x, a.z], [b.x, b.z]]))] },
            ...filledShapes(affine, [shape(land)], GROUND.fill, GROUND.edge).map((l): FloorplanLayer => ({ ...l, ground: true })),
        ],
        heights: {
            data: encodeHeights({
                triangles: land.map(t => t.flatMap(p => [...at(p), p.y])),
                walls: edges.map(([p, q]) => [...at(p), ...at(q), Math.min(p.y, q.y), Math.max(p.y, q.y)]),
            }),
            reach: REACH,
        },
    };
}

/**
 * The scenery without what is far below any ground: a dome of sky or rock all round, seen past the
 * level's edge. The highest comes first, so that what it covers is passed over and not worked out.
 */
export function fromAbove(scenery: Scenery, { floor }: Ground): Scenery {
    const highest = ({ v: [a, b, c] }: SceneTriangle): number => Math.max(a.y, b.y, c.y);
    const kept = scenery.triangles.filter(t => highest(t) > floor).sort((s, t) => highest(t) - highest(s));
    return { ...scenery, triangles: kept };
}

/* three points apart, for the app to find the way from the world to the page */
const calibration = ({ page }: Canvas): MapLandmark[] =>
    ([[0.25, 0.25], [0.75, 0.25], [0.5, 0.75]] as const).map(([u, v], i) => ({
        id: `ref_${i}`,
        label: `Reference ${i + 1}`,
        world: [rounded(page.xMin + u * (page.xMax - page.xMin), 1), 0, rounded(page.zMin + v * (page.zMax - page.zMin), 1)],
        kind: 'calibration',
        spoilerFree: false,
    }));

export interface AreaFiles {
    readonly area: Area;
    readonly model: ModModel;
    readonly waypoints: readonly (readonly [number, number])[];
    readonly pins: readonly MapLandmark[];
}

/** What a map is made of, whichever of the two games it is from. */
export interface AreaMap {
    readonly id: string;
    readonly name: string;
    readonly reachedWhen: Condition;
    readonly canvas: Canvas;
    readonly ground: Ground;
    readonly scenery: Scenery;
    readonly pins: readonly MapLandmark[];
    /** what there is to use, for the chat */
    readonly things?: MapLayer['things'];
}

export function mapOf({ id, name, reachedWhen, canvas, ground, scenery, pins, things }: AreaMap): AssetOutput[] {
    const { affine, viewBox } = canvas;
    const texture = textureCache(scenery);
    const frame = { affine: affineMatrix(affine), viewBox };
    const mesh = buildMesh(scenery, frame, texture);
    const picture = renderLayer(scenery, frame, texture, []);
    return [
        {
            kind: 'location',
            id,
            location: {
                name,
                reachedWhen,
                map: {
                    viewBox: [viewBox[0], viewBox[1]],
                    hysteresisMs: HYSTERESIS_MS,
                    layers: [{ id, name, priority: 1, rooms: [0], svg: `maps/${id}.svg`, affine: affineMatrix(affine), headingOffsetDeg: HEADING_OFFSET_DEG, headingSign: HEADING_SIGN, landmarks: [...calibration(canvas), ...pins], ...(things ? { things } : {}) }],
                },
            },
        },
        ...(mesh ? ([{ kind: 'image', id, purpose: 'atlas', encoding: ATLAS, ...mesh.atlas }, { kind: 'mesh', id, data: mesh.mesh, atlas: id }] as const) : []),
        ...(picture ? ([{ kind: 'image', id, purpose: 'map', encoding: RENDER, ...picture }] as const) : []),
        { kind: 'floorplan', id, drawing: outline(canvas, ground) },
    ];
}

export function buildArea({ area: { id, name }, model, waypoints, pins }: AreaFiles): AssetOutput[] {
    const canvas = canvasOf(pageOf([...waypoints, ...pins.map((p): [number, number] => [p.world[0], p.world[2]])]));
    const ground = groundOf(model.collision);
    return mapOf({ id, name, reachedWhen: hasBeen(id), canvas, ground, scenery: fromAbove(modScenery(id, model), ground), pins });
}
