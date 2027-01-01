import type { Condition, GameState } from '@mabelguide/sdk';
import { FLAG_SET, flagSet, SHINES, visitedFlag } from '../flags.js';
import { walkthrough } from '../guide/walkthrough.js';
import { readSunshineRaw, sunshineState } from '../source.js';
import { AREA } from '../stages.js';
import { fakeSunshineMem1, fakeSunshineMemory } from './fake-sunshine.js';

export const stateWith = (flags: readonly number[]): GameState => {
    const raw = readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1({ flags, shines: flags.filter(f => f < SHINES).length })));
    if (!raw) throw new Error('no read');
    return sunshineState(raw, 1);
};
export const steps = walkthrough.chapters.flatMap(c => c.steps);
/** The flags a plain condition asks for: how a made-up player does a step. */
export function flagsOf(c: Condition | undefined): number[] {
    if (!c) return [];
    if ('all' in c) return c.all.flatMap(flagsOf);
    /* a thing done, or whatever only comes after it: he does the thing */
    if ('any' in c) return flagsOf(c.any[0]);
    if ('bit' in c && c.bit.set === FLAG_SET) return Array.from({ length: 1000 }, (_, no) => no).filter(no => JSON.stringify(flagSet(no)) === JSON.stringify(c));
    return [];
}
/** The story played in the guide's own order: the save before each step, the plaza been to from the start. */
export const story = steps.map((step, i) => ({ step, state: stateWith([visitedFlag(AREA.plaza), ...steps.slice(0, i).flatMap(s => flagsOf(s.done))]) }));
