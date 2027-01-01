/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): how a script names a saved flag (include/evt/evt_cmd.h) and where swSet keeps it (src/manager/evtmgr.c) */
import type { Condition } from '@mabelguide/sdk';

/* The game's saved flags, 8192 of them, one bit each: what was picked up, opened or done. */

export const FLAG_SET = 'saved';
export const FLAG_BYTES = 0x400;
const FLAG_COUNT = FLAG_BYTES * 8;
/* a script names flag n as this and n more */
const FLAG_BASE = -130000000;

/** The saved flag a script's word names, if it names one. */
export function flagOf(word: unknown): number | undefined {
    if (typeof word !== 'number') return undefined;
    const flag = word - FLAG_BASE;
    return flag >= 0 && flag < FLAG_COUNT ? flag : undefined;
}

/** The first of the bytes the job in hand keeps its numbers in. */
export const JOB_WORK = 'jobWork';

/** That a flag is set; the reader sends the flags eight to a byte, the first in the lowest bit. */
export const flagSet = (flag: number): Condition => ({ bit: { set: FLAG_SET, index: flag >> 3, mask: 1 << (flag & 7) } });

/**
 * The flags one job of the Trouble Center keeps its own small steps in. Each job clears them all and uses them again
 * (irai_flag_clear in rels/gor/src/gor_irai.c), so none of them says for good that one thing was found.
 */
export const JOB_FLAGS = { first: 5405, count: 17 } as const;
export const isJobFlag = (flag: number): boolean => flag >= JOB_FLAGS.first && flag < JOB_FLAGS.first + JOB_FLAGS.count;

/** Where the flags of each run of things start, and how many there are. */
export const STAR_PIECE_FLAGS = { first: 5567, count: 100 } as const;
export const SHINE_SPRITE_FLAGS = { first: 5525, count: 42 } as const;
/** That Goombella has told of a kind of foe, by the foe's own number. */
export const TATTLED = 4474;
/** That a dish has been cooked once, from the first dish on. */
export const COOKED = { first: 0x41, count: 57 } as const;

/** How many of a run of flags are set, in the bytes the reader sends. */
export function countSet(flags: readonly number[], { first, count }: { readonly first: number; readonly count: number }): number {
    let set = 0;
    for (let flag = first; flag < first + count; flag++) set += ((flags[flag >> 3] ?? 0) >> (flag & 7)) & 1;
    return set;
}
