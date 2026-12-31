import type { CollectibleEntry } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { visitedSet } from '../source.js';
import { namePickup, pickupId, PRIME_PICKUPS, takenWhen, type PickupKind } from '../pickups.js';
import { LISTED_WORLDS, type PrimeWorld } from '../worlds.js';
import { roomCell } from '../../metroid/cells.js';
import { roomShown, type RoomPlace } from './area-map.js';

/*
 * The checklists whose rows name a room, built on the player's PC from the disc's own room names
 * (game text, never committed). A row waits for the game's map to show its room before the lower
 * spoiler levels name it.
 */
export const LISTS_ID = 'lists';
/** The lists of the file, by the catalogue's set id. */
export const LISTED_KINDS = ['missiles', 'energy-tanks', 'power-bombs', 'artifacts'] as const satisfies readonly PickupKind[];

export interface NamedWorld {
    readonly world: PrimeWorld;
    readonly rooms: readonly RoomPlace[];
}

const roomRow = (world: PrimeWorld, room: RoomPlace): CollectibleEntry => ({
    id: roomCell(world.id, room.index),
    name: room.name,
    locationId: world.id,
    collectedBy: { bit: { set: visitedSet(world.id), ...areaBit(room.index) } },
    revealWhen: roomShown(world, room),
    mapCell: roomCell(world.id, room.index),
});

function pickupRows({ world, rooms }: NamedWorld, kind: PickupKind): CollectibleEntry[] {
    const list = PRIME_PICKUPS[world.id].filter(p => namePickup(p).kind === kind);
    return list.flatMap(p => {
        const room = rooms[p.room];
        if (!room) return [];
        const same = list.filter(o => o.room === p.room);
        /* an artifact is known by its name, an expansion only by its room */
        const { itemId, name } = namePickup(p);
        const which = same.length > 1 ? `${room.name}, ${same.indexOf(p) + 1} of ${same.length}` : room.name;
        return [
            {
                id: pickupId(p),
                name: itemId ? name : which,
                locationId: world.id,
                collectedBy: takenWhen(world.id, p),
                revealWhen: roomShown(world, room),
                pinId: pickupId(p),
                where: `In ${room.name}.`,
            },
        ];
    });
}

/** The file the catalogue's lists read, one key a list. */
export function buildLists(worlds: readonly NamedWorld[]): Record<string, CollectibleEntry[]> {
    const listed = LISTED_WORLDS.flatMap(w => worlds.filter(n => n.world.id === w.id));
    return {
        rooms: listed.flatMap(({ world, rooms }) => rooms.map(room => roomRow(world, room))),
        ...Object.fromEntries(LISTED_KINDS.map(kind => [kind, worlds.flatMap(w => pickupRows(w, kind))])),
    };
}
