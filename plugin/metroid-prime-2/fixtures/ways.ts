import { guardNotNull } from '@mabelguide/sdk';
import { toMapAxes } from '../../metroid/axes.js';
import { inWorld, type Vec3 } from '../../metroid/cursor.js';
import type { Pak } from '../../metroid/pak.js';
import { DOOR_KEYS, readRooms, type PlacedRoom } from '../tools/area-map.js';
import { readTeleporters } from '../tools/script.js';
import { parseMlvl, type WorldRoom } from '../tools/world-files.js';
import { findPrime2World, PRIME2_WORLDS, type Prime2World } from '../worlds.js';
import type { Room, Rooms, Way } from './walk.js';

/*
 * Every way out of every room, read off the player's own disc: a doorway with what its door and gate
 * open to, a portal where the game's own map marks one, an elevator. What it can't see is what a room asks between its doorways: a jump,
 * a tunnel, a lock with no door on the game's map.
 */
/* a door's mark stands at most 5 units from its doorway's middle; a doorway with none that near is open */
const DOOR_UNITS = 6;
const SHIELDS: ReadonlySet<string> = new Set(['missile', 'super-missile', 'seeker', 'power-bomb']);
const GATES: ReadonlySet<string> = new Set(['violet', 'amber', 'emerald', 'cobalt']);

/* the Transport Area's gate stands nearest the doorway to the Industrial Site, which she walks out by with no translator: it bars the way to the ship */
const GATE_BARS: Readonly<Record<string, number>> = { 'temple-grounds:5': 2 };
/* the gate back to where she first came up, down only after that: every other way in wants a translator, and she is given her first in there */
const SHUTS_BEHIND_HER = { room: 'great-temple:2', opens: 'emerald' } as const;
/* two rooms a tunnel runs over, with no way between it and the floor: the doorways of the tunnel */
const TUNNELS: Readonly<Record<string, readonly number[]>> = { 'temple-grounds:1': [3, 4], 'temple-grounds:3': [1, 2] };
/* it goes up for the nine keys alone, looked for once she has what the talk before gives her */
const LAST_LIFT = { room: 'temple-grounds:42', needs: ['light-suit'] } as const;

const apart = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const keyOf = (world: Prime2World, room: number): string => `${world.id}:${room}`;
/** The room, or the tunnel over it, by the doorway she comes in or goes out by. */
const partOf = (key: string, dock: number): string => (TUNNELS[key]?.includes(dock) ? `${key}:tunnel` : key);

interface World {
    readonly world: Prime2World;
    readonly pak: Pak;
    readonly file: readonly WorldRoom[];
    readonly rooms: readonly PlacedRoom[];
}

function doorNeeds(key: string, room: PlacedRoom, docks: readonly Vec3[], dock: number, next: PlacedRoom): string[] {
    const at = docks[dock];
    guardNotNull(at, `${key} has no doorway ${dock}`);
    const doors = (r: PlacedRoom) => r.objects.flatMap(o => (o.kind === 'door' && !GATES.has(o.opens) && apart(o.at, at) < DOOR_UNITS ? [o.opens] : []));
    const gates = room.objects.flatMap(o => {
        if (o.kind !== 'door' || !GATES.has(o.opens) || (key === SHUTS_BEHIND_HER.room && o.opens === SHUTS_BEHIND_HER.opens)) return [];
        const nearest = docks.map((d, i) => [apart(d, o.at), i] as const).sort(([a], [b]) => a - b)[0]?.[1];
        return (GATE_BARS[key] ?? nearest) === dock ? [o.opens] : [];
    });
    /* a door of a beam's colour goes by the side she is on; a shield on either side stops her */
    const opens = [...doors(room), ...doors(next).filter(d => SHIELDS.has(d)), ...gates];
    return [...new Set(opens.flatMap(o => DOOR_KEYS[o]?.item ?? []))];
}

/** Where the room's elevator goes. */
function lifts({ pak, world, file }: World, room: PlacedRoom, worlds: readonly World[]): Way[] {
    if (!room.objects.some(o => o.kind === 'lift')) return [];
    const key = keyOf(world, room.index);
    const to = readTeleporters(pak.open('MREA', file[room.index]?.areaId ?? 0)).map(t => {
        const there = worlds.find(w => w.world === findPrime2World(t.world));
        guardNotNull(there, () => `${key}: an elevator to no world`);
        return keyOf(there.world, there.file.findIndex(r => r.areaId === t.area));
    });
    return [...new Set(to)].map(k => ({ to: k, needs: key === LAST_LIFT.room ? LAST_LIFT.needs : [] }));
}

/** Every room of the disc, `world:room`, with its ways out. */
export function readWays(open: (world: Prime2World) => Pak): Rooms {
    const worlds = PRIME2_WORLDS.map((world): World => {
        const pak = open(world);
        return { world, pak, file: parseMlvl(pak.read('MLVL', world.mlvl)).rooms, rooms: readRooms(pak, world) };
    });
    const found = new Map<string, { name: string; ways: Way[] }>();
    for (const w of worlds) {
        for (const room of w.rooms) {
            const key = keyOf(w.world, room.index);
            const raw = w.file[room.index];
            guardNotNull(raw, `${key} isn't in its world`);
            const docks = raw.docks.map(d => toMapAxes(inWorld(raw.transform, d.at)));
            for (const part of new Set([key, ...raw.docks.map((_, i) => partOf(key, i))])) found.set(part, { name: room.name, ways: [] });
            found.get(key)?.ways.push(...lifts(w, room, worlds));
            raw.docks.forEach((dock, i) => {
                for (const { room: index, dock: far } of dock.to) {
                    const next = w.rooms.find(r => r.index === index);
                    /* a cutscene's copy of a room; and a room in the other half she can only come out of */
                    if (!next || (next.dark !== room.dark && !room.objects.some(o => o.kind === 'portal'))) continue;
                    found.get(partOf(key, i))?.ways.push({ to: partOf(keyOf(w.world, index), far), needs: doorNeeds(key, room, docks, i, next) });
                }
            });
        }
    }
    return bothSides(found);
}

/** A gate stands in one room's list, and stops her from the next room too. */
function bothSides(found: ReadonlyMap<string, Room>): Rooms {
    const gates = new Set([...GATES].flatMap(g => `${g}-translator`));
    const gated = (from: string, to: string) => found.get(from)?.ways.filter(w => w.to === to).flatMap(w => w.needs.filter(n => gates.has(n))) ?? [];
    return new Map([...found].map(([key, room]) => [key, { ...room, ways: room.ways.map(w => ({ ...w, needs: [...new Set([...w.needs, ...gated(w.to, key)])] })) }]));
}
