/*! Derived from doldecomp/sms (CC0-1.0): what each kind of collision is (include/Map/MapData.hpp) and how the hotel shows one floor at a time (TMapWarp::watchToWarp) */
import { guardNotNull, type AssetOutput, type FloorplanDrawingOutput, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { RarcFiles } from '../../gamecube/rarc.js';
import { affineMatrix, filledShapes, type Affine, type Extent } from '../../wind-waker/tools/drawing.js';
import type { Vec3 } from '../../wind-waker/tools/dzb.js';
import { heightAt, shadeGround } from '../../wind-waker/tools/heights.js';
import { buildMesh } from '../../wind-waker/tools/mesh.js';
import { cellLoops, gridSize, trianglesToCells, type Triangle } from '../../wind-waker/tools/raster.js';
import { renderLayer, textureCache } from '../../wind-waker/tools/render.js';
import type { Scenery, SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { flagSet, visitedFlag } from '../flags.js';
import { isWayIn, type Place } from '../stages.js';
import { parseCol, type ColTriangle } from './col.js';
import { floorsOf, type Floor } from './floors.js';
import { placePins } from './pins.js';
import { thingsIn } from './things.js';
import { floorWays } from './ways.js';
import { outside, placedCollision, placedThings, SEA_MODEL, stageScenery, type ModelTables, type PlacedThing } from './scenery.js';

/*
 * A place's map: what its stage looks like from straight above, the ground Mario can stand on from
 * its collision, and its pins, all in the game's own coordinates.
 */

const COLLISION = 'map/map.col';
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;
const HYSTERESIS_MS = 500;
const CELLS_ACROSS = 200;
const MIN_SPAN = 3000;
/* On a page this wide a texture is a few pixels across, so it is baked smaller: baking is most of a map's time. */
const WIDE_PAGE = 15_000;
const WIDE_SIDE = 64;
/* well apart from the page's own dark blue: half of most places is sea */
const WATER = { fill: '#2b7f9e', edge: '#7fc9dd' } as const;
/* water that hurts */
const HARM = { fill: '#6b3420', edge: '#c9683a' } as const;
const GROUND = { fill: '#8d6b3f', edge: '#f2dca4' } as const;
const RENDER = { format: 'webp', quality: 88 } as const;
/* the mesh's atlas is seen turned and shrunk, so it may be smaller than the picture from above */
const ATLAS = { format: 'webp', quality: 80 } as const;

/* the kinds of ground a stage's collision marks: the two top bits only say how it is lit and seen */
const KIND_BITS = 0x3fff;
const isWater = (kind: number): boolean => kind >= 0x100 && kind <= 0x105;
const HURTS: ReadonlySet<number> = new Set([0x101, 0x103]);
const DEATH_PLANE = 0x800;
/* the shell of the passages under a place */
const PASSAGE = 0x106;
/* nothing to stand on: a way out, the edge of the world, a fall that ends a life */
const NO_GROUND: ReadonlySet<number> = new Set([0x202, 0x600, 0x800, 0x801]);
/* steeper than this slides Mario off */
const MIN_UP = 0.5;
/* water this little over the ground is a puddle to wade in */
const WADE = 80;

const upOf = ({ a, b, c }: ColTriangle): number => {
    const [ux, uy, uz, vx, vy, vz] = [b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
    const length = Math.hypot(n[0], n[1], n[2]);
    return length === 0 ? 0 : n[1] / length;
};
const corners = (t: ColTriangle): Triangle => [t.a, t.b, t.c];
const middle = ([a, b, c]: Triangle): Vec3 => ({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 });

export interface Surfaces {
    /** what Mario can stand on, dry or barely wet */
    readonly ground: Triangle[];
    /** the ground under water */
    readonly bed: Triangle[];
    readonly water: Triangle[];
    /** water that hurts */
    readonly harm: Triangle[];
}

const SEA_REACH = 500_000;
/* the sea is a model with no collision: it lies at height 0 all round */
const SEA: readonly Triangle[] = [
    [{ x: -SEA_REACH, y: 0, z: -SEA_REACH }, { x: SEA_REACH, y: 0, z: -SEA_REACH }, { x: SEA_REACH, y: 0, z: SEA_REACH }],
    [{ x: -SEA_REACH, y: 0, z: -SEA_REACH }, { x: SEA_REACH, y: 0, z: SEA_REACH }, { x: -SEA_REACH, y: 0, z: SEA_REACH }],
];

export function surfacesOf(tris: readonly ColTriangle[], hasSea: boolean): Surfaces {
    const water: Triangle[] = hasSea ? [...SEA] : [];
    const harm: Triangle[] = [];
    const deaths: Triangle[] = [];
    const stood: Triangle[] = [];
    for (const t of tris) {
        const kind = t.kind & KIND_BITS;
        if (isWater(kind)) (HURTS.has(kind) ? harm : water).push(corners(t));
        else if (kind === DEATH_PLANE) deaths.push(corners(t));
        else if (!NO_GROUND.has(kind) && upOf(t) >= MIN_UP && !(hasSea && isSeaLevel(t))) stood.push(corners(t));
    }
    const under = (sheets: readonly Triangle[], m: Vec3, by: number): boolean => sheets.some(w => (heightAt(w, m.x, m.z) ?? -Infinity) > m.y + by);
    const ground: Triangle[] = [];
    const bed: Triangle[] = [];
    for (const t of stood) {
        const m = middle(t);
        /* nobody gets under a height that ends a life */
        if (under(deaths, m, 0)) continue;
        (under(water, m, WADE) || under(harm, m, WADE) ? bed : ground).push(t);
    }
    /* a place under water all through: its bed is its ground */
    return ground.length * 20 < bed.length ? { ground: bed, bed: [], water: [], harm } : { ground, bed, water, harm };
}

/* a flat sheet at the sea's own height is the sea, given something to stop things at */
const isSeaLevel = ({ a, b, c }: ColTriangle): boolean => a.y === 0 && b.y === 0 && c.y === 0;

const extentOf = (points: Iterable<Vec3>): Extent => {
    const e = { xMin: Infinity, xMax: -Infinity, zMin: Infinity, zMax: -Infinity };
    for (const p of points) {
        e.xMin = Math.min(e.xMin, p.x);
        e.xMax = Math.max(e.xMax, p.x);
        e.zMin = Math.min(e.zMin, p.z);
        e.zMax = Math.max(e.zMax, p.z);
    }
    return e;
};
const size = (e: Extent): number => Math.max(e.xMax - e.xMin, e.zMax - e.zMin);

/* what shows how far a place goes: things to find, people, boxes, where Mario starts */
const MARKS_THE_PLACE = /^(Coin|Shine|NPC|Nozzle|EggYoshi|Mario$|MapObjChangeStage)/;
const AROUND = 0.04;
const OFF_THE_GROUND = 0.1;

/** The page: round everything the place holds, no further than its ground; all the ground where it holds little. */
export function frameOf(place: Place, things: readonly PlacedThing[], { ground, bed }: Surfaces): Extent {
    const all = extentOf((ground.length ? ground : bed).flat());
    const stood = things.filter(t => MARKS_THE_PLACE.test(t.node.type) && t.at.at.some(n => n !== 0)).map(t => ({ x: t.at.at[0], y: t.at.at[1], z: t.at.at[2] }));
    const found = extentOf(stood);
    if (place.small || stood.length < 3) {
        const edge = AROUND * size(all);
        return { xMin: all.xMin - edge, xMax: all.xMax + edge, zMin: all.zMin - edge, zMax: all.zMax + edge };
    }
    const pad = place.margin ?? AROUND * size(found) + 300;
    /* a coin may lie in the sea, a little off the last of the ground */
    const off = OFF_THE_GROUND * size(all);
    const page = { xMin: Math.max(found.xMin - pad, all.xMin - off), xMax: Math.min(found.xMax + pad, all.xMax + off), zMin: Math.max(found.zMin - pad, all.zMin - off), zMax: Math.min(found.zMax + pad, all.zMax + off) };
    return page.xMin < page.xMax && page.zMin < page.zMax ? page : all;
}

/** A triangle cut at the page's edges, as the triangles left: a sheet of sea runs far past them. */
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
    if (Math.min(t[0].x, t[1].x, t[2].x) >= xMin && Math.max(t[0].x, t[1].x, t[2].x) <= xMax && Math.min(t[0].z, t[1].z, t[2].z) >= zMin && Math.max(t[0].z, t[1].z, t[2].z) <= zMax) return [t];
    const left = cut(cut(cut(cut(t, p => p.x - xMin), p => xMax - p.x), p => p.z - zMin), p => zMax - p.z);
    const [first] = left;
    return first ? left.slice(2).map((p, i): Triangle => [first, left[i + 1] ?? first, p]) : [];
}

const CANVAS_W = 1000;
/* a page longer than this shows more of what is round it: a strip would be a thread on a phone, or on an iPad */
const LONGEST = 1.8;

/** A place's own canvas: its page, edge to edge, as wide or as tall as the page is. */
interface Canvas {
    readonly page: Extent;
    readonly affine: Affine;
    readonly viewBox: readonly [number, number];
}

const PIN_ROOM = 0.03;

/** The page, let out where a pin would fall off it: a coin in the open sea lies past all ground. */
export function holdingPins(page: Extent, pins: readonly MapLandmark[]): Extent {
    if (!pins.length) return page;
    const held = extentOf(pins.map(({ world: [x, y, z] }) => ({ x, y, z })));
    const room = PIN_ROOM * size(page);
    return { xMin: Math.min(page.xMin, held.xMin - room), xMax: Math.max(page.xMax, held.xMax + room), zMin: Math.min(page.zMin, held.zMin - room), zMax: Math.max(page.zMax, held.zMax + room) };
}

const widened = (from: number, to: number, least: number): [number, number] => (to - from >= least ? [from, to] : [(from + to - least) / 2, (from + to + least) / 2]);
const rounded = (n: number, places: number): number => Number(n.toFixed(places));

export function canvasOf(page: Extent): Canvas {
    const [across, down] = [Math.max(page.xMax - page.xMin, MIN_SPAN), Math.max(page.zMax - page.zMin, MIN_SPAN)];
    const [xMin, xMax] = widened(page.xMin, page.xMax, Math.max(across, down / LONGEST));
    const [zMin, zMax] = widened(page.zMin, page.zMax, Math.max(down, across / LONGEST));
    const scale = CANVAS_W / (xMax - xMin);
    return {
        page: { xMin, xMax, zMin, zMax },
        affine: { scale: rounded(scale, 7), tx: rounded(-xMin * scale, 2), ty: rounded(-zMin * scale, 2) },
        viewBox: [CANVAS_W, Math.round((zMax - zMin) * scale)],
    };
}

/* three points apart, for the app to find the way from the world to the page */
const calibration = ({ page }: Canvas, y: number): MapLandmark[] =>
    ([[0.25, 0.25], [0.75, 0.25], [0.5, 0.75]] as const).map(([u, v], i) => ({
        id: `ref_${i}`,
        label: `Reference ${i + 1}`,
        world: [rounded(page.xMin + u * (page.xMax - page.xMin), 1), rounded(y, 1), rounded(page.zMin + v * (page.zMax - page.zMin), 1)],
        kind: 'calibration',
        spoilerFree: false,
    }));

function outline({ affine, page, viewBox: [width, height] }: Canvas, { ground, bed, water, harm }: Surfaces): FloorplanDrawingOutput {
    const g = gridSize(page.xMax - page.xMin, page.zMax - page.zMin, CELLS_ACROSS);
    const cut = (tris: readonly Triangle[]): Triangle[] => tris.flatMap(t => onPageOnly(t, page));
    const shape = (tris: readonly Triangle[]) => cellLoops(trianglesToCells(cut(tris), g), g);
    const stood = cut(ground);
    return {
        width,
        height,
        ...shadeGround(affine, stood, {
            under: [...filledShapes(affine, [shape([...bed, ...water])], WATER.fill, WATER.edge), ...filledShapes(affine, [shape(harm)], HARM.fill, HARM.edge)],
            flat: filledShapes(affine, [shape(stood)], GROUND.fill, GROUND.edge),
        }),
    };
}

const middleY = ([a, b, c]: Triangle): number => (a.y + b.y + c.y) / 3;
const inFloor = (f: Floor, y: number): boolean => y >= f.from && y < f.to;
/* a floor's own triangles before its water is laid: a pool upstairs floods nothing under it */
function onFloor(tris: readonly ColTriangle[], f: Floor): ColTriangle[] {
    const on = tris.filter(t => inFloor(f, middleY(corners(t))));
    if (!f.passages) return on;
    const walls = tris.filter(t => (t.kind & KIND_BITS) === PASSAGE).map(corners);
    return on.filter(t => {
        const m = middle(corners(t));
        return (t.kind & KIND_BITS) === PASSAGE || walls.some(w => heightAt(w, m.x, m.z) !== null);
    });
}

const sceneryUnder = (scenery: Scenery, top: number): Scenery => (top === Infinity ? scenery : { ...scenery, triangles: scenery.triangles.filter(t => Math.max(t.v[0].y, t.v[1].y, t.v[2].y) <= top) });
/* the tilted map can't add light to what is under a surface, so it mixes it in */
const forMesh = (scenery: Scenery): Scenery => ({ ...scenery, triangles: scenery.triangles.map((t): SceneTriangle => (t.blend ? { ...t, blend: undefined } : t)) });

/* finite, as the map's own file has to be */
const FAR = 1_000_000;

/** A floor seen from above, and the same scenery for the tilted map. */
function pictures(id: string, scenery: Scenery, texture: (key: string) => TimgTexture, { affine, viewBox }: Canvas, only: readonly Triangle[]): AssetOutput[] {
    const frame = { affine: affineMatrix(affine), viewBox };
    const mesh = buildMesh(forMesh(scenery), frame, texture);
    const picture = renderLayer(scenery, frame, texture, only);
    return [
        ...(mesh ? ([{ kind: 'image', id, purpose: 'atlas', encoding: ATLAS, ...mesh.atlas }, { kind: 'mesh', id, data: mesh.mesh, atlas: id }] as const) : []),
        ...(picture ? ([{ kind: 'image', id, purpose: 'map', encoding: RENDER, ...picture }] as const) : []),
    ];
}

export interface PlaceFiles {
    readonly place: Place;
    /** the files of the episode drawn */
    readonly drawn: RarcFiles;
    /** what each episode places */
    readonly episodes: ReadonlyMap<number, readonly PlacedThing[]>;
    readonly tables: ModelTables;
}

export function buildPlace({ place, drawn, episodes, tables }: PlaceFiles): AssetOutput[] {
    const col = drawn.get(COLLISION);
    guardNotNull(col, () => `${place.id} has no collision`);
    const things = placedThings(drawn);
    const shape = [...parseCol(col), ...placedCollision(things, drawn, tables)];
    const hasSea = drawn.has(SEA_MODEL);
    const floors = floorsOf(place);
    const pins = [...placePins(place, episodes), ...floorWays(place, floors, things, shape)];
    const used = thingsIn(episodes);
    const canvas = canvasOf(holdingPins(frameOf(place, [...episodes.values()].flat(), surfacesOf(shape, hasSea)), pins));
    const { affine, viewBox } = canvas;
    const layers: MapLayer[] = [];
    /* floors that show the same parts share one scenery: its textures are most of the work */
    const seen = new Map<(part: string) => boolean, { scenery: Scenery; texture: (key: string) => TimgTexture }>();
    const sceneryOf = (draws: (part: string) => boolean) => {
        const known = seen.get(draws);
        if (known) return known;
        const scenery = stageScenery(place.id, drawn, tables, draws, size(canvas.page) > WIDE_PAGE ? WIDE_SIDE : undefined);
        const made = { scenery, texture: textureCache(scenery) };
        seen.set(draws, made);
        return made;
    };
    const out: AssetOutput[] = [];
    floors.forEach((floor, i) => {
        const id = floors.length === 1 ? place.id : `${place.id}.${floor.id}`;
        const on = surfacesOf(onFloor(shape, floor), hasSea && !floor.passages);
        if (!floor.passages) {
            const { scenery, texture } = sceneryOf(floor.draws ?? outside);
            /* spread-ok: three outputs at most */
            out.push(...pictures(id, sceneryUnder(scenery, floor.cut), texture, canvas, floor.roofed ? [...on.ground, ...on.bed] : []));
        }
        out.push({ kind: 'floorplan', id, drawing: outline(canvas, on) });
        const mine: MapLandmark[] = pins.filter(p => inFloor(floor, p.world[1]) && onPage(canvas, p));
        const yRange: [number, number] = [Math.max(floor.from, -FAR), Math.min(floor.to, FAR)];
        layers.push({
            id,
            name: floor.name ? `${place.name}: ${floor.name}` : place.name,
            priority: i + 1,
            rooms: [0],
            ...(floors.length === 1 ? {} : { yRange }),
            svg: `maps/${id}.svg`,
            affine: affineMatrix(affine),
            headingOffsetDeg: HEADING_OFFSET_DEG,
            headingSign: HEADING_SIGN,
            things: used.filter(t => inFloor(floor, t.world[1])),
            landmarks: [...calibration(canvas, on.ground[0]?.[0].y ?? 0), ...mine.map(p => (p.area === undefined ? { ...p, area: place.id } : p))],
        });
    });
    return [{ kind: 'location', id: place.id, location: { name: place.name, ...(isWayIn(place) ? { reachedWhen: flagSet(visitedFlag(place.area)) } : {}), map: { viewBox: [viewBox[0], viewBox[1]], hysteresisMs: HYSTERESIS_MS, layers } } }, ...out];
}

const onPage = ({ page }: Canvas, { world: [x, , z] }: MapLandmark): boolean => x >= page.xMin && x <= page.xMax && z >= page.zMin && z <= page.zMax;
