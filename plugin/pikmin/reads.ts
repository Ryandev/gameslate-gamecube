import { Unread, type Mem1Reader } from '../gamecube/mem1.js';

export type Vec = readonly [number, number, number];

const WORD = 4;
/* more than any area has: a chain that goes on longer is being changed */
const MOST_LINKS = 400;

export function readVec(r: Mem1Reader, at: number): Vec {
    const read = r.bytes(at, 3 * WORD);
    return [read.readFloatBE(0), read.readFloatBE(WORD), read.readFloatBE(2 * WORD)];
}

export const readFloat = (r: Mem1Reader, at: number): number => r.bytes(at, WORD).readFloatBE(0);

/** The links of a chain from the first, each saying where the next is. */
export function linked(r: Mem1Reader, first: number, next: number): number[] {
    const links: number[] = [];
    for (let link = first; link !== 0; link = r.u32(link + next)) {
        if (links.length === MOST_LINKS) throw new Unread('pikmin: a list without an end');
        links.push(link);
    }
    return links;
}
