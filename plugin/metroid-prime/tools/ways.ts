import { guardNotNull } from '@mabelguide/sdk';
import { toMapAxes } from '../../metroid/axes.js';
import { inWorld } from '../../metroid/cursor.js';
import type { Pak } from '../../metroid/pak.js';
import type { DoorThere, RoomWays } from '../../metroid/ways.js';
import type { PrimeWorld } from '../worlds.js';
import { barsBothWays, DOOR_KEYS, DOOR_LABELS, type PlacedRoom } from './area-map.js';
import type { DoorKind, MapObject } from './mapa.js';
import { parseMlvl } from './pak.js';

function doorThere({ opens, at }: Extract<MapObject, { readonly kind: 'door' }>): DoorThere {
    const key = DOOR_KEYS[opens];
    return { at, lock: key && { opens: { has: key.item }, label: lookOf(opens) }, barsBothWays: barsBothWays(opens) };
}

const lookOf = (opens: DoorKind): string => `a ${DOOR_LABELS[opens].toLowerCase()}`;

/** A world's rooms, each with its ways out. */
export function readWays(pak: Pak, world: PrimeWorld, rooms: readonly PlacedRoom[]): Map<number, RoomWays> {
    const file = parseMlvl(pak.read('MLVL', world.mlvl)).rooms;
    return new Map(
        rooms.map(({ index, objects }) => {
            const room = file[index];
            guardNotNull(room, () => `${world.name} has no room ${index}`);
            return [
                index,
                {
                    index,
                    docks: room.docks.map(d => ({ to: d.to, at: toMapAxes(inWorld(room.transform, d.at)) })),
                    doors: objects.flatMap(o => (o.kind === 'door' ? [doorThere(o)] : [])),
                },
            ] as const;
        }),
    );
}
