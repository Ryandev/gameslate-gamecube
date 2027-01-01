/*! Derived from projectPiki/pikmin (CC0-1.0): the records the memory card keeps, what an empty one holds (GameHiscores, GameRecMinDay, GameRecBornPikmin, GameRecDeadPikmin), and the order the game's own screen shows them in (DrawHiScore), and what it puts in them (makeTotalScoreWindow, GamePrefs::checkIsHiscore) */
import type { GameState, PackViews } from '@mabelguide/sdk';
import type { Mem1Reader } from '../gamecube/mem1.js';
import { PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S } from './addresses.js';

/*
 * The best games on the game's own records screen. They go with the memory card and not with a save.
 * They travel as the bytes the game keeps. The decompilation calls the second kind "born", but the game
 * writes the Pikmin alive at the end there; and it counts the lost only of a game with every part home.
 * Each kind is ranked by itself, so the first of each need not be one game. Challenge Mode's records aren't among them.
 */
export const BEST_SET = 'best';

const WORD = 4;
const RANKS = 5;
const BEST_BYTES = (2 + 1 + 1) * RANKS * WORD;
/** what the game writes for a rank nobody has: of lost Pikmin, the most; of all else, none */
const NONE_LOST_YET = 9999;

export function readBest(r: Mem1Reader): number[] {
    const kept = r.bytes(S.gameflow + O.f_best, BEST_BYTES);
    return Array.from({ length: BEST_BYTES }, (_, i) => kept.readUInt8(i));
}

interface Best {
    readonly games: readonly { readonly parts: number; readonly days: number }[];
    readonly alive: readonly number[];
    readonly lost: readonly number[];
}

/** The ranks somebody has, best first. */
export function bestOf(bytes: readonly number[]): Best {
    const word = (i: number): number => bytes.slice(i * WORD, (i + 1) * WORD).reduce((n, byte) => n * 0x100 + byte, 0);
    const ranks = Array.from({ length: RANKS }, (_, i) => i);
    return {
        games: ranks.map(i => ({ parts: word(i * 2), days: word(i * 2 + 1) })).filter(g => g.parts > 0),
        alive: ranks.map(i => word(RANKS * 2 + i)).filter(n => n > 0),
        lost: ranks.map(i => word(RANKS * 3 + i)).filter(n => n !== NONE_LOST_YET),
    };
}

/* a phone breaks the line between two results, never inside one */
const unbroken = (text: string): string => text.replaceAll(' ', '\u00a0');

/** The list under Missions; none before a game on this card has ended. */
export function bestResults({ flagSets }: GameState): PackViews['timelines'] {
    const bytes = flagSets?.[BEST_SET] ?? [];
    if (bytes.length === 0) return [];
    const { games, alive, lost } = bestOf(bytes);
    const rows = [
        { id: 'best-parts', title: 'Ship parts, and the days it took', results: games.map(g => unbroken(`${g.parts} in ${g.days} days`)) },
        { id: 'best-alive', title: 'Pikmin at the end', results: alive.map(String) },
        { id: 'best-lost', title: 'Pikmin lost, with all 30 parts home', results: lost.map(String) },
    ];
    const entries = rows.filter(r => r.results.length > 0).map(({ id, title, results }) => ({ id, title, when: results.join(', ') }));
    return entries.length === 0 ? [] : [{ id: BEST_SET, title: 'Best results', subtitle: 'The best five of each on this memory card', group: 'main', entries }];
}
