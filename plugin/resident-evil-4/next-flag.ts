import { findNextStep, type GameState } from '@mabelguide/sdk';
import { walkthrough } from './guide/walkthrough.js';

/* The step Next is at, as a flag for the chat's own hints to wait on. */

export const nextFlag = (step: string): string => `next.${step}`;

/** The game counts its own chapters, so only the one he is in is looked through. */
export function nextFlagsOf(state: GameState, chapter: number): Record<string, boolean> {
    const now = walkthrough.chapters[chapter];
    const next = now && findNextStep({ chapters: [now] }, state, {});
    return next ? { [nextFlag(next.step.id)]: true } : {};
}
