import type { Condition, Walkthrough, WalkthroughStep } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import { past } from './story.js';
import { STORY_PARTS, type StoryStep } from './story-steps.js';

type StepShow = NonNullable<WalkthroughStep['shows']>[number];

/* The story as Next shows it: each step is done by the game's own counter, and is a "?" until it is next. */

/** Every step, in the story's order. */
export const STEPS = STORY_PARTS.flatMap(p => p.steps);

export const stepId = ({ done, room, flag, has }: StoryStep): string => ['s', done, room, flag, has].filter(part => part !== undefined).join('-');

export function doneWhen({ done, flag, has }: StoryStep): Condition {
    const sooner: Condition[] = [...(flag === undefined ? [] : [flagSet(flag)]), ...(has === undefined ? [] : [{ has }])];
    return sooner.length === 0 ? past(done) : { any: [...sooner, past(done)] };
}

const byCounterAlone = ({ flag, has }: StoryStep): boolean => flag === undefined && has === undefined;

const before = (step: StoryStep): StoryStep[] => STEPS.slice(0, STEPS.indexOf(step));

/** How far the counter is once the steps before this one are behind. */
export const storyBefore = (step: StoryStep): number => before(step).reduce((most, s) => (byCounterAlone(s) ? Math.max(most, s.done) : most), 0);

/** Once every step before it is behind, which is when it is Next: the last one the counter alone tells, and since then each
 * that may be done ahead of its turn. */
export function toldWhen(step: StoryStep): Condition {
    const reached = storyBefore(step);
    return { any: [{ all: [past(reached), ...before(step).filter(s => s.done > reached).map(doneWhen)] }, doneWhen(step)] };
}

/** Its mark on the Map: the thing's own where the room has a pin for it, else one of its own (tools/step-pins.ts). */
const pinOf = (step: StoryStep): string | undefined => step.pin ?? (step.spot === undefined ? undefined : stepPinId(step));
export const stepPinId = (step: StoryStep): string => `step_${stepId(step)}`;

const PERSON = 'who-';
/** The pictures of what it is about: the people's are icons of their page, the rest is what he carries. */
const showsOf = (shows: readonly string[]): StepShow[] => shows.map(id => (id.startsWith(PERSON) ? { icon: id } : { item: id }));

function stepOf(step: StoryStep): WalkthroughStep {
    const pinId = pinOf(step);
    return {
        id: stepId(step),
        title: step.title,
        text: step.text,
        ...(step.room === undefined ? {} : { locationId: step.room }),
        done: doneWhen(step),
        ...(step === STEPS[0] ? {} : { revealWhen: toldWhen(step) }),
        ...(step.needs ? { needs: [...step.needs] } : {}),
        ...(pinId === undefined ? {} : { pinId }),
        ...(step.shows ? { shows: showsOf(step.shows) } : {}),
    };
}

export const walkthrough: Walkthrough = {
    chapters: STORY_PARTS.map(({ id, title, steps }) => {
        const start = STEPS.indexOf(steps[0] ?? { done: 0, title: '', text: '' });
        const last = STEPS[start - 1];
        return {
            id,
            title,
            ...(last ? { revealWhen: past(last.done) } : {}),
            steps: steps.map(stepOf),
        };
    }),
};
