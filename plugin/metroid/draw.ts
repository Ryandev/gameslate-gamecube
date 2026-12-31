import { guard, type Condition, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { toMapAxes } from './axes.js';
import { pinCell, roomCell } from './cells.js';
import { inWorld, type Affine3, type Vec3 } from './cursor.js';
import type { RoomSurface } from './room-map.js';

/*
 * A floor of the Map: where the rooms lie on it, which the games' own map screens say, its marks, and
 * when each room is on show. What the rooms look like is drawn from the rooms themselves (rooms/).
 */
export const VIEW_W = 1000;
export const VIEW_H = 950;
const MARGIN = 60;
export const HYSTERESIS_MS = 400;
/* the heading's turn, as the Wind Waker's maps have it: the same axes on the page */
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;

export interface DrawnRoom {
    readonly index: number;
    /** in the app's axes: y is up */
    readonly surfaces: readonly RoomSurface[];
}

/** A room's surfaces in its world, in the app's axes. */
export function placeSurfaces(surfaces: readonly RoomSurface[], transform: Affine3): RoomSurface[] {
    const place = (p: Vec3): Vec3 => toMapAxes(inWorld(transform, p));
    const [rx, ry, rz] = transform;
    /* a direction turns with the room and doesn't move with it */
    const turn = (n: Vec3): Vec3 =>
        toMapAxes(inWorld([[rx[0], rx[1], rx[2], 0], [ry[0], ry[1], ry[2], 0], [rz[0], rz[1], rz[2], 0]], n));
    return surfaces.map(s => ({
        normal: turn(s.normal),
        triangles: s.triangles.map(([a, b, c]) => [place(a), place(b), place(c)] as const),
        outlines: s.outlines.map(line => line.map(place)),
    }));
}

export interface Frame {
    readonly scale: number;
    readonly tx: number;
    readonly ty: number;
}

export const pointsOf = (rooms: readonly DrawnRoom[]): Vec3[] => rooms.flatMap(r => r.surfaces.flatMap(s => s.triangles.flat()));

/** The smallest and largest of each axis. A loop: a spread of every point overflows the stack. */
export function boxOf(points: readonly Vec3[]): { min: Vec3; max: Vec3 } {
    guard(points.length > 0, 'a map of no points');
    const min: [number, number, number] = [Infinity, Infinity, Infinity];
    const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const [x, y, z] of points) {
        min[0] = Math.min(min[0], x);
        min[1] = Math.min(min[1], y);
        min[2] = Math.min(min[2], z);
        max[0] = Math.max(max[0], x);
        max[1] = Math.max(max[1], y);
        max[2] = Math.max(max[2], z);
    }
    return { min, max };
}

export function frameOf(rooms: readonly DrawnRoom[]): Frame {
    const { min, max } = boxOf(pointsOf(rooms));
    const scale = Math.min((VIEW_W - 2 * MARGIN) / (max[0] - min[0]), (VIEW_H - 2 * MARGIN) / (max[2] - min[2]));
    return { scale, tx: VIEW_W / 2 - (scale * (min[0] + max[0])) / 2, ty: VIEW_H / 2 - (scale * (min[2] + max[2])) / 2 };
}

/** The colours of an outline: a room's ground and the lines round it. */
export interface Palette {
    readonly fill: string;
    readonly line: string;
}
/** the games' orange map */
export const ORANGE: Palette = { fill: '#7a4a1c', line: '#f0a040' };

export const roundWorld = (p: Vec3): [number, number, number] => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 10) / 10];

/* a level with few doors: the core asks three points of every layer, and draws none of these */
const LAYER_PINS_MIN = 3;
const cornerPins = (rooms: readonly DrawnRoom[]): MapLandmark[] => {
    const { min, max } = boxOf(pointsOf(rooms));
    const corners: Vec3[] = [min, max, [min[0], min[1], max[2]]];
    return corners.map((at, i) => ({ id: `ref_${i}`, label: 'Map corner', world: roundWorld(at), kind: 'calibration' }));
};

export interface LevelToDraw<Room extends DrawnRoom> {
    readonly id: string;
    readonly name: string;
    /** the names from its world down to it, for one of several levels */
    readonly levels?: string[];
    /** its world's, which its rooms' cells start with */
    readonly worldId: string;
    readonly rooms: readonly Room[];
    /** rooms of another level drawn round these, so a room under another isn't alone on its own */
    readonly around?: readonly Room[];
    readonly frame: Frame;
    readonly pins: MapLandmark[];
    /** when the game's own map shows a room */
    readonly shown: (room: Room) => Condition;
}

/** One level's layer, with a cell a room for its shape and another for its pins. */
export function drawLevel<Room extends DrawnRoom>({ id, name, levels, worldId, rooms, around = [], frame, pins, shown }: LevelToDraw<Room>): MapLayer {
    const cellOf = (index: number) => roomCell(worldId, index);
    const drawn = [...rooms, ...around];
    const pinsWhen = Object.fromEntries(drawn.map(r => [pinCell(worldId, r.index), shown(r)]));
    return {
        id,
        name,
        priority: 1,
        rooms: rooms.map(r => r.index),
        svg: `maps/${id}.svg`,
        affine: [frame.scale, 0, frame.tx, 0, frame.scale, frame.ty],
        headingOffsetDeg: HEADING_OFFSET_DEG,
        headingSign: HEADING_SIGN,
        landmarks: pins.length < LAYER_PINS_MIN ? [...pins, ...cornerPins(rooms)] : pins,
        exploredWhen: { ...Object.fromEntries(drawn.map(r => [cellOf(r.index), shown(r)])), ...pinsWhen },
        secretWhen: pinsWhen,
        ...(levels ? { levels } : {}),
    };
}
