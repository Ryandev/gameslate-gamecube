import type { Condition } from '@mabelguide/sdk';

/*
 * The games keep a bit a room (visited, mapped) in 32-bit words, the first room in bit 0; a flag
 * set is bytes.
 */
const BITS_PER_BYTE = 8;
const BYTES_PER_WORD = 4;
const WORD_BITS = 32;
/** Where area `i`'s bit is in either set. */
export const areaBit = (area: number): { index: number; mask: number } => ({ index: Math.floor(area / BITS_PER_BYTE), mask: 1 << area % BITS_PER_BYTE });
const ANY_BIT = 0xff;
/** That any of a set's first `areas` bits is on: Samus has been to some room of a world. */
export const anyArea = (set: string, areas: number): Condition => ({ any: Array.from({ length: Math.ceil(areas / BITS_PER_BYTE) }, (_, index): Condition => ({ bit: { set, index, mask: ANY_BIT } })) });

/* the game's words, bit 0 the first area, as the bytes a flag set is */
export const wordBytes = (words: readonly number[]): number[] =>
    words.flatMap(word => Array.from({ length: BYTES_PER_WORD }, (_, i) => (word >>> (i * BITS_PER_BYTE)) & 0xff));

/** Yes or no a place of a list, as a flag set's bytes. */
export const packBits = (list: readonly boolean[]): number[] =>
    Array.from({ length: Math.ceil(list.length / BITS_PER_BYTE) }, (_, byte) =>
        list.slice(byte * BITS_PER_BYTE, (byte + 1) * BITS_PER_BYTE).reduce((bits, yes, i) => bits | (yes ? 1 << i : 0), 0),
    );

const ROOM_AND_OBJECT = 0x3ffffff;
/** A script object's id without its layer, which the games leave out when they compare two. */
export const withoutLayer = (id: number): number => id & ROOM_AND_OBJECT;

/** The layer of its room's script an object is on, the top bits of its id. */
export const layerOf = (id: number): number => (id >>> 26) & 0x3f;

/** How many rooms of the first `rooms` have their bit set. */
export const countBits = (words: readonly number[], rooms: number): number =>
    Array.from({ length: rooms }, (_, i) => ((words[Math.floor(i / WORD_BITS)] ?? 0) >>> i % WORD_BITS) & 1).filter(bit => bit === 1).length;
