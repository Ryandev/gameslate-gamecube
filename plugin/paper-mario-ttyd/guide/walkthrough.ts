import type { Condition, Walkthrough, WalkthroughStep } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import { past } from './story.js';
import { STORY_PARTS, type StoryStep } from './story-steps.js';

/* The story as Next shows it: each step is done by the game's own counter, and is a "?" until it is next. */

const all = STORY_PARTS.flatMap(p => p.steps);

export const stepId = ({ done, room, flag, has }: StoryStep): string => ['s', done, room, flag, has].filter(part => part !== undefined).join('-');

function doneWhen({ done, flag, has }: StoryStep): Condition {
    const sooner: Condition[] = [...(flag === undefined ? [] : [flagSet(flag)]), ...(has === undefined ? [] : [{ has }])];
    return sooner.length === 0 ? past(done) : { any: [...sooner, past(done)] };
}

const byCounterAlone = ({ flag, has }: StoryStep): boolean => flag === undefined && has === undefined;

/** Once every step before it is behind, which is when it is Next: the last one the counter alone tells, and since then each
 * that may be done ahead of its turn. */
function toldWhen(step: StoryStep): Condition {
    const before = all.slice(0, all.indexOf(step));
    const reached = before.reduce((most, s) => (byCounterAlone(s) ? Math.max(most, s.done) : most), 0);
    return { any: [{ all: [past(reached), ...before.filter(s => s.done > reached).map(doneWhen)] }, doneWhen(step)] };
}

function stepOf(step: StoryStep): WalkthroughStep {
    return {
        id: stepId(step),
        title: step.title,
        text: step.text,
        ...(step.room === undefined ? {} : { locationId: step.room }),
        done: doneWhen(step),
        ...(step === all[0] ? {} : { revealWhen: toldWhen(step) }),
        ...(step.needs ? { needs: [...step.needs] } : {}),
        ...(step.pin ? { pinId: step.pin } : {}),
    };
}

export const walkthrough: Walkthrough = {
    chapters: STORY_PARTS.map(({ id, title, steps }) => {
        const start = all.indexOf(steps[0] ?? { done: 0, title: '', text: '' });
        const last = all[start - 1];
        return {
            id,
            title,
            ...(last ? { revealWhen: past(last.done) } : {}),
            steps: steps.map(stepOf),
        };
    }),
};
