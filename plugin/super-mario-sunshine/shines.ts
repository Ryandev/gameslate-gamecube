/*! Derived from doldecomp/sms (CC0-1.0): which Shine Sprite each number is (include/System/FlagManagerFlags.hpp) */
import { guard } from '@mabelguide/sdk';
import { SHINES } from './flags.js';

/* What each Shine Sprite is for, by its number: ten to a course, then the plaza's, then 100 coins each. */

const A_COURSE = 10;
const COURSES = 7;
const EPISODES = 8;
const HUNDRED_COINS = 0x64;
const HUNDRED_COINS_COUNT = 8;
/* one course keeps its eight in another order than its episodes */
const OUT_OF_ORDER: Readonly<Record<number, readonly number[]>> = { 6: [1, 4, 3, 6, 5, 2, 7, 8] };
const HIDDEN = 'Hidden: no episode is about it.';
const reds = (episode: number): string => `For the red coins of episode ${episode}.`;
/* the two of each course that no episode is named after */
const EXTRAS: readonly (readonly [string, string])[] = [
    [reds(3), reds(6)],
    [reds(4), 'A second one in episode 2.'],
    [reds(1), HIDDEN],
    [reds(2), reds(6)],
    [reds(2), reds(4)],
    [reds(6), HIDDEN],
    [reds(5), HIDDEN],
];

export function shineWords(no: number): string | undefined {
    if (no >= HUNDRED_COINS && no < HUNDRED_COINS + HUNDRED_COINS_COUNT) return 'For 100 coins.';
    if (no < 0 || no >= Math.min(SHINES, A_COURSE * COURSES)) return undefined;
    const [course, i] = [Math.floor(no / A_COURSE), no % A_COURSE];
    return i < EPISODES ? `Episode ${OUT_OF_ORDER[course]?.[i] ?? i + 1}.` : EXTRAS[course]?.[i - EPISODES];
}

/** The number of the Shine Sprite an episode (from 1) of a course (from 0) gives. */
export function shineOf(course: number, episode: number): number {
    const order = OUT_OF_ORDER[course];
    const i = order ? order.indexOf(episode) : episode - 1;
    guard(course >= 0 && course < COURSES && i >= 0 && i < EPISODES, () => `course ${course} has no episode ${episode}`);
    return course * A_COURSE + i;
}
/** The number of the first or the second of a course's two that no episode is named after. */
export const extraOf = (course: number, which: number): number => course * A_COURSE + EPISODES + which;
/** The number of the one for 100 coins, by course; the plaza's comes after them. */
export const hundredOf = (course: number): number => HUNDRED_COINS + course;
