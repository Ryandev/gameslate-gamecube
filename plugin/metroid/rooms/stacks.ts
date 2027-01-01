import type { MapLandmark } from '@mabelguide/sdk';
import type { Vec3 } from '../cursor.js';
import { VIEW_W, type DrawnRoom, type Frame } from '../draw.js';
import { windowOf, type MapRoom, type RealRoom } from './real-rooms.js';
import type { Window } from './top-view.js';
import { groundHeights, NOWHERE } from './top-view.js';

/* Which of a world's rooms lie over which, by their ground: what its map needs floors for. */

/* two rooms share a place when this much of the smaller lies under or over the other: a door's sill and a wall don't count */
const STACKED_SHARE = 0.2;
/* metres: a room this little higher at a place is beside it, not over it */
const SILL = 3;

/** How a world's rooms lie over each other. */
export interface Stacks {
    /** How far down a room is in a stack: 0 for one with nothing over it. */
    readonly depthOf: (room: DrawnRoom) => number;
    /** Whether another room lies over a place in it. */
    readonly isUnder: (room: DrawnRoom, at: Vec3) => boolean;
}
/** No room over another. */
export const FLAT: Stacks = { depthOf: () => 0, isUnder: () => false };

export interface Floor<Room> {
    readonly rooms: readonly Room[];
    /** the rest of the world, drawn round these */
    readonly around: readonly Room[];
}

/** The floors of these rooms, from the top: the first has every room with nothing over it, and a room under others is on the next down. */
export function floorsOf<Room extends DrawnRoom>(rooms: readonly Room[], { depthOf }: Stacks): Floor<Room>[] {
    const depths = [...new Set(rooms.map(depthOf))].sort((a, b) => a - b);
    return depths.map(depth => ({ rooms: rooms.filter(r => depthOf(r) === depth), around: rooms.filter(r => depthOf(r) !== depth) }));
}

/** The marks of the rooms round a floor: all of a room with nothing over it, and a lower one's lift where it shows. None opens the floor itself: its own room's mark stands there. */
export const pinsRound = <Room extends DrawnRoom>(
    { id, around }: { readonly id: string; readonly around: readonly Room[] },
    { depthOf, isUnder }: Stacks,
    { pinsOf, liftPins }: { readonly pinsOf: (rooms: readonly Room[]) => MapLandmark[]; readonly liftPins: (room: Room, shows: (at: Vec3) => boolean) => MapLandmark[] },
): MapLandmark[] => [...pinsOf(around.filter(r => depthOf(r) === 0)), ...around.filter(r => depthOf(r) > 0).flatMap(room => liftPins(room, at => !isUnder(room, at)))].filter(p => p.opensFloor !== id);

const meet = (a: Window, b: Window): boolean => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

/** How many rooms of its half of the world lie over each, one over another: a map a level can only show the top one. */
export function stacksOf(rooms: readonly RealRoom<MapRoom>[], frame: Frame): Stacks {
    const seen = rooms.map(r => {
        const w = windowOf(r.ground, frame, 1);
        const at = new Map<number, number>();
        groundHeights(w, r.ground).forEach((h, i) => {
            if (h !== NOWHERE) at.set((w.top + Math.floor(i / w.width)) * VIEW_W + w.left + (i % w.width), h);
        });
        return { room: r.room, w, at };
    });
    const darkOf = new Map(rooms.map(r => [r.room.index, r.room.dark]));
    type Seen = (typeof seen)[number];
    /** by how much a room stands over another where they share a place; undefined where they don't */
    const over = (a: Seen, b: Seen): number | undefined => {
        if (a.room.dark !== b.room.dark || !meet(a.w, b.w)) return undefined;
        let shared = 0;
        let higher = 0;
        for (const [k, h] of a.at) {
            const other = b.at.get(k);
            if (other === undefined) continue;
            shared++;
            higher += h - other;
        }
        return shared > STACKED_SHARE * Math.min(a.at.size, b.at.size) ? higher / shared : undefined;
    };
    const above = new Map(seen.map(b => [b, seen.filter(a => a !== b && (over(a, b) ?? 0) > 0)] as const));
    const depths = new Map<number, number>();
    const depthOf = (s: Seen, under: readonly Seen[]): number => {
        const known = depths.get(s.room.index);
        if (known !== undefined) return known;
        /* a ring of rooms each over the next has no top: cut where it comes round */
        const depth = (above.get(s) ?? []).filter(a => !under.includes(a)).reduce((most, a) => Math.max(most, depthOf(a, [...under, s]) + 1), 0);
        depths.set(s.room.index, depth);
        return depth;
    };
    for (const s of seen) depthOf(s, []);
    return {
        depthOf: room => depths.get(room.index) ?? 0,
        isUnder: (room, [x, y, z]) => {
            const place = Math.floor(z * frame.scale + frame.ty) * VIEW_W + Math.floor(x * frame.scale + frame.tx);
            /* a place's own height, for a room over it is over it by more than a step */
            return seen.some(s => s.room.index !== room.index && s.room.dark === darkOf.get(room.index) && (s.at.get(place) ?? -Infinity) > y + SILL);
        },
    };
}
