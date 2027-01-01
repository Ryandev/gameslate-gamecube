import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { toMapAxes } from '../../metroid/axes.js';
import { inWorld, type Vec3 } from '../../metroid/cursor.js';
import type { Pak } from '../../metroid/pak.js';
import { nearestDock, type DoorThere, type Lock, type RoomWays, type WorldDock } from '../../metroid/ways.js';
import { visitedSet } from '../source.js';
import { findPrime2World, type Prime2World } from '../worlds.js';
import { DOOR_KEYS, DOOR_LABELS, type PlacedObject, type PlacedRoom } from './area-map.js';
import { readTeleporters } from './script.js';
import { parseMlvl, type WorldFile } from './world-files.js';

type Door = Extract<PlacedObject, { readonly kind: 'door' }>;

const SHIELDS: ReadonlySet<string> = new Set(['missile', 'super-missile', 'seeker', 'power-bomb']);
const GATES: ReadonlySet<string> = new Set(['violet', 'amber', 'emerald', 'cobalt']);

/* a gate is the nearest doorway's, but the Transport Area's stands nearer the one to the Industrial Site, which is open: it bars the way to the ship */
const GATE_BARS: Readonly<Record<string, number>> = { 'temple-grounds:5': 2 };
/* the gate back to where she first came up is down only after she has been past it */
const SHUTS_BEHIND_HER = { room: 'great-temple:2', opens: 'emerald' } as const;

function lockOf({ opens }: Door): Lock | undefined {
    const key = DOOR_KEYS[opens];
    return key && { opens: { has: key.item }, label: `a ${DOOR_LABELS[opens].toLowerCase()}` };
}

function gatesOf(world: Prime2World, index: number, docks: readonly WorldDock[], doors: readonly Door[]): Map<number, Lock> {
    const key = `${world.id}:${index}`;
    return new Map(
        doors.flatMap(door => {
            const lock = lockOf(door);
            if (!GATES.has(door.opens) || !lock) return [];
            const dock = GATE_BARS[key] ?? nearestDock({ docks }, door.at);
            const past = docks[dock]?.to.map((t): Condition => ({ not: { bit: { set: visitedSet(world.id), ...areaBit(t.room) } } })) ?? [];
            const shuts = key === SHUTS_BEHIND_HER.room && door.opens === SHUTS_BEHIND_HER.opens;
            return [[dock, shuts ? { ...lock, opens: { any: [lock.opens, ...past] } } : lock] as const];
        }),
    );
}

const doorThere = (door: Door): DoorThere => ({ at: door.at, lock: lockOf(door), barsBothWays: SHIELDS.has(door.opens) });

/** Where a room's elevators go that stay in the world. */
function innerLifts(pak: Pak, world: Prime2World, { rooms: file }: WorldFile, { index }: PlacedRoom, rooms: readonly PlacedRoom[]): { at: Vec3; to: number; dest: Vec3 }[] {
    if (world.lifts[index] !== world.id) return [];
    const liftIn = (r: number) => {
        const lift = rooms.find(room => room.index === r)?.objects.find(o => o.kind === 'lift');
        guardNotNull(lift, () => `${world.name}: room ${r} has no elevator`);
        return lift.at;
    };
    return readTeleporters(pak.open('MREA', file[index]?.areaId ?? 0)).flatMap(t => {
        if (findPrime2World(t.world) !== world) return [];
        const to = file.findIndex(r => r.areaId === t.area);
        return [{ at: liftIn(index), to, dest: liftIn(to) }];
    });
}

/** A world's rooms, each with its ways out. */
export function readWays(pak: Pak, world: Prime2World, rooms: readonly PlacedRoom[]): Map<number, RoomWays> {
    const file = parseMlvl(pak.read('MLVL', world.mlvl));
    return new Map(
        rooms.map(placed => {
            const { index, objects, dark } = placed;
            const room = file.rooms[index];
            guardNotNull(room, () => `${world.name} has no room ${index}`);
            const docks = room.docks.map(d => ({ to: d.to, at: toMapAxes(inWorld(room.transform, d.at)) }));
            const doors = objects.filter(o => o.kind === 'door');
            return [
                index,
                { index, dark, portals: objects.flatMap(o => (o.kind === 'portal' ? [o.at] : [])), docks, doors: doors.filter(d => !GATES.has(d.opens)).map(doorThere), gates: gatesOf(world, index, docks, doors), lifts: innerLifts(pak, world, file, placed, rooms) },
            ] as const;
        }),
    );
}
