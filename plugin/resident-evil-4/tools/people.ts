import { Bytes, guard } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import type { Point3 } from './collision.js';

/* Who is about, and where: ten lists, one after another as the story goes on (`etc/emleon00.esl`). */

const LISTS = 10;
const ENTRY_BYTES = 0x20;
const MERCHANT = 0x18;
/* the lists keep a place in hundredths of a metre */
const PER_UNIT = 10;

/** The places of a list's merchants, by room. */
export function readMerchants(data: Uint8Array): Array<{ readonly room: number; readonly at: Point3 }> {
    guard(data.length % ENTRY_BYTES === 0, () => `a list of people of ${data.length} bytes`);
    const b = new Bytes(data);
    return Array.from({ length: data.length / ENTRY_BYTES }, (_, i) => i * ENTRY_BYTES)
        .filter(at => b.readUInt8(at) !== 0 && b.readUInt8(at + 1) === MERCHANT)
        .map(at => ({
            room: b.readUInt16BE(at + 0x18),
            at: [b.readInt16BE(at + 0xc) * PER_UNIT, b.readInt16BE(at + 0xe) * PER_UNIT, b.readInt16BE(at + 0x10) * PER_UNIT],
        }));
}

export const merchantsOf = (disc: GcDisc, room: number): Point3[] =>
    Array.from({ length: LISTS }, (_, i) => `etc/emleon${String(i).padStart(2, '0')}.esl`).flatMap(path => readMerchants(disc.read(path)).filter(m => m.room === room).map(m => m.at));
