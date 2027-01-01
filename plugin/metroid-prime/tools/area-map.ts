import { guard, guardNotNull, type Condition, type LocationMeta, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { toMapAxes } from '../../metroid/axes.js';
import { pinCell, roomCell } from '../../metroid/cells.js';
import { inWorld, type Affine3, type Vec3 } from '../../metroid/cursor.js';
import { doorSides, sidesRound, sidesWithShields, type DoorSide } from '../../metroid/doors.js';
import { boxOf, drawLevel, frameOf, HYSTERESIS_MS, placeSurfaces, pointsOf, roundWorld, VIEW_H, VIEW_W, type DrawnRoom } from '../../metroid/draw.js';
import type { Pak } from '../../metroid/pak.js';
import type { RoomToRead } from '../../metroid/rooms/room-file.js';
import { FLAT, floorsOf, pinsRound, type Floor, type Stacks } from '../../metroid/rooms/stacks.js';
import { mappedSet, stationFlag, visitedSet } from '../source.js';
import { namePickup, pickupId, PRIME_PICKUPS, takenWhen, type PickupKind } from '../pickups.js';
import { beenTo, ERRANDS, NEXT_MARKS, STORY, storyPin, type NextMark } from '../guide/story.js';
import { PRIME_WORLDS, type PrimeWorld, type PrimeWorldId } from '../worlds.js';
import { parseMapa, type DoorKind, type MapObject, type RoomMap } from './mapa.js';
import { doorLeads, waysOff, type RoomWays, type WaysOff } from '../../metroid/ways.js';
import { parseMapw } from '../../metroid/room-map.js';
import { firstString, parseMlvl, type WorldRoom } from './pak.js';
import { openRoom } from './room-file.js';
import { findMapStation, readPickups, readStanding } from './script.js';

/*
 * One world's map from the player's disc: where its rooms lie, on how many floors, and what is marked
 * on them. What the rooms look like is drawn from the rooms themselves (metroid/rooms).
 */
/* named by the look, as the player sees it: what opens it waits until Samus holds it. The colour is
 * in the words only: the core draws a red, blue or purple pin's picture too dark for this pack's ground */
export const DOOR_LABELS: Readonly<Record<DoorKind, string>> = {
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

export interface PlacedRoom extends RoomPlace, DrawnRoom {
    readonly objects: readonly MapObject[];
    /** where each pickup the pack knows lies, by its object's id */
    readonly pickups: ReadonlyMap<number, Vec3>;
    /** its Map Station, which the game's own map leaves out */
    readonly mapStation?: Vec3 | undefined;
}

type Located = Pick<PlacedRoom, 'index' | 'name' | 'pickups' | 'mapStation'>;

function placeRoom({ index, name, pickups, mapStation }: Located, map: RoomMap, transform: Affine3): PlacedRoom {
    return {
        index,
        name,
        pickups,
        mapStation,
        shownByStation: map.shownByStation,
        surfaces: placeSurfaces(map.surfaces, transform),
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

/** Each of a world's rooms as the Map's drawing reads it. */
export function roomsToRead(pak: Pak, world: PrimeWorld): (room: PlacedRoom) => RoomToRead {
    const file = parseMlvl(pak.read('MLVL', world.mlvl));
    return ({ index }) => {
        const room = file.rooms[index];
        guardNotNull(room, () => `${world.name} has no room ${index}`);
        const mrea = pak.open('MREA', room.areaId);
        return { open: () => openRoom(mrea), standing: () => readStanding(mrea, room.transform, room.startsOn), doorways: room.docks.map(d => inWorld(room.transform, d.at)) };
    };
}

/** A world's rooms, for the lists that name them. */
export const readRoomPlaces = (pak: Pak, world: PrimeWorld): RoomPlace[] =>
    readRoomFiles(pak, world).map(({ index, name, shownByStation }) => ({ index, name, shownByStation }));

/** A world's rooms from its archive, each in its place in the world. */
export const readRooms = (pak: Pak, world: PrimeWorld): PlacedRoom[] =>
    readRoomFiles(pak, world).map(({ index, name, map, room }) =>
        placeRoom({ index, name, pickups: locatePickups(pak, world.id, index, room.areaId), mapStation: locateMapStation(pak, world, index, room.areaId) }, map, room.transform),
    );

/** The Map Station of a room the world's table says has one. */
function locateMapStation(pak: Pak, world: PrimeWorld, room: number, areaId: number): Vec3 | undefined {
    if (!world.mapStations.includes(room)) return undefined;
    const at = findMapStation(pak.open('MREA', areaId));
    guardNotNull(at, () => `${world.name}: no Map Station in room ${room}`);
    return toMapAxes(at);
}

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

/**
 * When the game's own map shows a room: Samus was there, a hint that is due has mapped it, or a used
 * Map Station draws it (CMapWorldInfo::IsAreaVisible, CMapArea::GetIsVisibleToAutoMapper).
 */
export function roomShown(world: PrimeWorld, room: Pick<RoomPlace, 'index' | 'shownByStation'>): Condition {
    const bit = (set: string): Condition => ({ bit: { set, ...areaBit(room.index) } });
    return { any: [bit(visitedSet(world.id)), bit(mappedSet(world.id)), ...(room.shownByStation ? [{ flag: stationFlag(world.id) }] : [])] };
}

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
    return { ...pin, label: `Elevator to ${to.name}`, kind: 'exit', category: 'elevators', area: to.id, ...(goal ? { goal: { locationId: world.id, pinId: goal, always: true } } : {}) };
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

/** What Samus holds that opens a door, as far as the pack knows; any beam opens the rest. */
export const DOOR_KEYS: Readonly<Partial<Record<DoorKind, { readonly item: string; readonly how: string }>>> = {
    missile: { item: 'missile-launcher', how: 'A missile breaks its shield.' },
    ice: { item: 'ice-beam', how: 'The Ice Beam opens it.' },
    wave: { item: 'wave-beam', how: 'The Wave Beam opens it.' },
    plasma: { item: 'plasma-beam', how: 'The Plasma Beam opens it.' },
};

/** A shield stops her from either side; a door of a beam's colour only from its own. */
export const barsBothWays = (opens: DoorKind): boolean => opens === 'missile';

/** The rooms beside those marks are made for: the floor they are drawn round, or the world's other floors. */
interface Beside {
    readonly round?: readonly PlacedRoom[];
    readonly elsewhere?: readonly PlacedRoom[];
}
const sidesIn = (rooms: readonly PlacedRoom[]): Array<DoorSide<DoorKind>> =>
    rooms.flatMap(room => room.objects.flatMap((o, i) => (o.kind === 'door' ? [{ id: `door_${room.index}_${i}`, room: room.index, opens: o.opens, at: o.at }] : [])));

/** A world's doors, each on the map once: of its two sides, one behind a shield or a beam's colour is drawn. */
export function doorPins(world: PrimeWorld, rooms: readonly PlacedRoom[], off: WaysOff = waysOff([], new Map()), { round, elsewhere = [] }: Beside = {}): MapLandmark[] {
    const sides = round ? sidesRound(sidesIn(rooms), sidesIn(round)) : sidesWithShields(sidesIn(rooms), sidesIn(elsewhere), barsBothWays);
    const shown = (index: number) => roomShown(world, [...rooms, ...elsewhere].find(r => r.index === index) ?? { index, shownByStation: false });
    return doorSides(sides, opens => opens === 'any', shown).flatMap(({ side, hidden }) => doorSidePins(world, side, hidden, off));
}

/* a door Samus can't open yet and one she can are two categories: the first is what's in her way */
function doorSidePins(world: PrimeWorld, side: DoorSide<DoorKind>, hidden: readonly Condition[], off: WaysOff): MapLandmark[] {
    const key = DOOR_KEYS[side.opens];
    const leads = doorLeads(off.door(side.from ?? side.room, side.at), levelsNamed(world));
    const pin = {
        id: side.id,
        label: `${DOOR_LABELS[side.opens]}${leads.says}`,
        world: roundWorld(side.at),
        cell: pinCell(world.id, side.from ?? side.room),
        kind: leads.kind,
        ...leads.opens,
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

/**
 * The marks of the places Next sends Samus to, in the middle of the room, each drawn only while Next is it.
 * A mark is in the room's own cell, not its pins': Next names the place before the game's map shows it, and the
 * step's picture is centred on the mark only where the drawing has its cell. An elevator's own pin takes the
 * mark over once its room is shown.
 */
function goalPins(world: PrimeWorld, room: PlacedRoom): MapLandmark[] {
    const here = (p: { readonly world: PrimeWorldId; readonly room: number }) => p.world === world.id && p.room === room.index;
    const lift = room.objects.find(o => o.kind === 'lift');
    const places = [...STORY, ...ERRANDS].filter(here).map((p): NextMark & { readonly isLift: boolean } => {
        const { pinId, kind } = storyPin(p);
        return { pinId, goal: { locationId: p.world, pinId }, world: p.world, room: p.room, label: room.name, isLift: kind === 'lift' };
    });
    const marks = [...places, ...NEXT_MARKS.filter(here).map(m => ({ ...m, isLift: false }))];
    if (marks.length === 0) return [];
    const { min, max } = boxOf(pointsOf([room]));
    const middle: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    return marks.map(m => ({
        id: m.pinId,
        label: m.label,
        world: roundWorld(m.isLift && lift ? lift.at : middle),
        kind: 'poi',
        ...(m.ahead ? {} : { cell: roomCell(world.id, room.index) }),
        ...(m.isLift ? { hiddenWhen: roomShown(world, room) } : {}),
        goal: { ...m.goal },
        ...(m.context ? { context: m.context } : {}),
    }));
}

const mapStationPin = (world: PrimeWorld, { index, name, mapStation }: PlacedRoom): MapLandmark[] =>
    mapStation ? [{ id: `map_${index}`, label: 'Map Station', world: roundWorld(mapStation), cell: pinCell(world.id, index), context: `In ${name}.`, kind: 'poi', category: 'stations', tint: 'grey' }] : [];

const pinsOf = (world: PrimeWorld, rooms: readonly PlacedRoom[], off: WaysOff, beside: Beside): MapLandmark[] => [
    ...doorPins(world, rooms, off, beside),
    ...rooms.flatMap(room => [
        ...goalPins(world, room),
        ...mapStationPin(world, room),
        ...room.objects.flatMap((o, i) => (o.kind === 'door' ? [] : [stationPin(world, room, o, o.kind, i)])),
        ...pickupPins(world, room),
    ]),
];

/** A room's elevators that stand where `shows` says. */
const liftPins = (world: PrimeWorld, room: PlacedRoom, shows: (at: Vec3) => boolean): MapLandmark[] =>
    room.objects.flatMap((o, i) => (o.kind === 'lift' && shows(o.at) ? [stationPin(world, room, o, o.kind, i)] : []));

/** The floors a world's map has, before anything is read: each one's id and name. */
export function levelsNamed({ id, name, levels }: PrimeWorld): { readonly id: string; readonly name: string }[] {
    /* spread-ok: a level a room, some 40 at most */
    const count = typeof levels === 'number' ? levels : Math.max(...levels) + 1;
    return count === 1 ? [{ id, name }] : Array.from({ length: count }, (_, i) => ({ id: `${id}-${i + 1}`, name: `Level ${i + 1}` }));
}

/** The rooms of each floor: by the world's own levels where it has them, else by what lies over what. */
function floorsIn(world: PrimeWorld, rooms: readonly PlacedRoom[], stacks: Stacks): Floor<PlacedRoom>[] {
    const { levels } = world;
    if (typeof levels === 'number') return floorsOf(rooms, stacks);
    guard(levels.length === rooms.length, () => `${world.name} has ${rooms.length} rooms and levels for ${levels.length}`);
    return levelsNamed(world).map((_, i) => ({ rooms: rooms.filter(r => levels[r.index] === i), around: [] }));
}

export interface WorldLevel {
    readonly layer: MapLayer;
    readonly floor: Floor<PlacedRoom>;
}

export interface BuiltWorld {
    readonly location: LocationMeta;
    readonly levels: readonly WorldLevel[];
}

/**
 * The world's map, a layer a floor, all in one frame so a lift stands at the same spot on each, and
 * each but the game's own levels with the other floors' rooms drawn round its own. The rooms' names aren't on it: the sdk's
 * `placeNames` take no cell, so a room the player hasn't found would still be named.
 */
export function buildWorldMap(world: PrimeWorld, rooms: readonly PlacedRoom[], stacks: Stacks = FLAT, ways: ReadonlyMap<number, RoomWays> = new Map()): BuiltWorld {
    const frame = frameOf(rooms);
    const floors = floorsIn(world, rooms, stacks);
    const named = levelsNamed(world);
    guard(floors.length === named.length, () => `${world.name} has ${floors.length} floors, not ${named.length}`);
    const off = waysOff(floors.map((f, i) => ({ id: named[i]?.id ?? world.id, rooms: f.rooms.map(r => r.index) })), ways);
    const levels = floors.map((floor, i): WorldLevel => {
        const { id, name } = named[i] ?? { id: world.id, name: world.name };
        const layer = drawLevel({
            id,
            name,
            ...(named.length === 1 ? {} : { levels: [world.name, name] }),
            worldId: world.id,
            ...floor,
            frame,
            pins: [...pinsOf(world, floor.rooms, off, { elsewhere: rooms.filter(r => !floor.rooms.includes(r)) }), ...pinsRound({ id, around: floor.around }, stacks, { pinsOf: r => pinsOf(world, r, off, { round: floor.rooms }), liftPins: (room, shows) => liftPins(world, room, shows) })],
            shown: room => roomShown(world, room),
        });
        return { layer, floor };
    });
    return {
        location: { name: world.name, reachedWhen: worldTold(world), map: { viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS, layers: levels.map(l => l.layer) } },
        levels,
    };
}
