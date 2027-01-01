/*! Derived from projectPiki/pikmin2 (CC0-1.0): what each result counts and the order the High Scores screen lists them in */
import type { GameState, PackViews } from '@mabelguide/sdk';
import { Unread, type Mem1Reader } from '../gamecube/mem1.js';
import { BEST, CARD_DEBT_PAID, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S } from './addresses.js';
import { metFlag } from './flags.js';
import { PIKMIN2_GAME_ID } from './read.js';

/*
 * The best results of the game's High Scores screen. They go with the memory card and not with a save:
 * one list for the debt paid, one for every treasure found. They travel as the bytes the game writes to
 * the card: for each result its ranks for the debt, then its ranks for the treasures.
 */
export const BEST_SET = 'best';

const WORD = 4;
const RANKS_BYTES = BEST.ranks * WORD;
const NO_RESULT = 0xffffffff;
const HOUR = 60;

/** Empty until the debt has been paid in one of the card's saves, as the game's own screen is. */
export function readBest(r: Mem1Reader): number[] {
    const card = r.u32(r.u32(S.card) + O.r_common);
    if ((r.u8(card + O.r_marks) & CARD_DEBT_PAID) === 0) return [];
    const lists = r.many([r.u32(card + O.r_paid), r.u32(card + O.r_all)], BEST.kinds * WORD);
    const results = r.many(Array.from({ length: BEST.kinds }, (_, kind) => lists.map(list => list.readUInt32BE(kind * WORD))).flat(), O.r_bytes);
    if (results.some(result => result.readUInt32BE(O.r_count) !== BEST.ranks)) throw new Unread(`${PIKMIN2_GAME_ID}: a result without its ${BEST.ranks} ranks`);
    const ranks = r.many(results.map(result => result.readUInt32BE(O.r_ranks)), RANKS_BYTES);
    return ranks.flatMap(own => Array.from({ length: RANKS_BYTES }, (_, i) => own.readUInt8(i)));
}

/* by the game's number of each, in the order its screen lists them */
const TIME_PLAYED = 15;
const SHOWN: readonly (readonly [kind: number, title: string])[] = [
    [0, 'Days spent'],
    [8, 'Pikmin lost'],
    [1, 'Lost in battle'],
    [2, 'Left behind'],
    [3, 'Lost to fire'],
    [4, 'Lost to water'],
    [5, 'Lost to electricity'],
    [6, 'Lost to explosions'],
    [7, 'Lost to poison'],
    [14, 'Pikmin born'],
    [10, 'Red Pikmin born'],
    [11, 'Yellow Pikmin born'],
    [9, 'Blue Pikmin born'],
    [13, 'White Pikmin born'],
    [12, 'Purple Pikmin born'],
    [TIME_PLAYED, 'Time played'],
];
const LISTS = ['To pay the debt', 'To find every treasure'] as const;

/* another save's results don't tell this one of the colours nobody expects; nor does their sum, which the others fall short of */
const NEEDS_MET: Readonly<Partial<Record<number, readonly string[]>>> = {
    12: [metFlag('purple')],
    13: [metFlag('white')],
    14: [metFlag('purple'), metFlag('white')],
};

/* a phone breaks the line between the two lists, never between a list and its numbers */
const unbroken = (text: string): string => text.replaceAll(' ', '\u00a0');

const asTime = (minutes: number): string => `${Math.floor(minutes / HOUR)}:${String(minutes % HOUR).padStart(2, '0')}`;

/** What the ranks of one result say, best first; an empty rank says nothing. */
function ranksOf(bytes: readonly number[], kind: number, list: number): string[] {
    const from = (kind * LISTS.length + list) * RANKS_BYTES;
    return Array.from({ length: BEST.ranks }, (_, rank) => bytes.slice(from + rank * WORD, from + (rank + 1) * WORD).reduce((n, byte) => n * 0x100 + byte, 0))
        .filter(n => n !== NO_RESULT)
        .map(n => (kind === TIME_PLAYED ? asTime(n) : String(n)));
}

/** The list under Missions; none before there is a result. */
export function bestResults({ flags, flagSets }: GameState): PackViews['timelines'] {
    const bytes = flagSets?.[BEST_SET] ?? [];
    if (bytes.length === 0) return [];
    const entries = SHOWN.filter(([kind]) => (NEEDS_MET[kind] ?? []).every(flag => flags[flag] === true)).flatMap(([kind, title]) => {
        const when = LISTS.flatMap((name, list) => {
            const ranks = ranksOf(bytes, kind, list);
            return ranks.length === 0 ? [] : [unbroken(`${name}: ${ranks.join(', ')}`)];
        });
        return when.length === 0 ? [] : [{ id: `best-${kind}`, title, when: when.join(' · '), status: 'done' as const }];
    });
    return entries.length === 0 ? [] : [{ id: BEST_SET, title: 'Best results', subtitle: 'Every save on this memory card, the fewest first', group: 'main', entries }];
}
