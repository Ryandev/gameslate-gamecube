import type { Condition } from '@mabelguide/sdk';
import { beenIn } from './marks.js';
import type { FoeId } from './foes.js';

/*
 * The big fights: the room each is in, and its entry in the game's lists of who is about. The game keeps a
 * mark for every entry that was beaten. Which entry is whose is the disc's (tools/disc.test.ts).
 */

export interface Boss {
    readonly id: string;
    readonly foe: FoeId;
    readonly room: number;
    /** the list, and its entries: beaten once every one of them is */
    readonly list: number;
    readonly entries: readonly number[];
    /** the entry its pin stands at, where its own is off the map: the boat he meets it from */
    readonly pinnedAt?: number;
    /** the game lets him go on without it */
    readonly isOptional?: true;
}

export const BOSSES = [
    { id: 'del-lago', foe: 'del-lago', room: 0x10b, list: 0, entries: [161], pinnedAt: 160 },
    { id: 'quarry-gigante', foe: 'el-gigante', room: 0x119, list: 1, entries: [40] },
    { id: 'bella-sisters', foe: 'bella-sisters', room: 0x11d, list: 1, entries: [230, 236], isOptional: true },
    { id: 'path-gigante', foe: 'el-gigante', room: 0x11e, list: 1, entries: [240], isOptional: true },
    { id: 'bitores-mendez', foe: 'bitores-mendez', room: 0x11f, list: 1, entries: [248, 249] },
    { id: 'verdugo', foe: 'verdugo', room: 0x221, list: 5, entries: [140], isOptional: true },
    { id: 'two-gigantes', foe: 'el-gigante', room: 0x224, list: 5, entries: [200, 201] },
    { id: 'ramon-salazar', foe: 'ramon-salazar', room: 0x228, list: 5, entries: [44] },
    { id: 'u-3', foe: 'u-3', room: 0x31b, list: 7, entries: [20] },
    { id: 'jack-krauser', foe: 'jack-krauser', room: 0x31c, list: 7, entries: [19] },
    { id: 'osmund-saddler', foe: 'osmund-saddler', room: 0x332, list: 7, entries: [169] },
] as const satisfies readonly Boss[];
export type BossId = (typeof BOSSES)[number]['id'];

/** Who he first meets in a room that tells nothing by itself: once one of these is beaten, he knows the kind. */
export const FIRST_OF_A_KIND = [
    { id: 'first-saw', foe: 'dr-salvador', room: 0x101, list: 0, entries: [28] },
    { id: 'second-saw', foe: 'dr-salvador', room: 0x101, list: 0, entries: [60] },
    { id: 'first-garrador', foe: 'garrador', room: 0x201, list: 2, entries: [86] },
    { id: 'first-novistador', foe: 'novistador', room: 0x205, list: 3, entries: [0x6c] },
    { id: 'second-novistador', foe: 'novistador', room: 0x205, list: 3, entries: [0x6d] },
] as const satisfies readonly Boss[];

export const beatenFlag = (id: string): string => `beaten.${id}`;
/* the last one's mark is made as the way out opens, and no save is made after it: being in the next room says it too */
const AFTER_THE_LAST = 0x333;
export const isBeaten = ({ id, room }: Boss): Condition => (room === 0x332 ? { any: [{ flag: beatenFlag(id) }, beenIn(AFTER_THE_LAST)] } : { flag: beatenFlag(id) });
export const bossPin = (id: string): string => `boss_${id}`;
export const bossesIn = (room: number): readonly Boss[] => BOSSES.filter(b => b.room === room);
