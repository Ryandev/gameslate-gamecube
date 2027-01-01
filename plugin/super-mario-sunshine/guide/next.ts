import { findNextStep, type GameState } from '@mabelguide/sdk';
import { walkthrough } from './walkthrough.js';

/*
 * The step that is Next, as one flag of many: the chat's hints each answer to one. It hangs on the
 * save alone, so it is worked out again only when the save has changed.
 */

export const nextFlag = (step: string): string => `next-${step}`;
const STEP_IDS = walkthrough.chapters.flatMap(c => c.steps).map(s => s.id);

let last: { saved: string; flags: Record<string, boolean> } | undefined;

export function nextFlags(state: GameState, saved: readonly number[]): Record<string, boolean> {
    const key = saved.join();
    if (last?.saved !== key) {
        const next = findNextStep(walkthrough, state, {})?.step.id;
        last = { saved: key, flags: Object.fromEntries(STEP_IDS.map(id => [nextFlag(id), id === next])) };
    }
    return last.flags;
}
