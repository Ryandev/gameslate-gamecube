import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { bossesIn, type Boss } from '../bosses.js';
import { roomId } from '../rooms.js';
import type { Point3 } from './collision.js';

/* Who is about, and where: ten lists, one after another as the story goes on (`etc/emleon00.esl`). */

const LISTS = 10;
const ENTRY_BYTES = 0x20;
const MERCHANT = 0x18;
/* the lists keep a place in hundredths of a metre */
const PER_UNIT = 10;

export interface Person {
    /** its number in the list */
    readonly entry: number;
    /** there from the start; a script sets the others */
    readonly isSet: boolean;
    /** the game's numbers for who it is, and the marks of what it carries */
    readonly kind: number;
    readonly type: number;
    readonly carries: number;
    /** the game's number for what it is doing as it is put there, and for how it behaves */
    readonly begins: number;
    readonly manner: number;
    readonly room: number;
    readonly at: Point3;
}

/** Everybody in a list. */
export function readPeople(data: Uint8Array): Person[] {
    guard(data.length % ENTRY_BYTES === 0, () => `a list of people of ${data.length} bytes`);
    const b = new Bytes(data);
    return Array.from({ length: data.length / ENTRY_BYTES }, (_, i) => i * ENTRY_BYTES)
        .filter(at => b.readUInt8(at + 1) !== 0)
        .map(at => ({
            entry: at / ENTRY_BYTES,
            isSet: b.readUInt8(at) !== 0,
            kind: b.readUInt8(at + 1),
            type: b.readUInt8(at + 2),
            begins: b.readUInt8(at + 3),
            carries: b.readUInt32BE(at + 4),
            manner: b.readUInt8(at + 0xb),
            room: b.readUInt16BE(at + 0x18),
            at: [b.readInt16BE(at + 0xc) * PER_UNIT, b.readInt16BE(at + 0xe) * PER_UNIT, b.readInt16BE(at + 0x10) * PER_UNIT],
        }));
}

const listOf = (disc: GcDisc, list: number): Person[] => readPeople(disc.read(`etc/emleon${String(list).padStart(2, '0')}.esl`));

export const merchantsOf = (disc: GcDisc, room: number): Point3[] =>
    Array.from({ length: LISTS }, (_, i) => i).flatMap(i => listOf(disc, i).filter(m => m.isSet && m.kind === MERCHANT && m.room === room).map(m => m.at));

/** Where each of a room's big fights waits: its first entry's own place, or what one goes to for it. */
export const bossPlaces = (disc: GcDisc, room: number): { readonly boss: Boss; readonly at: Point3 }[] =>
    bossesIn(room).map(boss => {
        const at = listOf(disc, boss.list).find(p => p.entry === (boss.pinnedAt ?? boss.entries[0]) && p.room === room)?.at;
        guardNotNull(at, () => `the disc has no ${boss.id} in ${roomId(room)}`);
        return { boss, at };
    });
