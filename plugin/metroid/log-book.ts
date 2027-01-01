import { guard, type Bytes, type Condition } from '@mabelguide/sdk';
import { areaBit } from './area-bits.js';
import { RSTL, type Reader } from './reader.js';

/*
 * What Samus has scanned. Both games keep a list of every scan of their disc in the save, in the order of
 * their ids, and how far each has got.
 */
/** The flag set of it, a bit a scan in the list's order. */
export const LOG_SET = 'log';

/* an id and how far its scan has got */
const SCAN_BYTES = 8;
/* the discs have some 850: a count past this isn't a list */
const MAX_SCANS = 4096;

/** Whether each scan of the list at `at` is complete, as `isDone` reads the word after its id. */
export function readScans(r: Reader, at: number, isDone: (scan: Bytes, at: number) => boolean): boolean[] {
    const count = r.u32(at + RSTL.vec_count);
    guard(count <= MAX_SCANS, () => `${count} scans in a Metroid save`);
    if (count === 0) return [];
    const list = r.bytes(r.u32(at + RSTL.vec_items), count * SCAN_BYTES);
    return Array.from({ length: count }, (_, i) => isDone(list, i * SCAN_BYTES + 4));
}

/** That the scan at this place of the list is complete. */
export const scanned = (place: number): Condition => ({ bit: { set: LOG_SET, ...areaBit(place) } });
