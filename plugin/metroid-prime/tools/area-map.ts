import { guard, indexMesh, meshWithCells, type Condition, type FloorplanDrawingOutput, type FloorplanLayer, type MapLandmark, type MapLayer } from '@gameslate/sdk';
import { areaBit, mappedSet, stationFlag, toMapAxes, visitedSet } from '../source.js';
import type { PrimeWorld } from '../worlds.js';
import { inWorld, parseMapa, type DoorKind, type MapObject, type RoomMap, type Vec3 } from './mapa.js';
import { firstString, parseMapw, parseMlvl, type Pak } from './pak.js';

/*
 * One world's map from the player's disc: every room as the game's own map screen draws it, in one
 * floor. The flat drawing is each room's surfaces seen from above, lowest room first; the mesh is
 * the same surfaces, so the map tilts. Both name each shape's cell for its room, so a room the
 * player's game doesn't show yet isn't drawn.
 */
const VIEW_W = 1000;
const VIEW_H = 950;
const MARGIN = 60;
const HYSTERESIS_MS = 400;
const VERTEX_BYTES = 36;
const HEADER_BYTES = 32;
/* the heading's turn, as the Wind Waker's maps have it: the same axes on the page */
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;
const OPAQUE = 255;
/* a ceiling or a wall is see-through, so the floors under it show */
const SEE_THROUGH = 70;
/* a face turned up more than this is a floor */
const FLOOR_UP = 0.35;

/** The colours the map's key gives a door, in our own shades. */
export const DOOR_TINTS: Readonly<Record<DoorKind, MapLandmark['tint']>> = {
    any: 'blue',
    missile: 'grey',
    ice: undefined,
    wave: 'purple',
    plasma: 'red',
};
const DOOR_LABELS: Readonly<Record<DoorKind, string>> = {
    any: 'Door: any beam',
    missile: 'Door: a missile',
    ice: 'Door: Ice Beam',
    wave: 'Door: Wave Beam',
    plasma: 'Door: Plasma Beam',
};
const STATION_LABELS = { lift: 'Elevator', save: 'Save Station', missiles: 'Missile Station' } as const;

export interface PlacedRoom {
    readonly index: number;
    readonly name: string;
    readonly shownByStation: boolean;
    /** in the app's axes: y is up */
    readonly surfaces: ReadonlyArray<{ readonly normal: Vec3; readonly triangles: ReadonlyArray<readonly [Vec3, Vec3, Vec3]>; readonly outlines: ReadonlyArray<readonly Vec3[]> }>;
    readonly objects: readonly MapObject[];
}

function placeRoom(index: number, name: string, map: RoomMap, transform: Parameters<typeof inWorld>[0]): PlacedRoom {
    const place = (p: Vec3): Vec3 => toMapAxes(inWorld(transform, p));
    const [rx, ry, rz] = transform;
    /* a direction turns with the room and doesn't move with it */
    const turn = (n: Vec3): Vec3 =>
        toMapAxes(inWorld([[rx[0], rx[1], rx[2], 0], [ry[0], ry[1], ry[2], 0], [rz[0], rz[1], rz[2], 0]], n));
    return {
        index,
        name,
        shownByStation: map.shownByStation,
        surfaces: map.surfaces.map(s => ({
            normal: turn(s.normal),
            triangles: s.triangles.map(([a, b, c]) => [place(a), place(b), place(c)] as const),
            outlines: s.outlines.map(line => line.map(place)),
        })),
        /* a door's place is already the world's, unlike the room's points */
        objects: map.objects.map(o => ({ ...o, at: toMapAxes(o.at) })),
    };
}

/** A world's rooms from its archive, each in its place in the world. */
export function readRooms(pak: Pak, world: PrimeWorld): PlacedRoom[] {
    const file = parseMlvl(pak.read('MLVL', world.mlvl));
    const maps = parseMapw(pak.read('MAPW', file.mapId));
    guard(maps.length === file.rooms.length, () => `${world.name} has ${file.rooms.length} rooms and ${maps.length} room maps`);
    return file.rooms.map((room, i) => placeRoom(i, firstString(pak.read('STRG', room.nameId)), parseMapa(pak.read('MAPA', maps[i] ?? 0)), room.transform));
}

export const roomCell = (index: number): string => `room_${index}`;

/** When the game's own map shows a room: Samus was there, or its map says so (CMapArea::GetIsVisibleToAutoMapper). */
export function roomShown(world: PrimeWorld, room: Pick<PlacedRoom, 'index' | 'shownByStation'>): Condition {
    const bit = (set: string): Condition => ({ bit: { set, ...areaBit(room.index) } });
    const visited = bit(visitedSet(world.id));
    return room.shownByStation ? { any: [visited, bit(mappedSet(world.id)), { flag: stationFlag(world.id) }] } : visited;
}

interface Frame {
    readonly scale: number;
    readonly tx: number;
    readonly ty: number;
}

const pointsOf = (rooms: readonly PlacedRoom[]): Vec3[] => rooms.flatMap(r => r.surfaces.flatMap(s => s.triangles.flat()));

/** The smallest and largest of each axis. A loop: a spread of every point overflows the stack. */
function boxOf(points: readonly Vec3[]): { min: Vec3; max: Vec3 } {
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

function frameOf(rooms: readonly PlacedRoom[]): Frame {
    const { min, max } = boxOf(pointsOf(rooms));
    const scale = Math.min((VIEW_W - 2 * MARGIN) / (max[0] - min[0]), (VIEW_H - 2 * MARGIN) / (max[2] - min[2]));
    return { scale, tx: VIEW_W / 2 - (scale * (min[0] + max[0])) / 2, ty: VIEW_H / 2 - (scale * (min[2] + max[2])) / 2 };
}

const middleHeight = (room: PlacedRoom): number => {
    const { min, max } = boxOf(pointsOf([room]));
    return (min[1] + max[1]) / 2;
};

/* a drawing takes 100 layers: two a height step, with room to spare */
const HEIGHT_STEPS = 40;

/** The rooms from above, each its own shape, the lowest first so a room over another is on top. */
export function drawFlat(rooms: readonly PlacedRoom[], frame: Frame): FloorplanDrawingOutput {
    const at = ([x, , z]: Vec3) => `${(frame.scale * x + frame.tx).toFixed(1)},${(frame.scale * z + frame.ty).toFixed(1)}`;
    const byHeight = [...rooms].sort((a, b) => middleHeight(a) - middleHeight(b));
    const step = Math.ceil(byHeight.length / HEIGHT_STEPS);
    const layers: FloorplanLayer[] = [];
    for (let i = 0; i < byHeight.length; i += step) {
        const some = byHeight.slice(i, i + step);
        const cells = some.map(r => roomCell(r.index));
        const fill = some.map(r => r.surfaces.flatMap(s => s.triangles.map(t => `M${upright(t).map(at).join('L')}Z`)).join(''));
        const lines = some.map(r => r.surfaces.flatMap(s => s.outlines.map(l => `M${l.map(at).join('L')}`)).join(''));
        layers.push({ paths: fill, fill: '#7a4a1c', fillRule: 'nonzero', cells }, { paths: lines, stroke: '#f0a040', strokeWidth: 1, cells });
    }
    return { width: VIEW_W, height: VIEW_H, layers };
}

/** A triangle wound one way round seen from above, so a floor and the ceiling over it fill as one. */
function upright(t: readonly [Vec3, Vec3, Vec3]): readonly Vec3[] {
    const [a, b, c] = t;
    return (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]) < 0 ? [a, c, b] : t;
}

/* the game's orange map, lit from above so the shape reads */
const shade = (up: number): readonly [number, number, number] => {
    const light = 0.55 + 0.45 * Math.max(0, up);
    return [Math.round(235 * light), Math.round(150 * light), Math.round(60 * light)];
};

/** The rooms as a GS3D mesh, each triangle its room's cell; its atlas is one white square. */
export function buildAreaMesh(rooms: readonly PlacedRoom[]): Uint8Array {
    const triangles = rooms.flatMap(room =>
        room.surfaces.flatMap(s => {
            const isFloor = s.normal[1] > FLOOR_UP;
            return s.triangles.map(points => ({ points, up: s.normal[1], isFloor, cell: roomCell(room.index) }));
        }),
    );
    /* opaque first, as GS3D has them */
    const ordered = [...triangles.filter(t => t.isFloor), ...triangles.filter(t => !t.isFloor)];
    const { min, max } = boxOf(pointsOf(rooms));
    const out = new Uint8Array(HEADER_BYTES + ordered.length * 3 * VERTEX_BYTES);
    const v = new DataView(out.buffer);
    out.set(new TextEncoder().encode('GS3D'));
    v.setUint32(4, 1, true);
    v.setUint32(8, triangles.filter(t => t.isFloor).length * 3, true);
    v.setUint32(12, triangles.filter(t => !t.isFloor).length * 3, true);
    [0, 1, 2].forEach(k => v.setFloat32(16 + k * 4, ((min[k] ?? 0) + (max[k] ?? 0)) / 2, true));
    v.setFloat32(28, Math.hypot(max[0] - min[0], max[2] - min[2]) / 2, true);
    ordered.forEach((t, i) =>
        t.points.forEach((p, k) => {
            const at = HEADER_BYTES + (i * 3 + k) * VERTEX_BYTES;
            p.forEach((n, axis) => v.setFloat32(at + axis * 4, n, true));
            v.setFloat32(at + 12, 0.5, true);
            v.setFloat32(at + 16, 0.5, true);
            /* the texture's place in the atlas: the white square's middle */
            [1, 1, 2, 2].forEach((n, j) => v.setUint16(at + 20 + j * 2, n, true));
            out.set([...shade(t.up), t.isFloor ? OPAQUE : SEE_THROUGH], at + 28);
        }),
    );
    return meshWithCells(indexMesh(out), ordered.map(t => t.cell));
}

const roundWorld = (p: Vec3): [number, number, number] => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 10) / 10];

function pinsOf(room: PlacedRoom): MapLandmark[] {
    const cell = roomCell(room.index);
    return room.objects.map((o, i) => {
        const pin = { id: `${o.kind}_${room.index}_${i}`, world: roundWorld(o.at), cell };
        if (o.kind !== 'door') return { ...pin, label: STATION_LABELS[o.kind], kind: 'poi' as const };
        const tint = DOOR_TINTS[o.opens];
        return { ...pin, label: DOOR_LABELS[o.opens], kind: 'exit' as const, ...(tint ? { tint } : {}) };
    });
}

/**
 * The world as one map floor, its drawing and its mesh. The rooms' names aren't on it: the sdk's
 * `placeNames` take no cell, so a room the player hasn't found would still be named.
 */
export function buildAreaMap(world: PrimeWorld, rooms: readonly PlacedRoom[]): { layer: MapLayer; flat: FloorplanDrawingOutput; mesh: Uint8Array; viewBox: [number, number]; hysteresisMs: number } {
    const frame = frameOf(rooms);
    const layer: MapLayer = {
        id: world.id,
        name: world.name,
        priority: 1,
        rooms: rooms.map(r => r.index),
        svg: `maps/${world.id}.svg`,
        affine: [frame.scale, 0, frame.tx, 0, frame.scale, frame.ty],
        headingOffsetDeg: HEADING_OFFSET_DEG,
        headingSign: HEADING_SIGN,
        landmarks: rooms.flatMap(pinsOf),
        exploredWhen: Object.fromEntries(rooms.map(r => [roomCell(r.index), roomShown(world, r)])),
    };
    return { layer, flat: drawFlat(rooms, frame), mesh: buildAreaMesh(rooms), viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS };
}
