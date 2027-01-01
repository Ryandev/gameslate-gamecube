import type { GameState } from '@mabelguide/sdk';
import { FLAG_BYTES, FLAG_SET } from '../flags.js';
import { STORY } from '../guide/story.js';

/** A game under way, this far into the story and with these saved flags set. */
export const state = (story: number, ...flags: number[]): GameState => {
    const bytes = Array.from({ length: FLAG_BYTES }, (_, i) => flags.filter(f => f >> 3 === i).reduce((n, f) => n | (1 << (f & 7)), 0));
    return { phase: 'in_stage', locationId: 'gor_01', position: null, objectives: {}, flags: {}, provenance: { source: 'ram', asOf: 1 }, counters: { [STORY]: story }, flagSets: { [FLAG_SET]: bytes } };
};
