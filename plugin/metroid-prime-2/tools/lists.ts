import type { CollectibleEntry } from '@mabelguide/sdk';
import { areaBit } from '../../metroid/area-bits.js';
import { roomCell } from '../../metroid/cells.js';
import { namePickup, pickupId, pickupsIn, takenWhen, type PickupKind } from '../pickups.js';
import { visitedSet } from '../source.js';
import type { Prime2World } from '../worlds.js';
import { roomShown, type PlacedRoom } from './area-map.js';

/*
 * The checklists whose rows name a room, built on the player's PC from the disc's own room names
 * (game text, never committed). A row waits for the game's map to show its room before the lower
 * spoiler levels name it.
 */
export const LISTS_ID = 'lists';
/** The lists of the file, by the catalogue's set id. */
export const LISTED_KINDS = ['energy-tanks', 'missiles', 'power-bombs', 'beam-ammo', 'temple-keys', 'sky-temple-keys'] as const satisfies readonly PickupKind[];

type ListedRoom = Pick<PlacedRoom, 'index' | 'name' | 'dark' | 'shownByStation'>;
export interface NamedWorld {
    readonly world: Prime2World;
    readonly rooms: readonly ListedRoom[];
}

const roomRow = (world: Prime2World, room: ListedRoom): CollectibleEntry => ({
    id: roomCell(world.id, room.index),
    name: room.name,
    locationId: world.id,
    collectedBy: { bit: { set: visitedSet(world.id), ...areaBit(room.index) } },
    revealWhen: roomShown(world, room),
    mapCell: roomCell(world.id, room.index),
});

function pickupRows({ world, rooms }: NamedWorld, kind: PickupKind): CollectibleEntry[] {
    const list = pickupsIn(world.id).filter(p => namePickup(p).kind === kind);
    return list.flatMap(p => {
        const room = rooms.find(r => r.index === p.room);
        if (!room) return [];
        const same = list.filter(o => o.room === p.room);
        /* a key is known by its name, an expansion only by its room */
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
export const buildLists = (worlds: readonly NamedWorld[]): Record<string, CollectibleEntry[]> => ({
    rooms: worlds.flatMap(({ world, rooms }) => rooms.map(room => roomRow(world, room))),
    ...Object.fromEntries(LISTED_KINDS.map(kind => [kind, worlds.flatMap(w => pickupRows(w, kind))])),
});
