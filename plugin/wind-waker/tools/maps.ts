/*! Derived from zeldaret/tww (CC0-1.0): the Great Sea's sector grid (dComIfGd_getMeshSceneList) and surface (daSea_packet_c::BASE_HEIGHT) */
import type { FloorplanDrawing, LocationMeta, MapLandmark, MapLayer } from '@gameslate/sdk';
import { ATTRIBUTE, EXIT_SPECIAL_FIRST, isGround, type CollisionTri, type Vec3 } from './dzb.js';
import type { ExitDestination } from './dzx.js';
import {
    affineMatrix,
    calibration,
    COLOURS,
    computeAffine,
    drawing,
    filledShapes,
    linesPath,
    VIEW_H,
    VIEW_W,
    type Affine,
    type Extent,
} from './drawing.js';
import { cellLoops, gridSize, trianglesToCells, type Loop, type Triangle } from './raster.js';

/*
 * The Wind Waker's maps, from its collision: a stage's rooms drawn together (each room's ground
 * outlined), a Great Sea sector's island with the sea chart beside it, and the whole chart.
 */

/** One room's collision and its exits' destinations (the room's SCLS list). */
export interface RoomData {
    readonly room: number;
    readonly tris: readonly CollisionTri[];
    readonly exits: readonly ExitDestination[];
}

export interface BuiltMap {
    location: LocationMeta;
    floorplans: Array<{ id: string; drawing: FloorplanDrawing }>;
}

/* Zelda's yaw 0 faces +z, which the map draws downward, and turns towards +x (right) */
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;
const HYSTERESIS_MS = 500;
/** Grid cells along a map's longer side. */
const CELLS_ACROSS = 160;
/** The smallest span a room map frames, in world units (a corridor still gets room around it). */
const ROOM_MIN_SPAN = 1500;
/** The Great Sea: 7 × 7 sectors of 100000 units, centred on 0 (dComIfGd_getMeshSceneList). */
export const SEA_SECTORS = 7;
export const SECTOR_SPAN = 100_000;
export const SEA_HALF = (SEA_SECTORS * SECTOR_SPAN) / 2;
const SEA_EXTENT: Extent = { xMin: -SEA_HALF, xMax: SEA_HALF, zMin: -SEA_HALF, zMax: SEA_HALF };

/** The Great Sea's surface: the sea actor's wave grid rests 1 above the actor
 * (daSea_packet_c::BASE_HEIGHT), the sea's own flat collision lies there, and the islands rise
 * from it. Ground wholly at or under it (that plane, the shallows, the seabed) is sea on the map.
 * The gated disc test holds the rule to Outset's and Windfall's sectors: what's left of each is
 * an island far smaller than the sector. */
const SEA_SURFACE_Y = 1;

const triangle = (t: CollisionTri): Triangle => [t.a, t.b, t.c];
const hazards: ReadonlySet<number> = new Set([ATTRIBUTE.WATER, ATTRIBUTE.LAVA]);
const groundOf = (tris: readonly CollisionTri[]): Triangle[] =>
    tris.filter(t => isGround(t) && !hazards.has(t.attribute)).map(triangle);
const surfaceOf = (tris: readonly CollisionTri[], attribute: number): Triangle[] =>
    tris.filter(t => isGround(t) && t.attribute === attribute).map(triangle);

/** A sea room without the sea: the ground lying wholly at or under its surface. */
export function withoutSea(room: RoomData): RoomData {
    const above = (t: CollisionTri) => Math.max(t.a.y, t.b.y, t.c.y) > SEA_SURFACE_Y;
    return { ...room, tris: room.tris.filter(t => !isGround(t) || above(t)) };
}

/** The x/z extent of triangles' corners; undefined for none. */
function extentOfTris(tris: readonly Triangle[]): Extent | undefined {
    let e: Extent | undefined;
    for (const t of tris) {
        for (const p of t) {
            if (!e) e = { xMin: p.x, xMax: p.x, zMin: p.z, zMax: p.z };
            e.xMin = Math.min(e.xMin, p.x);
            e.xMax = Math.max(e.xMax, p.x);
            e.zMin = Math.min(e.zMin, p.z);
            e.zMax = Math.max(e.zMax, p.z);
        }
    }
    return e;
}

function medianY(tris: readonly Triangle[]): number {
    const ys = tris.flatMap(t => t.map(p => p.y)).sort((a, b) => a - b);
    const median = ys[Math.floor(ys.length / 2)];
    if (median === undefined) throw new Error('no ground to take a height from');
    return median;
}

const roundWorld = (p: Vec3): [number, number, number] => [
    Math.round(p.x * 10) / 10,
    Math.round(p.y * 10) / 10,
    Math.round(p.z * 10) / 10,
];

/** One pin per exit a room's collision marks, at the middle of its triangles, named for where it
 * leads. The game's special exits (a boat's shop, the submarines) lead by an actor, so get none. */
export function exitPins(room: RoomData, placeOf: (dest: ExitDestination) => string): MapLandmark[] {
    const byExit = new Map<number, Vec3[]>();
    for (const t of room.tris) {
        if (t.exitId >= EXIT_SPECIAL_FIRST) continue;
        const list = byExit.get(t.exitId) ?? [];
        list.push(t.a, t.b, t.c);
        byExit.set(t.exitId, list);
    }
    return [...byExit].map(([exitId, points]) => {
        const dest = room.exits[exitId];
        if (!dest) throw new Error(`room ${room.room}: exit ${exitId} has no destination (${room.exits.length} listed)`);
        const mean = (f: (p: Vec3) => number) => points.reduce((s, p) => s + f(p), 0) / points.length;
        return {
            id: `exit_${room.room}_${exitId}`,
            label: `To ${placeOf(dest)}`,
            world: roundWorld({ x: mean(p => p.x), y: mean(p => p.y), z: mean(p => p.z) }),
            kind: 'exit',
        };
    });
}

interface LayerInput {
    id: string;
    name: string;
    priority: number;
    rooms: number[];
    affine: Affine;
    refY: number;
    pins: MapLandmark[];
}

const layerOf = (l: LayerInput): MapLayer => ({
    id: l.id,
    name: l.name,
    priority: l.priority,
    rooms: l.rooms,
    svg: `maps/${l.id}.svg`,
    affine: affineMatrix(l.affine),
    headingOffsetDeg: HEADING_OFFSET_DEG,
    headingSign: HEADING_SIGN,
    landmarks: [...calibration(l.affine, l.refY), ...l.pins],
});

const locationOf = (name: string, layers: MapLayer[]): LocationMeta => ({
    name,
    map: { viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS, layers },
});

/** Rooms' ground (each room its own outline) and water, framed together: one layer, or nothing
 * when the rooms have no ground to draw. */
export function roomsLayer(
    id: string,
    name: string,
    rooms: readonly RoomData[],
    placeOf: (dest: ExitDestination) => string,
): { layer: MapLayer; drawing: FloorplanDrawing } | undefined {
    const grounds = rooms.map(r => groundOf(r.tris));
    const water = rooms.flatMap(r => surfaceOf(r.tris, ATTRIBUTE.WATER));
    const lava = rooms.flatMap(r => surfaceOf(r.tris, ATTRIBUTE.LAVA));
    const all = [...grounds.flat(), ...water, ...lava];
    /* framed on the ground Link walks, a lake of water or lava around it left to the edges */
    const extent = extentOfTris(grounds.flat()) ?? extentOfTris(all);
    if (!extent) return undefined;
    const g = gridSize(extent.xMax - extent.xMin, extent.zMax - extent.zMin, CELLS_ACROSS);
    const affine = computeAffine(extent, ROOM_MIN_SPAN);
    const layer = layerOf({
        id,
        name,
        priority: 1,
        rooms: rooms.map(r => r.room),
        affine,
        refY: medianY(all),
        pins: rooms.flatMap(r => exitPins(r, placeOf)),
    });
    const loops = (tris: readonly Triangle[]): Loop[] => cellLoops(trianglesToCells(tris, g), g);
    return {
        layer,
        drawing: drawing([
            ...filledShapes(affine, [loops(water)], COLOURS.water, COLOURS.waterEdge),
            ...filledShapes(affine, [loops(lava)], COLOURS.lava, COLOURS.lavaEdge),
            ...filledShapes(affine, grounds.map(loops), COLOURS.floor, COLOURS.floorEdge),
        ]),
    };
}

/** A stage's map: every room on one layer. */
export function stageMap(
    locationId: string,
    name: string,
    rooms: readonly RoomData[],
    placeOf: (dest: ExitDestination) => string,
): BuiltMap | undefined {
    const built = roomsLayer(locationId, name, rooms, placeOf);
    if (!built) return undefined;
    return {
        location: locationOf(name, [built.layer]),
        floorplans: [{ id: locationId, drawing: built.drawing }],
    };
}

/** The sector a sea room is: room 1 at the chart's top left, row by row to 49. */
export function sectorSquare(room: number): Extent {
    if (!Number.isInteger(room) || room < 1 || room > SEA_SECTORS * SEA_SECTORS) {
        throw new Error(`the Great Sea has no sector ${room}`);
    }
    const col = (room - 1) % SEA_SECTORS;
    const row = Math.floor((room - 1) / SEA_SECTORS);
    const xMin = -SEA_HALF + col * SECTOR_SPAN;
    const zMin = -SEA_HALF + row * SECTOR_SPAN;
    return { xMin, xMax: xMin + SECTOR_SPAN, zMin, zMax: zMin + SECTOR_SPAN };
}

const CHART_AFFINE = computeAffine(SEA_EXTENT, 0);

function chartGrid(): string {
    const lines: Array<[[number, number], [number, number]]> = [];
    for (let k = 0; k <= SEA_SECTORS; k++) {
        const at = -SEA_HALF + k * SECTOR_SPAN;
        lines.push([[at, -SEA_HALF], [at, SEA_HALF]], [[-SEA_HALF, at], [SEA_HALF, at]]);
    }
    return linesPath(CHART_AFFINE, lines);
}

const squareLoop = (e: Extent): Loop => [
    [e.xMin, e.zMin],
    [e.xMax, e.zMin],
    [e.xMax, e.zMax],
    [e.xMin, e.zMax],
];

/** The sea chart: the 7 × 7 grid, a highlighted sector, and islands' outlines. */
export function chartDrawing(here: number | undefined, islands: ReadonlyArray<readonly Loop[]>): FloorplanDrawing {
    return drawing([
        ...(here === undefined
            ? []
            : filledShapes(CHART_AFFINE, [[squareLoop(sectorSquare(here))]], COLOURS.water, COLOURS.here)),
        { stroke: COLOURS.grid, strokeWidth: 1, paths: [chartGrid()] },
        ...filledShapes(CHART_AFFINE, islands, COLOURS.floor, COLOURS.floorEdge),
    ]);
}

/** A sector's map: its island first, then the chart with the sector marked. */
export function sectorMap(
    locationId: string,
    name: string,
    room: RoomData,
    placeOf: (dest: ExitDestination) => string,
): BuiltMap {
    const chartId = `${locationId}.chart`;
    const chart = layerOf({ id: chartId, name: 'Sea chart', priority: 2, rooms: [], affine: CHART_AFFINE, refY: 0, pins: [] });
    const island = roomsLayer(locationId, name, [withoutSea(room)], placeOf);
    const layers = island ? [island.layer, chart] : [{ ...chart, priority: 1 }];
    return {
        location: locationOf(name, layers),
        floorplans: [
            ...(island ? [{ id: locationId, drawing: island.drawing }] : []),
            { id: chartId, drawing: chartDrawing(room.room, []) },
        ],
    };
}

/** The whole Great Sea: every sector's island on the chart, a pin on each named for its sector. */
export function greatSeaMap(
    locationId: string,
    name: string,
    sectors: ReadonlyArray<{ room: RoomData; name: string }>,
): BuiltMap {
    const g = gridSize(2 * SEA_HALF, 2 * SEA_HALF, 700);
    const islands: Loop[][] = [];
    const pins: MapLandmark[] = [];
    for (const s of sectors) {
        const ground = groundOf(withoutSea(s.room).tris);
        const extent = extentOfTris(ground);
        if (!extent) continue;
        islands.push(cellLoops(trianglesToCells(ground, g), g));
        pins.push({
            id: `sector_${s.room.room}`,
            label: s.name,
            world: roundWorld({ x: (extent.xMin + extent.xMax) / 2, y: medianY(ground), z: (extent.zMin + extent.zMax) / 2 }),
            kind: 'poi',
        });
    }
    const layer = layerOf({ id: locationId, name: 'Sea chart', priority: 1, rooms: [], affine: CHART_AFFINE, refY: 0, pins });
    return {
        location: locationOf(name, [layer]),
        floorplans: [{ id: locationId, drawing: chartDrawing(undefined, islands) }],
    };
}
