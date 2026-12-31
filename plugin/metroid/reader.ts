/*! Derived from PrimeDecomp/prime (CC0-1.0): how its rstl vectors and bit vectors lie in memory */
import { guard } from '@mabelguide/sdk';
import { seqlockSample } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';

/** rstl::vector and rstl::bit_vector, the same in both games (each game's probe checks them). */
export const RSTL = { vec_count: 0x4, vec_items: 0xc, bits_count: 0x0, bits_words: 0x4 } as const;

/* more than any world has: a count past it isn't a list */
const MAX_AREAS = 256;
const WORD_BITS = 32;

export class Reader extends Mem1Reader {
    words(at: number, count: number): number[] {
        if (count === 0) return [];
        const read = this.bytes(at, count * 4);
        return Array.from({ length: count }, (_, i) => read.readUInt32BE(i * 4));
    }

    bits(at: number): number[] {
        const count = this.u32(at + RSTL.bits_count);
        guard(count <= MAX_AREAS, () => `${this.gameId}: ${count} bits for a world's areas`);
        if (count === 0) return [];
        return this.words(this.u32(at + RSTL.bits_words + RSTL.vec_items), Math.ceil(count / WORD_BITS));
    }
}

/** One read whose parts belong together: `frame` counts the game's updates. Null while a part can't be
 * read (a pointer that led nowhere: the game was between two states), so the next poll reads again. */
export function sampleWhole<T>(frame: () => number, read: () => T): T | null {
    try {
        return seqlockSample<T>(frame, read)?.value ?? null;
    } catch (e) {
        if (e instanceof Unread) return null;
        throw e;
    }
}
