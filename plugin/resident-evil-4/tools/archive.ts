/*! Derived from adonis-singh/re4 (CC0-1.0): tools/drs.py and tools/motion/archive.py, their description of the archives */
import { Bytes, guard } from '@mabelguide/sdk';
import { findYz2Header, unpackYz2 } from './yz2.js';

/*
 * A room's archive (`St1/r100.das`): a table of records, the first of them the packed body at
 * 0x400. The body, and a room's block file (`r100_00.dat`) as it is, lists its parts: how many,
 * where each starts, and a tag of up to four letters for each.
 */

const BODY_AT = 0x400;
const TAG_BYTES = 4;
const LIST_AT = 0x10;
const PARTS_MAX = 0x400;

export interface ArchivePart {
    readonly tag: string;
    readonly data: Uint8Array;
}

/** The parts a body lists, in its order. */
export function readParts(body: Uint8Array): ArchivePart[] {
    const b = new Bytes(body);
    const count = b.readUInt32BE(0);
    guard(count > 0 && count <= PARTS_MAX && LIST_AT + count * (4 + TAG_BYTES) <= body.length, () => `an archive of ${count} parts`);
    const startOf = (i: number) => b.readUInt32BE(LIST_AT + i * 4);
    return Array.from({ length: count }, (_, i) => {
        const end = i + 1 < count ? startOf(i + 1) : body.length;
        guard(startOf(i) <= end && end <= body.length, () => `part ${i} of the archive runs from ${startOf(i)} to ${end}`);
        const tagAt = LIST_AT + count * 4 + i * TAG_BYTES;
        const tag = b.toString('latin1', tagAt, tagAt + TAG_BYTES).replace(/\0+$/, '');
        return { tag, data: body.subarray(startOf(i), end) };
    });
}

/** A `.das` archive's parts, its body unpacked. */
export function openDas(file: Uint8Array): ArchivePart[] {
    guard(file.length > BODY_AT, 'the archive is shorter than its table');
    const packed = file.subarray(BODY_AT);
    return readParts(findYz2Header(packed) ? unpackYz2(packed) : packed);
}

/** The part with a tag, the first or a later one of them. */
export const findPart = (parts: readonly ArchivePart[], tag: string, nth = 0): Uint8Array | undefined => parts.filter(p => p.tag === tag)[nth]?.data;
