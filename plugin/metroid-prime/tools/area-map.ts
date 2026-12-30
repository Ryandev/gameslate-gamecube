import { guard, guardNotNull, indexMesh, meshWithCells, type Condition, type FloorplanDrawingOutput, type FloorplanLayer, type LocationMeta, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { areaBit, mappedSet, stationFlag, toMapAxes, visitedSet } from '../source.js';
import { namePickup, pickupId, PRIME_PICKUPS, takenWhen, type PickupKind } from '../pickups.js';
import { beenTo, ERRANDS, NEXT_MARKS, STORY, storyPin, type NextMark } from '../guide/story.js';
import { PRIME_WORLDS, type PrimeWorld, type PrimeWorldId } from '../worlds.js';
import { inWorld, parseMapa, type DoorKind, type MapObject, type RoomMap, type Vec3 } from './mapa.js';
import { firstString, parseMapw, parseMlvl, type Pak, type WorldRoom } from './pak.js';
import { readPickups } from './script.js';

/*
 * One world's map from the player's disc: every room as the game's own map screen draws it, on one
 * level, or on each of the world's (worlds.ts). The flat drawing is each room's surfaces seen from above, lowest room first; the mesh is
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

/* named by the look, as the player sees it: what opens it waits until Samus holds it. The colour is
 * in the words only: the core draws a red, blue or purple pin's picture too dark for this pack's ground */
const DOOR_LABELS: Readonly<Record<DoorKind, string>> = {
    any: 'Blue door',
    missile: 'Door behind a missile shield',
    ice: 'White door',
    wave: 'Purple door',
    plasma: 'Red door',
};
const STATION_LABELS = { save: 'Save Station', missiles: 'Missile Station' } as const;

/** A room by its number and name, and what puts it on the game's map. */
export interface RoomPlace {
    readonly index: number;
    readonly name: string;
    readonly shownByStation: boolean;
}

export interface PlacedRoom extends RoomPlace {
    /** in the app's axes: y is up */
    readonly surfaces: ReadonlyArray<{ readonly normal: Vec3; readonly triangles: ReadonlyArray<readonly [Vec3, Vec3, Vec3]>; readonly outlines: ReadonlyArray<readonly Vec3[]> }>;
    readonly objects: readonly MapObject[];
    /** where each pickup the pack knows lies, by its object's id */
    readonly pickups: ReadonlyMap<number, Vec3>;
}

type Located = Pick<PlacedRoom, 'index' | 'name' | 'pickups'>;

function placeRoom({ index, name, pickups }: Located, map: RoomMap, transform: Parameters<typeof inWorld>[0]): PlacedRoom {
    const place = (p: Vec3): Vec3 => toMapAxes(inWorld(transform, p));
    const [rx, ry, rz] = transform;
    /* a direction turns with the room and doesn't move with it */
    const turn = (n: Vec3): Vec3 =>
        toMapAxes(inWorld([[rx[0], rx[1], rx[2], 0], [ry[0], ry[1], ry[2], 0], [rz[0], rz[1], rz[2], 0]], n));
    return {
        index,
        name,
        pickups,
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

interface RoomFiles extends RoomPlace {
    readonly map: RoomMap;
    readonly room: WorldRoom;
}

function readRoomFiles(pak: Pak, world: PrimeWorld): RoomFiles[] {
    const file = parseMlvl(pak.read('MLVL', world.mlvl));
    const maps = parseMapw(pak.read('MAPW', file.mapId));
    guard(maps.length === file.rooms.length, () => `${world.name} has ${file.rooms.length} rooms and ${maps.length} room maps`);
    guard(file.rooms.length === world.rooms, () => `${world.name} has ${file.rooms.length} rooms, not ${world.rooms}`);
    return file.rooms.map((room, index) => {
        const map = parseMapa(pak.read('MAPA', maps[index] ?? 0));
        return { index, name: firstString(pak.read('STRG', room.nameId)), shownByStation: map.shownByStation, map, room };
    });
}

/** A world's rooms, for the lists that name them. */
export const readRoomPlaces = (pak: Pak, world: PrimeWorld): RoomPlace[] =>
    readRoomFiles(pak, world).map(({ index, name, shownByStation }) => ({ index, name, shownByStation }));

/** A world's rooms from its archive, each in its place in the world. */
export const readRooms = (pak: Pak, world: PrimeWorld): PlacedRoom[] =>
    readRoomFiles(pak, world).map(({ index, name, map, room }) =>
        placeRoom({ index, name, pickups: locatePickups(pak, world.id, index, room.areaId) }, map, room.transform),
    );

/** Where the room's own script puts each pickup of the table; a pickup it lacks is a wrong table or disc. */
function locatePickups(pak: Pak, worldId: PrimeWorldId, room: number, areaId: number): Map<number, Vec3> {
    const wanted = PRIME_PICKUPS[worldId].filter(p => p.room === room);
    if (wanted.length === 0) return new Map();
    const placed = readPickups(pak.open('MREA', areaId));
    return new Map(
        wanted.map(p => {
            const found = placed.find(o => o.id === p.object && o.item === p.item);
            guardNotNull(found, `${worldId}: room ${room} has no pickup 0x${p.object.toString(16)}`);
            return [p.object, toMapAxes(found.at)] as const;
        }),
    );
}

/** A room's cell, one no other world has: a list of every world's rooms marks its cells by it. */
export const roomCell = (worldId: PrimeWorldId, index: number): string => `${worldId}_${index}`;

/**
 * The cell a room's pins are in, which nothing is drawn in. A room the game's map doesn't show yet
 * keeps its shape in the outline (`exploredWhen`), but its pins are nothing at all until then, short
 * of Everything (`secretWhen`): a "?" over no room says nothing a player can use.
 */
export const pinCell = (worldId: PrimeWorldId, index: number): string => `pins_${worldId}_${index}`;

/**
 * When the game's own map shows a room: Samus was there, a hint that is due has mapped it, or a used
 * Map Station draws it (CMapWorldInfo::IsAreaVisible, CMapArea::GetIsVisibleToAutoMapper).
 */
export function roomShown(world: PrimeWorld, room: Pick<RoomPlace, 'index' | 'shownByStation'>): Condition {
    const bit = (set: string): Condition => ({ bit: { set, ...areaBit(room.index) } });
    return { any: [bit(visitedSet(world.id)), bit(mappedSet(world.id)), ...(room.shownByStation ? [{ flag: stationFlag(world.id) }] : [])] };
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
export function drawFlat(worldId: PrimeWorldId, rooms: readonly PlacedRoom[], frame: Frame): FloorplanDrawingOutput {
    const at = ([x, , z]: Vec3) => `${(frame.scale * x + frame.tx).toFixed(1)},${(frame.scale * z + frame.ty).toFixed(1)}`;
    const byHeight = [...rooms].sort((a, b) => middleHeight(a) - middleHeight(b));
    const step = Math.ceil(byHeight.length / HEIGHT_STEPS);
    const layers: FloorplanLayer[] = [];
    for (let i = 0; i < byHeight.length; i += step) {
        const some = byHeight.slice(i, i + step);
        const cells = some.map(r => roomCell(worldId, r.index));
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
export function buildAreaMesh(worldId: PrimeWorldId, rooms: readonly PlacedRoom[]): Uint8Array {
    const triangles = rooms.flatMap(room =>
        room.surfaces.flatMap(s => {
            const isFloor = s.normal[1] > FLOOR_UP;
            return s.triangles.map(points => ({ points, up: s.normal[1], isFloor, cell: roomCell(worldId, room.index) }));
        }),
    );
    /* opaque first, as GS3D has them */
    const ordered = [...triangles.filter(t => t.isFloor), ...triangles.filter(t => !t.isFloor)];
    const { min, max } = boxOf(pointsOf(rooms));
    const out = new Uint8Array(HEADER_BYTES + ordered.length * 3 * VERTEX_BYTES);
    const v = new DataView(out.buffer);
    [...'GS3D'].forEach((c, i) => v.setUint8(i, c.charCodeAt(0)));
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

/* each kind's own category, which the map's options show or hide, in a colour that stands out on
 * the pack's dark ground: of the core's tints only orange, yellow and grey lighten the picture there */
const pickupCategory = (kind: PickupKind): Pick<MapLandmark, 'category' | 'tint'> => {
    switch (kind) {
        case 'missiles':
            return { category: 'missiles', tint: 'orange' };
        case 'energy-tanks':
            return { category: 'energy-tanks', tint: 'orange' };
        case 'power-bombs':
            return { category: 'power-bombs', tint: 'orange' };
        case 'artifacts':
            return { category: 'artifacts', tint: 'yellow' };
        case 'upgrades':
            return { category: 'upgrades', tint: 'yellow' };
    }
};

function pickupPins(world: PrimeWorld, room: PlacedRoom): MapLandmark[] {
    return PRIME_PICKUPS[world.id].flatMap(p => {
        const at = room.pickups.get(p.object);
        if (p.room !== room.index || !at) return [];
        const { kind, name } = namePickup(p);
        return [
            {
                id: pickupId(p),
                label: name,
                world: roundWorld(at),
                kind: 'poi',
                cell: pinCell(world.id, room.index),
                ...pickupCategory(kind),
                collectedBy: takenWhen(world.id, p),
                context: `In ${room.name}.`,
            },
        ];
    });
}

function stationPin(world: PrimeWorld, room: PlacedRoom, o: MapObject, kind: Exclude<MapObject['kind'], 'door'>, i: number): MapLandmark {
    const pin = {
        id: `${kind}_${room.index}_${i}`,
        world: roundWorld(o.at),
        cell: pinCell(world.id, room.index),
        context: `In ${room.name}.`,
    };
    if (kind !== 'lift') return { ...pin, label: STATION_LABELS[kind], kind: 'poi', category: 'stations', tint: 'grey' };
    const to = PRIME_WORLDS.find(w => w.id === world.lifts[room.index]);
    guard(to !== undefined, () => `${world.name}: no world for the elevator in room ${room.index}`);
    /* the game's own map names the elevator's room by where it goes, once it shows the room */
    const goal = GOAL_LIFTS.get(roomCell(world.id, room.index));
    return { ...pin, label: `Elevator to ${to.name}`, kind: 'exit', category: 'elevators', ...(goal ? { goal: { locationId: world.id, pinId: goal, always: true } } : {}) };
}

/**
 * Samus has been in the world, or the game's own map shows her a room with an elevator to it, which
 * it names by the world. So the app may name it too, on a device that never saw her there.
 */
export function worldTold(world: PrimeWorld): Condition {
    const lifts = PRIME_WORLDS.flatMap(from =>
        Object.entries(from.lifts).flatMap(([index, to]) => (to === world.id ? [roomShown(from, { index: Number(index), shownByStation: false })] : [])),
    );
    return { any: [beenTo(world.id), ...lifts] };
}

/** One room's side of a door. */
interface DoorSide {
    readonly id: string;
    readonly room: PlacedRoom;
    readonly opens: DoorKind;
    readonly at: Vec3;
}

/* the two rooms' records of one door lie at most 4.3 units apart, two doors at least 20 */
const SAME_DOOR_UNITS = 6;

/** What Samus holds that opens a door, as far as the pack knows; any beam opens the rest. */
const DOOR_KEYS: Readonly<Partial<Record<DoorKind, { readonly item: string; readonly how: string }>>> = {
    missile: { item: 'missile-launcher', how: 'A missile breaks its shield.' },
    ice: { item: 'ice-beam', how: 'The Ice Beam opens it.' },
    wave: { item: 'wave-beam', how: 'The Wave Beam opens it.' },
    plasma: { item: 'plasma-beam', how: 'The Plasma Beam opens it.' },
};

/**
 * A door on the map once, though both of its rooms list it. The side that asks for more is the one
 * drawn, but from a room whose neighbour isn't on the game's map yet the player sees its own side.
 */
export function doorPins(world: PrimeWorld, rooms: readonly PlacedRoom[]): MapLandmark[] {
    const sides = rooms.flatMap(room =>
        room.objects.flatMap((o, i): DoorSide[] => (o.kind === 'door' ? [{ id: `door_${room.index}_${i}`, room, opens: o.opens, at: o.at }] : [])),
    );
    const asksMore = (a: DoorSide, b: DoorSide) => (a.opens === 'any') === (b.opens === 'any') ? a.room.index < b.room.index : b.opens === 'any';
    return sides.flatMap(side => {
        const mate = sides.find(o => o.room !== side.room && Math.hypot(side.at[0] - o.at[0], side.at[1] - o.at[1], side.at[2] - o.at[2]) < SAME_DOOR_UNITS);
        if (!mate) return doorSidePins(world, side, []);
        const own = roomShown(world, side.room);
        const other = roomShown(world, mate.room);
        const hidden: Condition = asksMore(side, mate) ? { all: [other, { not: own }] } : { any: [other, { not: own }] };
        return doorSidePins(world, side, [hidden]);
    });
}

/* a door Samus can't open yet and one she can are two categories: the first is what's in her way */
function doorSidePins(world: PrimeWorld, side: DoorSide, hidden: readonly Condition[]): MapLandmark[] {
    const key = DOOR_KEYS[side.opens];
    const pin = {
        id: side.id,
        label: DOOR_LABELS[side.opens],
        world: roundWorld(side.at),
        cell: pinCell(world.id, side.room.index),
        kind: 'exit' as const,
    };
    const when = (extra: readonly Condition[]) => ([...hidden, ...extra].length > 0 ? { hiddenWhen: { any: [...hidden, ...extra] } } : {});
    if (key === undefined) return [{ ...pin, category: 'doors', context: 'Any beam opens it.', ...when([]) }];
    const has: Condition = { has: key.item };
    const told = { ...pin, context: key.how, contextRevealWhen: has };
    return [
        { ...told, category: 'locked-doors', ...when([has]) },
        { ...told, id: `${side.id}_open`, category: 'doors', ...when([{ not: has }]) },
    ];
}

/* the elevators Next can send her to, by their room's cell: their own pin takes the mark */
const GOAL_LIFTS: ReadonlyMap<string, string> = new Map(STORY.flatMap(p => (storyPin(p).kind === 'lift' ? [[roomCell(p.world, p.room), storyPin(p).pinId] as const] : [])));

/** The marks of the places Next sends Samus to, in the middle of the room, each drawn only while Next is it. */
function goalPins(world: PrimeWorld, room: PlacedRoom): MapLandmark[] {
    const here = (p: { readonly world: PrimeWorldId; readonly room: number }) => p.world === world.id && p.room === room.index;
    const places = [...STORY, ...ERRANDS].filter(p => here(p) && storyPin(p).kind === 'room').map((p): NextMark => {
        const { pinId } = storyPin(p);
        return { pinId, goal: { locationId: p.world, pinId }, world: p.world, room: p.room, label: room.name };
    });
    const marks = [...places, ...NEXT_MARKS.filter(here)];
    if (marks.length === 0) return [];
    const { min, max } = boxOf(pointsOf([room]));
    return marks.map(m => ({
        id: m.pinId,
        label: m.label,
        world: roundWorld([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]),
        kind: 'poi',
        ...(m.ahead ? {} : { cell: pinCell(world.id, room.index) }),
        goal: { ...m.goal },
        ...(m.context ? { context: m.context } : {}),
    }));
}

const pinsOf = (world: PrimeWorld, rooms: readonly PlacedRoom[]): MapLandmark[] => [
    ...doorPins(world, rooms),
    ...rooms.flatMap(room => [
        ...goalPins(world, room),
        ...room.objects.flatMap((o, i) => (o.kind === 'door' ? [] : [stationPin(world, room, o, o.kind, i)])),
        ...pickupPins(world, room),
    ]),
];

/** One level's layer, drawing and mesh, under one id. */
export interface BuiltLevel {
    readonly layer: MapLayer;
    readonly flat: FloorplanDrawingOutput;
    readonly mesh: Uint8Array;
}

export interface BuiltWorld {
    readonly location: LocationMeta;
    readonly levels: readonly BuiltLevel[];
}

/* a level with few doors: the core asks three points of every layer, and draws none of these */
const LAYER_PINS_MIN = 3;
const cornerPins = (rooms: readonly PlacedRoom[]): MapLandmark[] => {
    const { min, max } = boxOf(pointsOf(rooms));
    const corners: Vec3[] = [min, max, [min[0], min[1], max[2]]];
    return corners.map((at, i) => ({ id: `ref_${i}`, label: 'Map corner', world: roundWorld(at), kind: 'calibration' }));
};

function buildLevel(world: PrimeWorld, rooms: readonly PlacedRoom[], frame: Frame, no: number | undefined): BuiltLevel {
    const id = no === undefined ? world.id : `${world.id}-${no}`;
    const pins = pinsOf(world, rooms);
    const pinsWhen = Object.fromEntries(rooms.map(r => [pinCell(world.id, r.index), roomShown(world, r)]));
    const layer: MapLayer = {
        id,
        name: no === undefined ? world.name : `Level ${no}`,
        priority: 1,
        rooms: rooms.map(r => r.index),
        svg: `maps/${id}.svg`,
        affine: [frame.scale, 0, frame.tx, 0, frame.scale, frame.ty],
        headingOffsetDeg: HEADING_OFFSET_DEG,
        headingSign: HEADING_SIGN,
        landmarks: pins.length < LAYER_PINS_MIN ? [...pins, ...cornerPins(rooms)] : pins,
        exploredWhen: { ...Object.fromEntries(rooms.map(r => [roomCell(world.id, r.index), roomShown(world, r)])), ...pinsWhen },
        secretWhen: pinsWhen,
        ...(no === undefined ? {} : { levels: [world.name, `Level ${no}`] }),
    };
    return { layer, flat: drawFlat(world.id, rooms, frame), mesh: buildAreaMesh(world.id, rooms) };
}

/**
 * The world's map, a layer a level, all in one frame so a lift stands at the same spot on both. The
 * rooms' names aren't on it: the sdk's `placeNames` take no cell, so a room the player hasn't found
 * would still be named.
 */
export function buildWorldMap(world: PrimeWorld, rooms: readonly PlacedRoom[]): BuiltWorld {
    const frame = frameOf(rooms);
    const { levels: levelOf } = world;
    if (levelOf) guard(levelOf.length === rooms.length, () => `${world.name} has ${rooms.length} rooms and levels for ${levelOf.length}`);
    const numbers = levelOf ? [...new Set(levelOf)].sort((a, b) => a - b) : [];
    const levels = levelOf
        ? numbers.map(n => buildLevel(world, rooms.filter(r => levelOf[r.index] === n), frame, n + 1))
        : [buildLevel(world, rooms, frame, undefined)];
    return {
        location: { name: world.name, reachedWhen: worldTold(world), map: { viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS, layers: levels.map(l => l.layer) } },
        levels,
    };
}
