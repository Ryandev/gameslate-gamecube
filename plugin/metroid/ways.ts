import { guardNotNull, type AssetOutput, type Condition, type NavArea, type NavLink } from '@mabelguide/sdk';
import { pinCell } from './cells.js';
import type { Vec3 } from './cursor.js';

/*
 * The ways from room to room, for the Map: a route goes by the doorways, and a doorway or a portal to a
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
    /** Dark Aether's: a doorway between the two halves is a portal */
    readonly dark?: boolean;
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
            if (Boolean(room.dark) !== Boolean(next.dark)) return [{ ...link, a: at, b: at, kind: 'teleport', dest: flat(end.at) }];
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
    return [...through, ...lifted];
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
