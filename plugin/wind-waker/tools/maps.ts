/*! Derived from zeldaret/tww (CC0-1.0): the Great Sea's sector grid (dComIfGd_getMeshSceneList) and surface (daSea_packet_c::BASE_HEIGHT), and a dungeon's floor by height (dMap_GetFloorNo, dMap_GetFloorInfoDtP) */
import type { FloorplanDrawingOutput, LocationMeta, MapLandmark, MapLayer, PlaceName } from '@mabelguide/sdk';
import type { ActorEntry } from './actors.js';
import { ATTRIBUTE, EXIT_SPECIAL_FIRST, isGround, type CollisionTri, type Vec3 } from './dzb.js';
import { FLOOR_1F, STAGE_TYPE, type ExitDestination, type FloorEntry } from './dzx.js';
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
import { onGround, shadeGround } from './heights.js';
import { cellLoops, gridSize, trianglesToCells, type Loop, type Triangle } from './raster.js';

/*
 * The Wind Waker's maps, from its collision: a stage's rooms drawn together (each room's ground
 * outlined), on one layer or, in a dungeon, a layer per floor; a Great Sea sector's island with
 * the whole sea chart over it, and the whole chart.
 */

/** One room's collision, its exits' destinations (the room's SCLS list) and the pins its actor
 * lists place (tools/pins.ts). */
export interface RoomData {
    readonly room: number;
    readonly tris: readonly CollisionTri[];
    readonly exits: readonly ExitDestination[];
    readonly pins: readonly MapLandmark[];
}

/** A layer's drawing, made only when it's written: a textured map is built from the same layers and
 * writes none. */
export interface Floorplan {
    id: string;
    draw: () => FloorplanDrawingOutput;
}

export interface BuiltMap {
    location: LocationMeta;
    floorplans: Floorplan[];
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

const cornerKey = (p: Vec3): string => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`;

/** Triangles split into pieces that share corners: one exit's doorways, apart. On the US disc
 * the pieces of an exit drawn in several are far apart (the gated disc test sweeps them), so
 * corners shared are what hold one doorway together. */
export function connectedPieces(tris: readonly CollisionTri[]): CollisionTri[][] {
    const parent = tris.map((_, i) => i);
    const rootOf = (i: number): number => {
        let r = i;
        for (let up = parent[r]; up !== r; up = parent[r]) {
            if (up === undefined) throw new Error(`piece ${r} has no parent`);
            r = up;
        }
        return r;
    };
    const firstAt = new Map<string, number>();
    tris.forEach((t, i) => {
        for (const p of [t.a, t.b, t.c]) {
            const key = cornerKey(p);
            const other = firstAt.get(key);
            if (other === undefined) firstAt.set(key, i);
            else parent[rootOf(i)] = rootOf(other);
        }
    });
    const pieces = new Map<number, CollisionTri[]>();
    tris.forEach((t, i) => {
        const root = rootOf(i);
        const piece = pieces.get(root) ?? [];
        piece.push(t);
        pieces.set(root, piece);
    });
    return [...pieces.values()];
}

const meanOf = (tris: readonly CollisionTri[]): Vec3 => {
    const points = tris.flatMap(t => [t.a, t.b, t.c]);
    const mean = (f: (p: Vec3) => number) => points.reduce((s, p) => s + f(p), 0) / points.length;
    return { x: mean(p => p.x), y: mean(p => p.y), z: mean(p => p.z) };
};

/** One pin per doorway a room's collision marks, at the middle of its triangles, named for where
 * it leads, with its sill (the lowest corner, where Link stands to go through): an exit drawn in
 * several places (two doorways out to one island) gets a pin at each, numbered from the left
 * after the first. The game's special exits (a boat's shop, the submarines) lead by an actor, so
 * get none. */
export function doorways(room: RoomData, placeOf: (dest: ExitDestination) => string): Array<{ pin: MapLandmark; sillY: number; exitId: number; dest: ExitDestination }> {
    const byExit = new Map<number, CollisionTri[]>();
    for (const t of room.tris) {
        if (t.exitId >= EXIT_SPECIAL_FIRST) continue;
        const list = byExit.get(t.exitId) ?? [];
        list.push(t);
        byExit.set(t.exitId, list);
    }
    return [...byExit].flatMap(([exitId, tris]) => {
        const dest = room.exits[exitId];
        if (!dest) throw new Error(`room ${room.room}: exit ${exitId} has no destination (${room.exits.length} listed)`);
        const pieces = connectedPieces(tris)
            .map(piece => ({ at: meanOf(piece), sillY: piece.reduce((low, t) => Math.min(low, t.a.y, t.b.y, t.c.y), Infinity) }))
            .sort((a, b) => a.at.x - b.at.x || a.at.z - b.at.z);
        const id = `exit_${room.room}_${exitId}`;
        return pieces.map(({ at, sillY }, i) => ({
            pin: { id: i === 0 ? id : `${id}_${i + 1}`, label: `To ${placeOf(dest)}`, world: roundWorld(at), kind: 'exit' },
            sillY,
            exitId,
            dest,
        }));
    });
}

export const exitPins = (room: RoomData, placeOf: (dest: ExitDestination) => string): MapLandmark[] =>
    doorways(room, placeOf).map(d => d.pin);

interface LayerInput {
    id: string;
    name: string;
    priority: number;
    rooms: number[];
    yRange?: [number, number];
    affine: Affine;
    refY: number;
    pins: MapLandmark[];
    /** the places it names as text over them (the core's MAP-31) */
    placeNames?: PlaceName[];
    /** the floorplan it draws, when it isn't its own (every sector's whole-sea layer draws the sea's) */
    floorplan?: string;
}

const layerOf = (l: LayerInput): MapLayer => ({
    id: l.id,
    name: l.name,
    priority: l.priority,
    rooms: l.rooms,
    ...(l.yRange ? { yRange: l.yRange } : {}),
    svg: `maps/${l.floorplan ?? l.id}.svg`,
    affine: affineMatrix(l.affine),
    headingOffsetDeg: HEADING_OFFSET_DEG,
    headingSign: HEADING_SIGN,
    landmarks: [...calibration(l.affine, l.refY), ...l.pins],
    ...(l.placeNames ? { placeNames: l.placeNames } : {}),
});

/* the core's calibration pins (calibration(), `ref_` ids) are never drawn, so they have no place */
const CALIBRATION_PREFIX = 'ref_';

/** A place's pins, each said to be in `area` unless it names its own: on the map of a place the
 * player hasn't been to, they're unseen (the core's SPOILERS-12, TWW-49). A goal's pin takes none: it's
 * drawn only while Next is it, often for a place not visited yet (TWW-70), nor does the spot a quest's
 * Show on map opens there: its own `revealWhen` holds its name back (TWW-71). */
export const layersInArea = (layers: readonly MapLayer[], area: string): MapLayer[] =>
    layers.map(l => ({
        ...l,
        landmarks: l.landmarks.map(p => (p.id.startsWith(CALIBRATION_PREFIX) || p.area !== undefined || p.goal !== undefined || p.category === 'quest-spots' ? p : { ...p, area })),
    }));

/** A place's whole map with its pins in `area` (layersInArea). */
export function pinsInArea(location: LocationMeta, area: string): LocationMeta {
    return location.map ? { ...location, map: { ...location.map, layers: layersInArea(location.map.layers, area) } } : location;
}

const locationOf = (name: string, layers: MapLayer[]): LocationMeta => ({
    name,
    map: { viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS, layers },
});

/** The pins that land on the canvas: a map frames its ground, and what spawns beyond it (the sea's
 * ships and treasure around an island, a creature flying past a room's edge) is left out, as the
 * README says. */
const framed = (a: Affine, pins: readonly MapLandmark[]): MapLandmark[] =>
    pins.filter(p => {
        const [u, v] = [a.scale * p.world[0] + a.tx, a.scale * p.world[2] + a.ty];
        return u >= 0 && u <= VIEW_W && v >= 0 && v <= VIEW_H;
    });

interface Frame {
    affine: Affine;
    /** grid cells per world unit */
    g: number;
}

/** Where rooms sit on the canvas: framed on the ground Link walks, a lake of water or lava around
 * it left to the edges; nothing when they have nothing to draw. */
function frameOf(rooms: readonly RoomData[]): Frame | undefined {
    const ground = rooms.flatMap(r => groundOf(r.tris));
    const extent = extentOfTris(ground) ?? extentOfTris(rooms.flatMap(r => drawnOf(r.tris)));
    if (!extent) return undefined;
    return {
        affine: computeAffine(extent, ROOM_MIN_SPAN),
        g: gridSize(extent.xMax - extent.xMin, extent.zMax - extent.zMin, CELLS_ACROSS),
    };
}

/** What a map draws of triangles: ground, water and lava. */
const drawnOf = (tris: readonly CollisionTri[]): Triangle[] => [
    ...groundOf(tris),
    ...surfaceOf(tris, ATTRIBUTE.WATER),
    ...surfaceOf(tris, ATTRIBUTE.LAVA),
];

/** Rooms' ground (each room its own outline), water and lava, in a frame, the ground with its
 * heights for the app to shade (heights.ts). */
function drawRooms({ affine, g }: Frame, rooms: readonly RoomData[]): FloorplanDrawingOutput {
    const loops = (tris: readonly Triangle[]): Loop[] => cellLoops(trianglesToCells(tris, g), g);
    const water = rooms.flatMap(r => surfaceOf(r.tris, ATTRIBUTE.WATER));
    const lava = rooms.flatMap(r => surfaceOf(r.tris, ATTRIBUTE.LAVA));
    const grounds = rooms.map(r => groundOf(r.tris));
    return {
        width: VIEW_W,
        height: VIEW_H,
        ...shadeGround(affine, grounds.flat(), {
            under: [
                ...filledShapes(affine, [loops(water)], COLOURS.water, COLOURS.waterEdge),
                ...filledShapes(affine, [loops(lava)], COLOURS.lava, COLOURS.lavaEdge),
            ],
            flat: filledShapes(affine, grounds.map(loops), COLOURS.floor, COLOURS.floorEdge),
        }),
    };
}

/** Rooms' ground (each room its own outline) and water, framed together: one layer, or nothing
 * when the rooms have no ground to draw. */
export function roomsLayer(
    id: string,
    name: string,
    rooms: readonly RoomData[],
    placeOf: (dest: ExitDestination) => string,
): { layer: MapLayer; draw: Floorplan['draw'] } | undefined {
    const frame = frameOf(rooms);
    if (!frame) return undefined;
    const layer = layerOf({
        id,
        name,
        priority: 1,
        rooms: rooms.map(r => r.room),
        affine: frame.affine,
        refY: medianY(rooms.flatMap(r => drawnOf(r.tris))),
        pins: [
            ...rooms.flatMap(r => exitPins(r, placeOf)),
            ...onGround(rooms.flatMap(r => groundOf(r.tris)), rooms.flatMap(r => framed(frame.affine, r.pins))),
        ],
    });
    return { layer, draw: () => drawRooms(frame, rooms) };
}

/** What a layer draws of its rooms' collision (ground, water and lava), and on a floor only what
 * lies in its height band by its middle, as the floors are drawn: the surfaces its textured
 * render is cut to. */
export function layerSurfaces(rooms: readonly RoomData[], band?: readonly [number, number]): Triangle[] {
    const inBand = (t: CollisionTri): boolean => !band || (centroidY(t) >= band[0] && centroidY(t) < band[1]);
    return rooms.flatMap(r => drawnOf(r.tris.filter(inBand)));
}

/** A floor's name as d_map.cpp's numbering spells it: 1F up, B1F down. */
export function floorLabel(floorNo: number): string {
    const level = floorNo - FLOOR_1F;
    return level >= 0 ? `${level + 1}F` : `B${-level}F`;
}

/** The floors a stage's FLOR gives its rooms. A boss's or a miniboss's stage (its STAG type)
 * carries its dungeon's list, naming rooms it doesn't have, at heights its DMAP offset shifts
 * (mapOffsetY): that list isn't the stage's own, so it gets none and its one room is drawn alone.
 * Any other stage with floors whose list names a room it lacks is refused: the read is wrong. */
export function stageFloors(floors: readonly FloorEntry[], roomNumbers: readonly number[], stageType: number): FloorEntry[] {
    if (stageType === STAGE_TYPE.BOSS || stageType === STAGE_TYPE.MINIBOSS) return [];
    if (floors.length < 2) return [...floors];
    const own = new Set(roomNumbers);
    const lacking = floors.flatMap(f => f.rooms).filter(r => !own.has(r));
    if (lacking.length) throw new Error(`the stage's floors list room ${lacking[0]}, which it doesn't have`);
    return [...floors];
}

/* The game's lowest floor holds anything under the next one's start and its highest anything
 * over its own: these stand for "no bottom" and "no top" in the map's finite ranges, past any
 * height a stage reaches */
const BELOW_ALL_Y = -1_000_000;
const ABOVE_ALL_Y = 1_000_000;

const centroidY = (t: CollisionTri): number => (t.a.y + t.b.y + t.c.y) / 3;


/** The floor at a height, as dMap_GetFloorInfoDtP picks it: the last whose start is at or under
 * it, the lowest for anything under every start. */
export function floorAt(floors: readonly FloorEntry[], y: number): number {
    let at = 0;
    floors.forEach((f, i) => {
        if (i > 0 && y >= f.lowerY) at = i;
    });
    return at;
}

/** A dungeon's map: a layer per floor, each drawing the ground lying in its height band, every
 * floor framed as the whole stage is so the map holds still between them. The game shows the
 * floor Link's height is in (dMap_GetFloorNo); a floor's rooms are those with ground on it or
 * between its floors, and its height range is its band, so the core picks his floor by his room,
 * and among the floors a room spans, by his height. Floors are listed top first, so at a floor's very start the floor
 * above it wins, as the game's own `y >= start` has it. */
function floorsMap(
    locationId: string,
    name: string,
    rooms: readonly RoomData[],
    floors: readonly FloorEntry[],
    placeOf: (dest: ExitDestination) => string,
): BuiltMap | undefined {
    const frame = frameOf(rooms);
    if (!frame) return undefined;
    const drawnFloors = floors.flatMap((floor, k) => {
        const floorRooms = rooms
            .map(r => ({ ...r, tris: r.tris.filter(t => floorAt(floors, centroidY(t)) === k) }))
            .filter(r => drawnOf(r.tris).length > 0);
        const drawn = floorRooms.flatMap(r => drawnOf(r.tris));
        return drawn.length ? [{ floor, floorRooms, drawn }] : [];
    });
    if (drawnFloors.length < 2) return undefined;
    /* a floor with no ground (the game's own list, or the whole stage's) leaves its band to the
     * floor drawn under it, so the bands still meet and every height has a floor */
    const bands = drawnFloors.map(f => f.floor);
    const pinsByFloor = new Map<number, MapLandmark[]>();
    for (const { pin, sillY } of rooms.flatMap(r => doorways(r, placeOf))) {
        const j = floorAt(bands, sillY);
        pinsByFloor.set(j, [...(pinsByFloor.get(j) ?? []), pin]);
    }
    /* an actor's pin goes on the floor its height is in, as the game's own map would show it, a
     * creature's once it's on the ground under it, whichever floor's that is */
    for (const pin of onGround(rooms.flatMap(r => groundOf(r.tris)), rooms.flatMap(r => framed(frame.affine, r.pins)))) {
        const j = floorAt(bands, pin.world[1]);
        pinsByFloor.set(j, [...(pinsByFloor.get(j) ?? []), pin]);
    }
    /* a room with ground on two floors is on each floor between them too: there the game goes by
     * Link's height alone, and so the core will, among the floors a room is on */
    const span = new Map<number, { lo: number; hi: number }>();
    drawnFloors.forEach((f, j) =>
        f.floorRooms.forEach(r => {
            const s = span.get(r.room);
            span.set(r.room, s ? { lo: Math.min(s.lo, j), hi: Math.max(s.hi, j) } : { lo: j, hi: j });
        }),
    );
    const roomsOn = (j: number): number[] =>
        [...span].filter(([, s]) => s.lo <= j && j <= s.hi).map(([room]) => room).sort((a, b) => a - b);
    const shown = drawnFloors
        .map((f, j) => {
            const next = bands[j + 1];
            const label = floorLabel(f.floor.floorNo);
            const yRange: [number, number] = [j === 0 ? BELOW_ALL_Y : f.floor.lowerY, next ? next.lowerY : ABOVE_ALL_Y];
            return {
                id: `${locationId}.${label.toLowerCase()}`,
                name: `${name} - ${label}`,
                rooms: roomsOn(j),
                yRange,
                affine: frame.affine,
                refY: medianY(f.drawn),
                pins: pinsByFloor.get(j) ?? [],
                draw: () => drawRooms(frame, f.floorRooms),
            };
        })
        .reverse()
        .map((f, i) => ({ ...f, priority: i + 1 }));
    return {
        location: locationOf(name, shown.map(layerOf)),
        floorplans: shown.map(f => ({ id: f.id, draw: f.draw })),
    };
}

/** A stage's map: a layer per floor where its FLOR gives it floors with ground on two or more,
 * else every room on one layer. */
export function stageMap(
    locationId: string,
    name: string,
    rooms: readonly RoomData[],
    stage: { floors: readonly FloorEntry[]; type: number },
    placeOf: (dest: ExitDestination) => string,
): BuiltMap | undefined {
    const own = stageFloors(stage.floors, rooms.map(r => r.room), stage.type);
    const layered = own.length > 1 ? floorsMap(locationId, name, rooms, own, placeOf) : undefined;
    if (layered) return layered;
    const built = roomsLayer(locationId, name, rooms, placeOf);
    if (!built) return undefined;
    return {
        location: locationOf(name, [built.layer]),
        floorplans: [{ id: locationId, draw: built.draw }],
    };
}

/**
 * A place several stages share (the Savage Labyrinth's three, whose rooms repeat one another's
 * numbers and stand on one another's ground): a layer per room, each framed on its own ground,
 * in the parts' order and each part's room order. A layer lists its room as `roomIdOf` numbers it,
 * the number the state reports for that stage's room, so the map shows the room Link is in.
 */
export function partsMap(
    locationId: string,
    name: string,
    parts: ReadonlyArray<{ stage: string; rooms: readonly RoomData[] }>,
    roomIdOf: (stage: string, room: number) => number,
    placeOf: (dest: ExitDestination) => string,
): BuiltMap {
    const shown = parts.flatMap(({ stage, rooms }, k) =>
        rooms.flatMap(r => {
            const roomId = roomIdOf(stage, r.room);
            const built = roomsLayer(`${locationId}.${roomId}`, `${name} - Part ${k + 1}, room ${r.room}`, [{ ...r, room: roomId }], placeOf);
            /* each room is a layer the state can name: one with no ground would leave Link off the map */
            if (!built) throw new Error(`${stage} room ${r.room} has no ground to draw`);
            return [built];
        }),
    );
    return {
        location: locationOf(name, shown.map((s, i) => ({ ...s.layer, priority: i + 1 }))),
        floorplans: shown.map(s => ({ id: s.layer.id, draw: s.draw })),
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

/** The sea chart: the sea, the 7 × 7 grid, a highlighted sector, and islands' outlines. */
export function chartDrawing(here: number | undefined, islands: ReadonlyArray<readonly Loop[]>): FloorplanDrawingOutput {
    return drawing([
        /* the sea is the chart's ground, drawn like a floor; no backdrop (MAP-08) */
        ...filledShapes(CHART_AFFINE, [[squareLoop(SEA_EXTENT)]], COLOURS.sea, COLOURS.grid),
        ...(here === undefined
            ? []
            : filledShapes(CHART_AFFINE, [[squareLoop(sectorSquare(here))]], COLOURS.water, COLOURS.here)),
        { stroke: COLOURS.grid, strokeWidth: 1, paths: [chartGrid()] },
        ...filledShapes(CHART_AFFINE, islands, COLOURS.floor, COLOURS.floorEdge),
    ]);
}

/** Whether a spot of the sea is in a room's sector. */
export function inSector(room: number, at: { readonly x: number; readonly z: number }): boolean {
    const { xMin, xMax, zMin, zMax } = sectorSquare(room);
    return at.x >= xMin && at.x < xMax && at.z >= zMin && at.z < zMax;
}

/** A sector's island, framed on its ground, with its exits; nothing for a sector with no ground. */
export function islandMap(
    locationId: string,
    name: string,
    room: RoomData,
    placeOf: (dest: ExitDestination) => string,
): BuiltMap | undefined {
    const island = roomsLayer(locationId, name, [withoutSea(room)], placeOf);
    if (!island) return undefined;
    return {
        location: locationOf(name, [island.layer]),
        floorplans: [{ id: locationId, draw: island.draw }],
    };
}

/** The middle of a sector's island; undefined for a sector with no ground above the sea. */
export function islandMiddle(room: RoomData): [number, number, number] | undefined {
    const ground = groundOf(withoutSea(room).tris);
    const extent = extentOfTris(ground);
    return extent && roundWorld({ x: (extent.xMin + extent.xMax) / 2, y: medianY(ground), z: (extent.zMin + extent.zMax) / 2 });
}

/** One sector of the sea: its room's collision, exits and pins, its name, its place's id, and
 * the actors its room lists (an island an actor stands for, as the Tower of the Gods). */
export interface SeaSector {
    readonly room: RoomData;
    readonly name: string;
    readonly locationId: string;
    readonly actors: readonly ActorEntry[];
}

/** The pin categories the whole sea shows: what's out on the open sea and on its islands. Sunken
 * treasure too: most of its spots lie out past an island's close-up, or in a square with no island. */
export const SEA_PIN_CATEGORIES: ReadonlySet<string> = new Set([
    'heart-pieces',
    'treasure-charts',
    'triforce-charts',
    'sunken-treasure',
    'great-fairies',
    'tingle-statues',
    'big-octos',
    'submarines',
    'platforms',
]);

const onSea = (p: MapLandmark): boolean => p.category !== undefined && SEA_PIN_CATEGORIES.has(p.category);

export interface BuiltSea {
    locations: Array<{ id: string; location: LocationMeta }>;
    floorplans: Floorplan[];
}

/** An island's height range holds every height, its middle the ground's median: the map opens on the
 * whole sea, so the island is a floor the player picks, which the app shades by its own ground
 * only when it has a range (the core's MAP-70). A pin the player drops there takes the middle. */
function islandRange(land: RoomData): Pick<MapLayer, 'yRange'> {
    const ground = groundOf(land.tris);
    /* water alone has nothing to shade */
    if (!ground.length) return {};
    const middle = medianY(ground);
    return { yRange: [middle + BELOW_ALL_Y, middle + ABOVE_ALL_Y] };
}

/** What a goal's mark on the whole sea adds to its pin's id, where a map of its own holds the pin. */
export const ON_SEA = '_sea';

/** The layer name the whole sea goes by, in every sector. */
export const SEA_LAYER_NAME = 'Great Sea';
export const seaLayerId = (sectorLocationId: string): string => `${sectorLocationId}.sea`;

/**
 * The whole Great Sea, as the game's Sea Chart shows it: every sector's island on the 7 × 7 grid,
 * each sector's name over its island, and the pins out on the open sea and on its islands (SEA_PIN_CATEGORIES
 * of every sector's pins, and `extraPins`). It's one drawing, the sea's own place's, and every
 * sector's first layer: the layer the map opens on while Link is in that sector, his island's
 * close-up second. Its frame is the sea's own coordinates, so Link stands on it where he is.
 * `goals` are the story's marks on it (step-pins.ts). One an island's close-up holds too takes an id
 * of its own here, so Show on map opens the close-up (TWW-70).
 */
export function greatSeaMaps(
    sea: { locationId: string; name: string },
    sectors: readonly SeaSector[],
    extraPins: readonly MapLandmark[],
    placeOf: (dest: ExitDestination) => string,
    goals: readonly MapLandmark[] = [],
): BuiltSea {
    const g = gridSize(2 * SEA_HALF, 2 * SEA_HALF, 700);
    const islands: Loop[][] = [];
    const pins: MapLandmark[] = [];
    const names: PlaceName[] = [];
    for (const s of sectors) {
        const ground = groundOf(withoutSea(s.room).tris);
        const middle = islandMiddle(s.room);
        /* a sector's pins and name wait for the player to sail into it (TWW-49) */
        for (const p of s.room.pins) if (onSea(p)) pins.push({ ...p, area: p.area ?? s.locationId });
        if (!middle) continue;
        islands.push(cellLoops(trianglesToCells(ground, g), g));
        /* a name, not a pin: the core draws it as text, never folded into a count at the chart's
         * zoom as the pins it was until 0.8.23 were (MAP-31) */
        names.push({
            label: s.name,
            world: middle,
            area: s.locationId,
        });
    }
    for (const p of extraPins) if (onSea(p)) pins.push(p);
    /* one id is one spot (a chest's save bit): two sectors giving one id is a wrong read */
    const seen = new Set<string>();
    for (const p of pins) {
        if (seen.has(p.id)) throw new Error(`the sea's pins give ${p.id} twice`);
        seen.add(p.id);
    }
    const seaLayer = (id: string, rooms: number[]): MapLayer =>
        layerOf({ id, name: SEA_LAYER_NAME, priority: 1, rooms, affine: CHART_AFFINE, refY: 0, pins: [...pins, ...seaGoals], placeNames: names, floorplan: sea.locationId });
    const islandLayers = sectors.map(s => {
        const land = withoutSea(s.room);
        const island = roomsLayer(s.locationId, s.name, [land], placeOf);
        return { s, island: island && { ...island, layer: { ...island.layer, priority: 2, ...islandRange(land) } } };
    });
    const closeUps = new Set(islandLayers.flatMap(({ island }) => island?.layer.landmarks.map(p => p.id) ?? []));
    /* a quest's own spot is wanted once: on the close-up, where there is one */
    const seaGoals = goals.flatMap(p => (!closeUps.has(p.id) ? [p] : p.goal ? [{ ...p, id: `${p.id}${ON_SEA}` }] : []));
    return {
        locations: [
            { id: sea.locationId, location: locationOf(sea.name, [seaLayer(sea.locationId, [])]) },
            ...islandLayers.map(({ s, island }) => ({
                id: s.locationId,
                location: locationOf(s.name, [
                    seaLayer(seaLayerId(s.locationId), [s.room.room]),
                    ...(island ? layersInArea([island.layer], s.locationId) : []),
                ]),
            })),
        ],
        floorplans: [
            { id: sea.locationId, draw: () => chartDrawing(undefined, islands) },
            ...islandLayers.flatMap(({ s, island }) => (island ? [{ id: s.locationId, draw: island.draw }] : [])),
        ],
    };
}
