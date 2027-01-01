/*! Derived from projectPiki/pikmin2 (CC0-1.0): PlayChallengeGameData, what a memory card keeps of Challenge Mode */
import type { Condition } from '@mabelguide/sdk';
import { Unread, type Mem1Reader } from '../gamecube/mem1.js';
import { LEVEL, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S } from './addresses.js';

/** The levels of Challenge Mode, in the order they open. */
export const LEVELS = [
    'Explorer’s Cave',
    'Novice Training',
    'Lost Toy Box',
    'Creator’s Garden',
    'Green Hole',
    'Hot House',
    'Brawny Abyss',
    'Red Chasm',
    'Trampled Garden',
    'Twilight Garden',
    'Cryptic Cavern',
    'Concrete Maze',
    'Collector’s Room',
    'Dweevil Nest',
    'Cavernous Abyss',
    'Snack Pit',
    'Three Color Training',
    'Hazard Training',
    'Cave of Snarls',
    'The Giant’s Bath',
    'Rumbling Grotto',
    'Subterranean Lair',
    'Hidden Garden',
    'Abduction Den',
    'Secret Testing Range',
    'Breeding Ground',
    'Cave of Pain',
    'Bully Den',
    'Sniper Room',
    'Emperor’s Realm',
] as const;

/** What the card says of each level, a byte a level. Mode and levels go with the memory card, not with a save. */
export const LEVEL_SET = 'challenge';
export const levelIs = (level: number, mark: 'open' | 'cleared' | 'pink'): Condition => ({ bit: { set: LEVEL_SET, index: level, mask: LEVEL[mark] } });

export const countPink = (levels: readonly number[]): number => levels.filter(n => (n & LEVEL.pink) !== 0).length;

const OWN = LEVEL.open | LEVEL.cleared | LEVEL.pink;

/** Every level closed while the mode can't be played: the game keeps its first five open even then. */
export function readLevels(r: Mem1Reader): number[] {
    const own = r.u32(r.u32(S.card) + O.r_common) + O.r_challenge;
    if ((r.u8(own + O.c_marks) & LEVEL.playable) === 0) return LEVELS.map(() => 0);
    const count = r.u32(own + O.c_count);
    if (count !== LEVELS.length) throw new Unread(`pikmin-2: ${count} levels in Challenge Mode, not ${LEVELS.length}`);
    const levels = r.bytes(r.u32(own + O.c_levels), count * O.c_bytes);
    return LEVELS.map((_, i) => levels.readUInt16BE(i * O.c_bytes) & OWN);
}
