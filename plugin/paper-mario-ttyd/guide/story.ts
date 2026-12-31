import type { Condition } from '@mabelguide/sdk';

/*
 * How far the story is, by the game's own counter: every scene that moves the story on sets it, and
 * nothing takes it back. A step of the guide is done once the counter has come to its number, or
 * sooner by a flag of its own or by a thing he keeps for good (walkthrough.ts).
 */
export const STORY = 'story';

/** The story has come at least this far. */
export const past = (step: number): Condition => ({ counter: STORY, gte: step });

/** The step the counter reaches when each star is in Mario's hands. */
export const STAR_TAKEN = { diamond: 56, emerald: 112, gold: 164, ruby: 213, sapphire: 255, garnet: 338, crystal: 373 } as const;
