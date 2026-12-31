/*! Derived from PrimeDecomp/prime and PrimeDecomp/echoes (CC0-1.0): what a hint's states mean, from their CHintOptions */
import { guard, type Condition } from '@mabelguide/sdk';
import { RSTL, type Reader } from './reader.js';

/*
 * Both games keep a record of their own hints, whether or not the player has them switched on: one
 * state each, in the order of the disc's list.
 */
/** The flag set of the game's hints: a byte a hint, its HINT_STATE. */
export const HINTS_SET = 'hints';
/** CHintOptions' EHintState. The game counts `waiting` down before it shows the hint, and a hint
 * whose place is reached is `done`, raised before or not. */
export const HINT_STATE = { never: 0, waiting: 1, shown: 2, done: 3 } as const;

/* more than either disc has: a count past it isn't a list */
const MAX_HINTS = 64;

/** The state of each of the game's hints, from its CHintOptions at `at`. */
export function readHints(r: Reader, at: number, { game, hintBytes }: { readonly game: string; readonly hintBytes: number }): number[] {
    const count = r.u32(at + RSTL.vec_count);
    guard(count <= MAX_HINTS, () => `${game}: ${count} hints in the save`);
    if (count === 0) return [];
    const read = r.bytes(r.u32(at + RSTL.vec_items), count * hintBytes);
    return Array.from({ length: count }, (_, i) => {
        const state = read.readUInt32BE(i * hintBytes);
        guard(state <= HINT_STATE.done, () => `${game}: hint ${i} is in state ${state}`);
        return state;
    });
}

/* a hint's byte: 1 waiting, 2 shown, 3 done */
const hint = (no: number, mask: number): Condition => ({ bit: { set: HINTS_SET, index: no, mask } });
/** The game has raised it, or dropped it: anything but never. Two bits asked for one by one, so the
 * sdk's walk of a guide (`playAsNext`) makes it waiting, not done. */
export const hintRaised = (no: number): Condition => ({ any: [hint(no, 0b01), hint(no, 0b10)] });
export const hintDone = (no: number): Condition => ({ all: [hint(no, 0b01), hint(no, 0b10)] });
/** Raised and not done with: it waits, or is shown. */
export const hintOpen = (no: number): Condition => ({ all: [hintRaised(no), { not: hintDone(no) }] });
export const hintShown = (no: number): Condition => ({ all: [hint(no, 0b10), { not: hintDone(no) }] });
