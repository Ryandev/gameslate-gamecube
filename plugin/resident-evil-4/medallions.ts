import type { Condition } from '@mabelguide/sdk';
import { anyIn } from './marks.js';
import { furnitureSet, shotBit } from './rooms.js';

/*
 * The fifteen blue medallions: seven on the farm, eight by the church. Each hangs in its room and in
 * that room by night, under one number, and is broken in both once it is shot in either.
 */

export interface Medallion {
    readonly place: 'farm' | 'church';
    readonly rooms: readonly [day: number, night: number];
    /** its number among the room's furniture */
    readonly piece: number;
}

const medallionsAt = (place: Medallion['place'], rooms: Medallion['rooms'], first: number, count: number): Medallion[] => Array.from({ length: count }, (_, i) => ({ place, rooms, piece: first + i }));

export const MEDALLIONS: readonly Medallion[] = [...medallionsAt('farm', [0x103, 0x113], 15, 7), ...medallionsAt('church', [0x108, 0x118], 4, 8)];

/** The rooms one hangs in, by day and by night. */
export const MEDALLION_ROOMS: ReadonlySet<number> = new Set(MEDALLIONS.flatMap(m => m.rooms));

/** As its pin's id on both rooms' maps. */
export const medallionPin = ({ piece }: Medallion): string => `medallion_${piece}`;

export const medallionShot = ({ rooms, piece }: Medallion): Condition => anyIn(rooms.map(r => ({ bit: { set: furnitureSet(r), ...shotBit(piece) } })));

/** How many are shot, from the rooms' own marks. */
export function medallionsShot(rooms: ReadonlyArray<{ readonly room: number; readonly furniture: readonly number[] }>): number {
    const isShot = (m: Medallion): boolean =>
        rooms.some(r => {
            const { index, mask } = shotBit(m.piece);
            return m.rooms.some(no => no === r.room) && ((r.furniture[index] ?? 0) & mask) !== 0;
        });
    return MEDALLIONS.filter(isShot).length;
}
