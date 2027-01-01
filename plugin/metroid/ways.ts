import { guard, guardNotNull, type AssetOutput, type Condition, type NavArea, type NavLink } from '@mabelguide/sdk';
import { pinCell } from './cells.js';
import type { Vec3 } from './cursor.js';

/*
 * The ways from room to room, for the Map: a route goes by the doorways and the portals, and one to a
 * room on another floor's drawing is a tag that opens it. A world's file says which doorway leads to
 * which; what bars one is the door the game's own map has there.
 */

export interface WorldDock {
    /** the rooms it can open on, and which of their own doorways it is */
    readonly to: ReadonlyArray<{ readonly room: number; readonly dock: number }>;
    /** its middle */
    readonly at: Vec3;
}

/** What a door asks for. */
export interface Lock {
    readonly opens: Condition;
    /** the door, by its look: what opens it is for her to find out */
    readonly label: string;
}

export interface DoorThere {
    readonly at: Vec3;
    readonly lock?: Lock | undefined;
    /** a shield stops her from either side; a door of a beam's colour only from its own */
    readonly barsBothWays: boolean;
}

/** A room and its ways out, every place in the app's axes. */
export interface RoomWays {
    readonly index: number;
    /** Dark Aether's: a doorway to the other half only joins the two, and she goes by a portal */
    readonly dark?: boolean;
    /** where its portals stand; a room she can only come out in has none */
    readonly portals?: readonly Vec3[];
    readonly docks: readonly WorldDock[];
    readonly doors: readonly DoorThere[];
    /** what bars a doorway from either side and isn't on it, by the doorway's number */
    readonly gates?: ReadonlyMap<number, Lock>;
    /** an elevator to a room of the same world */
    readonly lifts?: readonly { readonly at: Vec3; readonly to: number; readonly dest: Vec3 }[];
}

/* a door's mark stands at most 5 units from its doorway's middle; a doorway with none that near is open */
const DOOR_UNITS = 6;
const CENTIMETRES = 100;
const flat = ([x, , z]: Vec3): [number, number] => [Math.round(x * CENTIMETRES) / CENTIMETRES, Math.round(z * CENTIMETRES) / CENTIMETRES];
const apart = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The doorway nearest a place. */
export function nearestDock({ docks }: Pick<RoomWays, 'docks'>, at: Vec3): number {
    const [first] = docks.map((d, i) => ({ i, far: apart(d.at, at) })).sort((a, b) => a.far - b.far);
    guardNotNull(first, 'a room with no doorway');
    return first.i;
}

function barred(locks: readonly Lock[]): Pick<NavLink, 'requires' | 'requiresLabel'> {
    const each = [...new Map(locks.map(l => [l.label, l])).values()];
    const [first] = each;
    if (!first) return {};
    return { requires: each.length === 1 ? first.opens : { all: each.map(l => l.opens) }, requiresLabel: `what opens ${each.map(l => l.label).join(' and ')}` };
}

type FloorOf = (room: number) => { readonly id: string; readonly area: number } | undefined;
type Leaves = Pick<NavLink, 'from' | 'to' | 'toLayer' | 'cell'>;

/** The links out of a room: through each doorway, each portal and its own elevators. */
function linksFrom(worldId: string, room: RoomWays, rooms: ReadonlyMap<number, RoomWays>, floorOf: FloorOf): NavLink[] {
    const here = floorOf(room.index);
    guardNotNull(here, () => `${worldId}: room ${room.index} is on no floor`);
    const leaves = (to: number): Leaves | undefined => {
        const there = floorOf(to);
        return there && { from: here.area, to: there.area, cell: pinCell(worldId, room.index), ...(there.id === here.id ? {} : { toLayer: there.id }) };
    };
    const through = room.docks.flatMap((dock, i) =>
        dock.to.flatMap(({ room: to, dock: far }): NavLink[] => {
            const [link, next] = [leaves(to), rooms.get(to)];
            /* a cutscene's copy of a room is on no map */
            if (!link || !next) return [];
            const at = flat(dock.at);
            const end = next.docks[far];
            guardNotNull(end, () => `${worldId}: room ${to} has no doorway ${far}`);
            if (isAcross(room, next)) return [];
            const near = (d: DoorThere) => apart(d.at, dock.at) < DOOR_UNITS;
            const doors = [...room.doors.filter(near), ...next.doors.filter(d => d.barsBothWays && near(d))];
            const locks = [...doors.map(d => d.lock), room.gates?.get(i), next.gates?.get(far)].filter(l => l !== undefined);
            return [{ ...link, a: at, b: at, kind: room.doors.some(near) ? 'door' : 'walk', ...barred(locks) }];
        }),
    );
    const lifted = (room.lifts ?? []).flatMap(({ at, to, dest }): NavLink[] => {
        const link = leaves(to);
        return link ? [{ ...link, a: flat(at), b: flat(at), kind: 'lift', dest: flat(dest) }] : [];
    });
    const other = acrossFrom(room, rooms);
    const link = other && leaves(other.index);
    /* the halves lie over each other, and she comes out at the same spot or near it */
    const crossed = link ? (room.portals ?? []).map((at): NavLink => ({ ...link, a: flat(at), b: flat(at), kind: 'teleport', dest: flat(at) })) : [];
    return [...through, ...crossed, ...lifted];
}

const isAcross = (a: RoomWays, b: RoomWays): boolean => Boolean(a.dark) !== Boolean(b.dark);

/* two portals this near, one in each half, are the two ends of one */
const SAME_PORTAL_UNITS = 6;

/** The room a room's portals lead to: the one its doorways join it to in the other half. */
function acrossFrom(room: RoomWays, rooms: ReadonlyMap<number, RoomWays>): RoomWays | undefined {
    if (!room.portals?.length) return undefined;
    const joined = new Set(room.docks.flatMap(d => d.to.flatMap(t => rooms.get(t.room) ?? [])).filter(r => isAcross(room, r)));
    guard(joined.size <= 1, () => `room ${room.index}’s portals lead to rooms ${[...joined].map(r => r.index).join(' and ')}`);
    return [...joined][0];
}

/** The room of the other half with a portal at the same spot. One pair is joined by no doorway, so no route goes by it: its mark still says what lies across. */
const oppositeOf = (room: RoomWays, rooms: ReadonlyMap<number, RoomWays>): RoomWays | undefined =>
    [...rooms.values()].find(r => isAcross(room, r) && r.portals?.some(p => room.portals?.some(at => apart(at, p) < SAME_PORTAL_UNITS)));

/** Where the ways out of a room lead that isn't on its own floor. */
export interface WaysOff {
    /** by the doorway a door stands at; `isOnlyWay` when no other of the room's leads there */
    readonly door: (room: number, at: Vec3) => { readonly floor: string; readonly isOnlyWay: boolean } | undefined;
    readonly portal: (room: number) => string | undefined;
    readonly lift: (room: number) => string | undefined;
}

/** A floor of the world's, and what the Map calls it. */
export interface FloorName {
    readonly id: string;
    readonly name: string;
}

/**
 * What a door's mark says of where it goes. To a room on the same drawing it leads nowhere a tap could show, so
 * it is no way out. To another floor it opens it; where the room has a second way there, which the Map may
 * have no mark for, both keep the floor's own tag beside them.
 */
export function doorLeads(to: ReturnType<WaysOff['door']>, floors: readonly FloorName[]): { readonly kind: 'poi' | 'exit'; readonly says: string; readonly opens: { readonly opensFloor?: string } } {
    if (!to) return { kind: 'poi', says: '', opens: {} };
    return { kind: 'exit', says: `, to ${nameOfFloor(floors, to.floor)}`, opens: to.isOnlyWay ? { opensFloor: to.floor } : {} };
}

export function nameOfFloor(floors: readonly FloorName[], id: string): string {
    const floor = floors.find(f => f.id === id);
    guardNotNull(floor, () => `no floor ${id}`);
    return floor.name;
}

export function waysOff(floors: readonly WaysFloor[], rooms: ReadonlyMap<number, RoomWays>): WaysOff {
    const floorOf = new Map(floors.flatMap(f => f.rooms.map(room => [room, f.id] as const)));
    const away = (from: number, to: number | undefined): string | undefined => {
        const floor = to === undefined ? undefined : floorOf.get(to);
        return floor === floorOf.get(from) ? undefined : floor;
    };
    return {
        door: (index, at) => {
            const room = rooms.get(index);
            const leads = (room?.docks ?? []).map(d => ({ at: d.at, floors: d.to.flatMap(t => (room && isAcross(room, rooms.get(t.room) ?? room) ? [] : (away(index, t.room) ?? []))) }));
            const floor = leads.find(d => apart(d.at, at) < DOOR_UNITS && d.floors.length > 0)?.floors[0];
            if (floor === undefined) return undefined;
            const ways = leads.filter(d => d.floors.includes(floor)).length + (room?.lifts ?? []).filter(l => away(index, l.to) === floor).length;
            return { floor, isOnlyWay: ways === 1 };
        },
        portal: index => {
            const room = rooms.get(index);
            return room && away(index, (acrossFrom(room, rooms) ?? oppositeOf(room, rooms))?.index);
        },
        lift: index => away(index, rooms.get(index)?.lifts?.[0]?.to),
    };
}

export interface WaysFloor {
    readonly id: string;
    /** its own rooms, not those drawn round them */
    readonly rooms: readonly number[];
}

/** A world's walk graphs, one a floor: an area a room, in the floor's order. */
export function navsOf(worldId: string, floors: readonly WaysFloor[], rooms: ReadonlyMap<number, RoomWays>, areas: ReadonlyMap<number, NavArea>): AssetOutput[] {
    const places = new Map(floors.flatMap(f => f.rooms.map((room, area) => [room, { id: f.id, area }] as const)));
    return floors.map(floor => {
        const own = floor.rooms.map(index => {
            const [room, area] = [rooms.get(index), areas.get(index)];
            guardNotNull(room, () => `${worldId}: nothing known of room ${index}’s ways`);
            guardNotNull(area, () => `${worldId}: room ${index} has no ground`);
            return { room, area };
        });
        return {
            kind: 'nav',
            id: floor.id,
            graph: { schemaVersion: 1, areas: own.map(o => o.area), links: own.flatMap(o => linksFrom(worldId, o.room, rooms, index => places.get(index))) },
        };
    });
}
