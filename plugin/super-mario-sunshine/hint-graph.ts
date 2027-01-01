import { guardNotNull, type HintGraph } from '@mabelguide/sdk';
import { nextFlag } from './guide/next.js';
import { STEP_EXTRAS } from './guide/step-extras.js';
import { walkthrough } from './guide/walkthrough.js';
import { SUNSHINE_GAME_ID } from './source.js';
import { PLACES } from './stages.js';

/*
 * The chat's own hints as the registry has them: `hints.json` is made from this by its test. One
 * answers only while its step is Next, which the state says by one flag; the last is the step's own text.
 */

export function sunshineHintGraph(): HintGraph {
    const everywhere = PLACES.map(p => p.id);
    return {
        schemaVersion: 1,
        gameId: SUNSHINE_GAME_ID,
        hints: walkthrough.chapters.flatMap(c => c.steps).map(({ id, text }) => {
            const extra = STEP_EXTRAS[id];
            guardNotNull(extra, () => `no hint for ${id}`);
            return { id: `hint_${id}`, locationIds: everywhere, requires: { flags: [nextFlag(id)] }, excludes: {}, reveals: [], isPlotSpoiler: false, tiers: { '1': extra.nudge, '2': extra.more, '3': text } };
        }),
    };
}

/** One line for each hint. */
export const hintFile = ({ hints, ...head }: HintGraph): string => `${JSON.stringify(head).slice(0, -1)},"hints":[\n${hints.map(h => JSON.stringify(h)).join(',\n')}\n]}\n`;
