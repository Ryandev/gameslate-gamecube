import { guardNotNull, type HintGraph } from '@mabelguide/sdk';
import { HINTS } from './guide/hints.js';
import { doneWhen, stepId, STEPS, toldWhen } from './guide/walkthrough.js';
import { TTYD_GAME_ID } from './source.js';

/*
 * The chat's own hints as the registry has them: `hints.json` is made from this by its test. One
 * answers only while its step is Next, wherever he is; the last is the step's own text.
 */

export function ttydHintGraph(): HintGraph {
    return {
        schemaVersion: 1,
        gameId: TTYD_GAME_ID,
        hints: STEPS.map(step => {
            const id = stepId(step);
            const said = HINTS[id];
            guardNotNull(said, () => `no hint for ${id}`);
            const [nudge, more] = said;
            return { id: `hint_${id}`, locationIds: [], requires: { when: { all: [toldWhen(step), { not: doneWhen(step) }] } }, excludes: {}, reveals: [], isPlotSpoiler: false, tiers: { '1': nudge, '2': more, '3': step.text } };
        }),
    };
}

/** One line for each hint. */
export const hintFile = ({ hints, ...head }: HintGraph): string => `${JSON.stringify(head).slice(0, -1)},"hints":[\n${hints.map(h => JSON.stringify(h)).join(',\n')}\n]}\n`;
