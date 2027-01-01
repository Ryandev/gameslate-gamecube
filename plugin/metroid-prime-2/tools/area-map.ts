import { guard, guardNotNull, type Condition, type LocationMeta, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { toMapAxes } from '../../metroid/axes.js';
import { pinCell } from '../../metroid/cells.js';
import { inWorld, type Vec3 } from '../../metroid/cursor.js';
import { doorSides, sidesRound, sidesWithShields, type DoorSide } from '../../metroid/doors.js';
import { boxOf, drawLevel, ORANGE, frameOf, HYSTERESIS_MS, placeSurfaces, pointsOf, roundWorld, VIEW_H, VIEW_W, type DrawnRoom, type Frame, type Palette } from '../../metroid/draw.js';
import type { Pak } from '../../metroid/pak.js';
import type { RoomToRead } from '../../metroid/rooms/room-file.js';
import { FLAT, floorsOf, pinsRound, type Floor, type Stacks } from '../../metroid/rooms/stacks.js';
import { doorLeads, nameOfFloor, waysOff, type RoomWays, type FloorName, type WaysOff } from '../../metroid/ways.js';
import { parseMapw } from '../../metroid/room-map.js';
import { STORY, ERRANDS, placeNamed, storyPin } from '../guide/story.js';
import { PRIME2_UPGRADES } from '../items.js';
import { namePickup, pickupId, pickupsIn, takenWhen, type PickupKind } from '../pickups.js';
import { mappedSet, stationFlag, visitedSet } from '../source.js';
import { PRIME2_WORLDS, type Half, type Prime2World, type Prime2WorldId } from '../worlds.js';
import { openRoom } from './room-file.js';
import { findMapStation, readGates, readPickups, readStanding } from './script.js';
import { drawnByStation, firstString, isPlace, parseMapa, parseMlvl, type DoorKind, type MapObject, type StationKind, type WorldRoom } from './world-files.js';

/*
 * One world's maps from the player's disc: every room as the game's own map screen draws it, where
 * it really is. Aether and Dark Aether are two sets of rooms over the same ground, so they are maps
 * of their own in one frame: the same place is the same spot on both. A room
 * under another is a floor further down.
 */
type Translator = 'violet' | 'amber' | 'emerald' | 'cobalt';
/** What a door opens to. A gate goes by its translator, which the game's map doesn't say and the room's script does. */
type Opens = Exclude<DoorKind, 'translator'> | Translator;
export type PlacedObject = Exclude<MapObject, { readonly kind: 'door' }> | { readonly kind: 'door'; readonly opens: Opens; readonly at: Vec3 };

export interface PlacedRoom extends DrawnRoom {
    readonly name: string;
    readonly dark: boolean;
    /** the game's Map Station draws it: an Aether room its map would show */
    readonly shownByStation: boolean;
    readonly objects: readonly PlacedObject[];
    /** where each pickup the pack knows lies, by its object's id */
    readonly pickups: ReadonlyMap<number, Vec3>;
    /** its Map Station, which the game's own map leaves out */
    readonly mapStation?: Vec3 | undefined;
}

/** The Map Station of a room the world's table says has one. */
function locateMapStation(pak: Pak, world: Prime2World, room: number, areaId: number): Vec3 | undefined {
    if (!world.mapStations.includes(room)) return undefined;
    const at = findMapStation(pak.open('MREA', areaId));
    guardNotNull(at, () => `${world.name}: no Map Station in room ${room}`);
    return toMapAxes(at);
}

/** Where the room's own script puts each pickup of the table; a pickup it lacks is a wrong table or disc. */
function locatePickups(pak: Pak, worldId: Prime2WorldId, index: number, { areaId }: WorldRoom): Map<number, Vec3> {
    const wanted = pickupsIn(worldId).filter(p => p.room === index);
    if (wanted.length === 0) return new Map();
    const placed = readPickups(pak.open('MREA', areaId));
    return new Map(
        wanted.map(p => {
            const found = placed.find(o => o.id === p.object && o.item === p.item);
            guardNotNull(found, () => `${worldId}: room ${index} has no pickup 0x${p.object.toString(16)}`);
            return [p.object, toMapAxes(found.at)] as const;
        }),
    );
}

const TRANSLATORS: ReadonlyMap<string, Translator> = new Map([
    ['violet-translator', 'violet'],
    ['amber-translator', 'amber'],
    ['emerald-translator', 'emerald'],
    ['cobalt-translator', 'cobalt'],
]);

/** The room map's objects, a translator gate by the scan nearest to it. */
function placeObjects(pak: Pak, objects: readonly MapObject[], areaId: number): PlacedObject[] {
    const isGate = (o: MapObject) => o.kind === 'door' && o.opens === 'translator';
    const gates = objects.some(isGate) ? readGates(pak.open('MREA', areaId)) : [];
    const translatorAt = (at: Vec3): Translator => {
        const far = (g: { readonly at: Vec3 }) => Math.hypot(g.at[0] - at[0], g.at[1] - at[1], g.at[2] - at[2]);
        const [gate] = [...gates].sort((a, b) => far(a) - far(b));
        const translator = TRANSLATORS.get(PRIME2_UPGRADES.find(i => i.no === gate?.item)?.id ?? '');
        guardNotNull(translator, 'a translator gate without its translator');
        return translator;
    };
    /* a door's place is already the world's, unlike the room's points */
    return objects.map(o => {
        const at = toMapAxes(o.at);
        if (o.kind !== 'door') return { ...o, at };
        return { ...o, at, opens: o.opens === 'translator' ? translatorAt(o.at) : o.opens };
    });
}

/** Each of a world's rooms as the Map's drawing reads it. */
export function roomsToRead(pak: Pak, world: Prime2World): (room: PlacedRoom) => RoomToRead {
    const file = parseMlvl(pak.read('MLVL', world.mlvl));
    return ({ index }) => {
        const room = file.rooms[index];
        guardNotNull(room, () => `${world.name} has no room ${index}`);
        const mrea = pak.open('MREA', room.areaId);
        return { open: () => openRoom(mrea), standing: () => readStanding(mrea, room.startsOn), doorways: room.docks.map(d => inWorld(room.transform, d.at)) };
    };
}

/** A world's rooms from its archive, each in its place, without those a player is never in. */
export function readRooms(pak: Pak, world: Prime2World): PlacedRoom[] {
    const file = parseMlvl(pak.read('MLVL', world.mlvl));
    const maps = parseMapw(pak.read('MAPW', file.mapId));
    guard(maps.length === file.rooms.length, () => `${world.name} has ${file.rooms.length} rooms and ${maps.length} room maps`);
    guard(file.rooms.length === world.rooms, () => `${world.name} has ${file.rooms.length} rooms, not ${world.rooms}`);
    const named = new Set(pak.ids('STRG'));
    return file.rooms.flatMap((room, index) => {
        const name = named.has(room.nameId) ? firstString(pak.read('STRG', room.nameId)) : undefined;
        const map = parseMapa(pak.read('MAPA', maps[index] ?? 0));
        if (name === undefined || !isPlace(name, map)) return [];
        return [
            {
                index,
                name,
                dark: map.dark,
                shownByStation: drawnByStation(map),
                surfaces: placeSurfaces(map.surfaces, room.transform),
                objects: placeObjects(pak, map.objects, room.areaId),
                pickups: locatePickups(pak, world.id, index, room),
                mapStation: locateMapStation(pak, world, index, room.areaId),
            },
        ];
    });
}

/**
 * When the game's own map shows a room: Samus was there, the game has mapped it, or a used Map
 * Station draws it, which it does for Aether's rooms alone (CMapWorldInfo::IsWorldVisible).
 */
export function roomShown(world: Prime2World, room: Pick<PlacedRoom, 'index' | 'shownByStation'>): Condition {
    const bit = (set: string): Condition => ({ bit: { set, ...areaBit(room.index) } });
    return { any: [bit(visitedSet(world.id)), bit(mappedSet(world.id)), ...(room.shownByStation ? [{ flag: stationFlag(world.id) }] : [])] };
}

/** Samus has been in the world, or the game's own map shows her a room with an elevator to it, which it names by the world. */
export function worldTold(world: Prime2World): Condition {
    const been = Array.from({ length: world.rooms }, (_, i): Condition => ({ bit: { set: visitedSet(world.id), ...areaBit(i) } }));
    const lifts = PRIME2_WORLDS.filter(w => w !== world).flatMap(from =>
        Object.entries(from.lifts).flatMap(([index, to]) => (to === world.id ? [roomShown(from, { index: Number(index), shownByStation: false })] : [])),
    );
    return { any: [...been, ...lifts] };
}

/* named by the look, as the player sees it: what opens it waits until Samus holds it */
const GATE = 'Translator gate';
export const DOOR_LABELS: Readonly<Record<Opens, string>> = {
    any: 'Blue door',
    missile: 'Door behind a red blast shield',
    'super-missile': 'Door behind a green blast shield',
    seeker: 'Door behind a purple blast shield',
    'power-bomb': 'Door behind a yellow blast shield',
    dark: 'Black door',
    light: 'White door',
    annihilator: 'Grey door',
    violet: GATE,
    amber: GATE,
    emerald: GATE,
    cobalt: GATE,
};

/** What Samus holds that opens a door. Any beam opens a blue one. */
export const DOOR_KEYS: Readonly<Partial<Record<Opens, { readonly item: string; readonly how: string }>>> = {
    missile: { item: 'missile-launcher', how: 'A missile breaks its shield.' },
    'super-missile': { item: 'super-missile', how: 'A Super Missile breaks its shield.' },
    seeker: { item: 'seeker-launcher', how: 'The Seeker Launcher’s five missiles at once break its shield.' },
    'power-bomb': { item: 'power-bomb', how: 'A Power Bomb breaks its shield.' },
    dark: { item: 'dark-beam', how: 'The Dark Beam opens it.' },
    light: { item: 'light-beam', how: 'The Light Beam opens it.' },
    annihilator: { item: 'annihilator-beam', how: 'The Annihilator Beam opens it.' },
    violet: { item: 'violet-translator', how: 'Scan it: the Violet Translator opens it.' },
    amber: { item: 'amber-translator', how: 'Scan it: the Amber Translator opens it.' },
    emerald: { item: 'emerald-translator', how: 'Scan it: the Emerald Translator opens it.' },
    cobalt: { item: 'cobalt-translator', how: 'Scan it: the Cobalt Translator opens it.' },
};

function doorSidePins({ world, off, floors }: Leads, side: DoorSide<Opens>, hidden: readonly Condition[]): MapLandmark[] {
    const leads = doorLeads(off.door(side.from ?? side.room, side.at), floors);
    const pin = { id: side.id, label: `${DOOR_LABELS[side.opens]}${leads.says}`, world: roundWorld(side.at), cell: pinCell(world.id, side.from ?? side.room), kind: leads.kind, ...leads.opens };
    const when = (extra: readonly Condition[]) => ([...hidden, ...extra].length > 0 ? { hiddenWhen: { any: [...hidden, ...extra] } } : {});
    const key = DOOR_KEYS[side.opens];
    if (key === undefined) return [{ ...pin, category: 'doors', context: 'Any beam opens it.', ...when([]) }];
    /* a door Samus can't open yet and one she can are two categories: the first is what's in her way */
    const has: Condition = { has: key.item };
    const told = { ...pin, context: key.how, contextRevealWhen: has };
    return [
        { ...told, category: 'locked-doors', ...when([has]) },
        { ...told, id: `${side.id}_open`, category: 'doors', ...when([{ not: has }]) },
    ];
}

const SHIELDS: ReadonlySet<string> = new Set(['missile', 'super-missile', 'seeker', 'power-bomb']);
/** A shield stops her from either side; a door of a beam's colour only from its own. */
export const barsBothWays = (opens: Opens): boolean => SHIELDS.has(opens);

/** The rooms beside those marks are made for: the floor they are drawn round, or the half's other floors. */
interface Beside {
    readonly round?: readonly PlacedRoom[];
    readonly elsewhere?: readonly PlacedRoom[];
}
const sidesIn = (rooms: readonly PlacedRoom[]): Array<DoorSide<Opens>> =>
    rooms.flatMap(room => room.objects.flatMap((o, i) => (o.kind === 'door' ? [{ id: `door_${room.index}_${i}`, room: room.index, opens: o.opens, at: o.at }] : [])));

/** A floor's doors, each on the map once: of its two sides, one that asks for more than a beam is drawn. */
function doorPins(leads: Leads, rooms: readonly PlacedRoom[], { round, elsewhere = [] }: Beside): MapLandmark[] {
    const { world } = leads;
    const sides = round ? sidesRound(sidesIn(rooms), sidesIn(round)) : sidesWithShields(sidesIn(rooms), sidesIn(elsewhere), barsBothWays);
    const shown = (index: number) => roomShown(world, [...rooms, ...elsewhere].find(r => r.index === index) ?? { index, shownByStation: false });
    return doorSides(sides, opens => opens === 'any', shown).flatMap(({ side, hidden }) => doorSidePins(leads, side, hidden));
}

/* each kind's own category, which the map's options show or hide, in a tint that stands out on the
 * pack's dark ground, as the first game's */
const pickupCategory = (kind: PickupKind): Pick<MapLandmark, 'category' | 'tint'> => {
    switch (kind) {
        case 'missiles':
            return { category: 'missiles', tint: 'orange' };
        case 'energy-tanks':
            return { category: 'energy-tanks', tint: 'orange' };
        case 'power-bombs':
            return { category: 'power-bombs', tint: 'orange' };
        case 'beam-ammo':
            return { category: 'beam-ammo', tint: 'orange' };
        case 'temple-keys':
        case 'sky-temple-keys':
            return { category: 'keys', tint: 'yellow' };
        case 'upgrades':
            return { category: 'upgrades', tint: 'yellow' };
    }
};

function pickupPins(world: Prime2World, room: PlacedRoom): MapLandmark[] {
    return pickupsIn(world.id).flatMap(p => {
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
                context: isOffMap(room, at) ? `In a part of ${room.name} the game’s own map leaves out.` : `In ${room.name}.`,
            },
        ];
    });
}

/* a pickup in a tunnel the room's map has no shape for: the nearest of the others is well inside this */
const OFF_MAP_UNITS = 20;
/** How far outside its room's shape on the page a pickup must lie for its pin to say so. */
function isOffMap(room: PlacedRoom, [x, , z]: Vec3): boolean {
    const { min, max } = boxOf(pointsOf([room]));
    return Math.max(min[0] - x, x - max[0], min[2] - z, z - max[2]) > OFF_MAP_UNITS;
}

/** Whether Next can send Samus to the room, and the mark it is by. */
const goalIn = (world: Prime2World, room: Pick<PlacedRoom, 'index'>): { readonly locationId: string; readonly pinId: string } | undefined => {
    const place = [...STORY, ...ERRANDS].find(p => p.world === world.id && p.room === room.index);
    return place && { locationId: world.id, pinId: storyPin(place) };
};

/**
 * The mark of a place Next sends Samus to, drawn only while Next is it. It has no cell: the game
 * draws the room hours after its story names it, and which way to go is what the player asks. Where
 * the room has an elevator, that pin takes the mark over once the room is shown.
 */
function goalPins(world: Prime2World, room: PlacedRoom): MapLandmark[] {
    const goal = goalIn(world, room);
    if (!goal) return [];
    const { min, max } = boxOf(pointsOf([room]));
    const lift = room.objects.find(o => o.kind === 'lift');
    const middle: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    return [{ id: goal.pinId, label: room.name, world: roundWorld(lift?.at ?? middle), kind: 'poi', goal, ...(lift ? { hiddenWhen: roomShown(world, room) } : {}) }];
}

/** An elevator opens the world it goes to; not as its own place, for three of a world's may go to one. */
function liftArea(world: Prime2World, room: PlacedRoom): { area?: string } {
    const to = world.lifts[room.index];
    return to === undefined || to === world.id ? {} : { area: to };
}

/** A world, where its ways off a floor lead, and when a floor of it is told of. */
interface Leads {
    readonly world: Prime2World;
    readonly floors: readonly FloorName[];
    readonly off: WaysOff;
    readonly told: (floor: string) => Condition | undefined;
}

function liftLabel({ world, off, floors }: Leads, room: PlacedRoom): string {
    const to = PRIME2_WORLDS.find(w => w.id === world.lifts[room.index]);
    guardNotNull(to, () => `${world.name}: no world for the elevator in room ${room.index}`);
    const floor = off.lift(room.index);
    if (to === world) return `Elevator to ${floor === undefined ? 'another floor' : nameOfFloor(floors, floor)}`;
    return `Elevator to ${room.dark ? to.darkName : to.name}`;
}

/* the first Luminoth she meets tells her what the dark side is, and then sends her to Agon */
const [FIRST_TALK_RAISES] = STORY.filter(p => p.id === 'agon-elevator');
guardNotNull(FIRST_TALK_RAISES, 'no place after the first talk');
const DARK_NAMED = placeNamed(FIRST_TALK_RAISES);

/**
 * A portal goes by what it opens. Until she has been told of the other half it is a portal and no more; its two
 * marks are at one spot, and only one is ever drawn.
 */
function portalPins({ floors, off, told }: Leads, room: PlacedRoom, pin: Pick<MapLandmark, 'id' | 'world' | 'cell' | 'context'>): MapLandmark[] {
    const floor = off.portal(room.index);
    const portal = { ...pin, kind: 'exit', category: 'portals' } as const;
    if (floor === undefined) return [{ ...portal, label: 'Portal' }];
    const known: MapLandmark = { ...portal, label: `To ${nameOfFloor(floors, floor)}`, opensFloor: floor };
    const isTold = told(floor);
    return isTold ? [{ ...portal, label: 'Portal', hiddenWhen: isTold }, { ...known, id: `${pin.id}_known`, hiddenWhen: { not: isTold } }] : [known];
}

function stationPins(leads: Leads, room: PlacedRoom, { kind, at }: { readonly kind: StationKind; readonly at: Vec3 }, i: number): MapLandmark[] {
    const { world, off } = leads;
    const pin = { id: `${kind}_${room.index}_${i}`, world: roundWorld(at), cell: pinCell(world.id, room.index), context: `In ${room.name}.` };
    const goal = goalIn(world, room);
    const floor = off.lift(room.index);
    switch (kind) {
        case 'lift':
            return [{ ...pin, label: liftLabel(leads, room), kind: 'exit', category: 'elevators', ...liftArea(world, room), ...(floor === undefined ? {} : { opensFloor: floor }), ...(goal ? { goal: { ...goal, always: true } } : {}) }];
        case 'portal':
            return portalPins(leads, room, pin);
        case 'save':
            return [{ ...pin, label: 'Save Station', kind: 'poi', category: 'stations', tint: 'grey' }];
        case 'ammo':
            return [{ ...pin, label: 'Ammo Station', kind: 'poi', category: 'stations', tint: 'grey' }];
    }
}

const mapStationPin = (world: Prime2World, { index, name, mapStation }: PlacedRoom): MapLandmark[] =>
    mapStation ? [{ id: `map_${index}`, label: 'Map Station', world: roundWorld(mapStation), cell: pinCell(world.id, index), context: `In ${name}.`, kind: 'poi', category: 'stations', tint: 'grey' }] : [];

const pinsOf = (leads: Leads, rooms: readonly PlacedRoom[], beside: Beside): MapLandmark[] => [
    ...doorPins(leads, rooms, beside),
    ...rooms.flatMap(room => [...goalPins(leads.world, room), ...mapStationPin(leads.world, room), ...room.objects.flatMap((o, i) => (o.kind === 'door' ? [] : stationPins(leads, room, o, i))), ...pickupPins(leads.world, room)]),
];

/** A floor of Dark Aether is told of once the game shows a room on it, or has sent Samus to one. */
function darkTold(world: Prime2World, floor: readonly PlacedRoom[]): Condition {
    const on = new Set(floor.map(r => r.index));
    return { any: [...floor.map(r => roomShown(world, r)), ...STORY.filter(p => p.world === world.id && on.has(p.room)).map(placeNamed)] };
}

/* Dark Aether in violet, so a look says which half is up; light enough to stand out on the pack's ground */
const VIOLET: Palette = { fill: '#54407f', line: '#b79cf0' };

interface HalfFloor extends Floor<PlacedRoom> {
    readonly id: string;
    readonly name: string;
}

/** A half's floors, by what lies over what. */
function halfFloors(world: Prime2World, half: { readonly id: Half; readonly name: string }, rooms: readonly PlacedRoom[], stacks: Stacks): HalfFloor[] {
    const floors = floorsOf(rooms, stacks);
    return floors.map((floor, i) => {
        const { suffix, name } = floorNamed(half.name, i, floors.length);
        return { ...floor, id: `${world.id}-${half.id}${suffix}`, name };
    });
}

interface Placing {
    readonly frame: Frame;
    readonly stacks: Stacks;
}

/** A room's lifts that stand where `shows` says. */
const liftPins = (leads: Leads, room: PlacedRoom, shows: (at: Vec3) => boolean): MapLandmark[] =>
    room.objects.flatMap((o, i) => (o.kind === 'lift' && shows(o.at) ? stationPins(leads, room, o, i) : []));

export interface WorldLevel {
    readonly layer: MapLayer;
    readonly floor: Floor<PlacedRoom>;
    readonly palette: Palette;
}

const HALVES = { aether: { id: 'aether', name: 'Aether' }, dark: { id: 'dark', name: 'Dark Aether' } } as const;

/** A floor's name, short: a phone's list of floors cuts a longer one before its number; and what its id ends with. */
const floorNamed = (half: string, i: number, count: number) => (count > 1 ? { suffix: `-${i + 1}`, name: `${half} ${i + 1}` } : { suffix: '', name: half });

/** The floors a world's map has, before anything is read: each one's id and name. */
export const floorsNamed = (world: Prime2World): { readonly id: string; readonly name: string; readonly dark: boolean }[] =>
    Object.values(HALVES).flatMap(half =>
        Array.from({ length: world.floors[half.id] }, (_, i) => {
            const { suffix, name } = floorNamed(half.name, i, world.floors[half.id]);
            return { id: `${world.id}-${half.id}${suffix}`, name, dark: half.id === 'dark' };
        }),
    );

function buildHalf(leads: Leads, half: { readonly id: Half }, { frame, stacks }: Placing, floors: readonly HalfFloor[]): WorldLevel[] {
    const { world } = leads;
    /* of its own half alone: the two lie over each other, door over door */
    const all = floors.flatMap(f => f.rooms);
    return floors.map(({ id, name, rooms: floor, around }) => {
        const drawn = drawLevel({
            id,
            name,
            levels: [world.name, name],
            worldId: world.id,
            rooms: floor,
            around,
            frame,
            pins: [...pinsOf(leads, floor, { elsewhere: all.filter(r => !floor.includes(r)) }), ...pinsRound({ id, around }, stacks, { pinsOf: r => pinsOf(leads, r, { round: floor }), liftPins: (room, shows) => liftPins(leads, room, shows) })],
            shown: room => roomShown(world, room),
        });
        const layer = half.id === 'dark' ? { ...drawn, revealWhen: darkTold(world, floor) } : drawn;
        return { layer, floor: { rooms: floor, around }, palette: half.id === 'dark' ? VIOLET : ORANGE };
    });
}

export interface BuiltWorld {
    readonly location: LocationMeta;
    readonly levels: readonly WorldLevel[];
}

export function buildWorldMap(world: Prime2World, rooms: readonly PlacedRoom[], stacks: Stacks = FLAT, ways: ReadonlyMap<number, RoomWays> = new Map()): BuiltWorld {
    const placing = { frame: frameOf(rooms), stacks };
    const [aether, dark] = [halfFloors(world, HALVES.aether, rooms.filter(r => !r.dark), stacks), halfFloors(world, HALVES.dark, rooms.filter(r => r.dark), stacks)];
    const leads: Leads = {
        world,
        floors: [...aether, ...dark],
        off: waysOff([...aether, ...dark].map(f => ({ id: f.id, rooms: f.rooms.map(r => r.index) })), ways),
        /* of the dark side by her first talk, or by being there */
        told: id => {
            const floor = dark.find(f => f.id === id);
            return floor && { any: [DARK_NAMED, darkTold(world, floor.rooms)] };
        },
    };
    const levels = [...buildHalf(leads, HALVES.aether, placing, aether), ...buildHalf(leads, HALVES.dark, placing, dark)];
    return {
        location: { name: world.name, reachedWhen: worldTold(world), map: { viewBox: [VIEW_W, VIEW_H], hysteresisMs: HYSTERESIS_MS, layers: levels.map(l => l.layer) } },
        levels,
    };
}
