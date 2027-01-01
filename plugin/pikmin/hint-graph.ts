import { guardNotNull, type HintGraph } from '@mabelguide/sdk';
import { nextArea, nextFlag, nextGrow, nextOnion, NEXT_GROW } from './flags.js';
import { hintFor, stepText, type Hint } from './guide/both-games.js';
import { ELSEWHERE_HINT, GROW_HINT, MOVED_HINT, ONION_HINTS, PART_HINTS } from './guide/hints.js';
import { PART_NOTES } from './guide/part-notes.js';
import { walkthrough } from './guide/walkthrough.js';
import { movedFlag } from './parts.js';
import { PIKMIN_GAME_ID } from './source.js';
import { AREAS, COLOURS } from './stages.js';

/*
 * The chat's own hints as the registry has them: `hints.json` is made from this by its test. One
 * answers only while Next is its step, which the state says by its flags, and where that step is
 * done: on the choice of areas nothing can be, and there are none.
 */

const hint = (flag: string, areas: readonly string[], steps: Hint) => hintFor([flag], areas, steps, stepText(walkthrough, flag));

const partHints = PART_NOTES.flatMap(({ id, area }) => {
    const [steps, flag, moved] = [PART_HINTS[id], nextFlag(id), movedFlag(id)];
    guardNotNull(steps, () => `no hint for ${id}`);
    return [hintFor([flag], [area], steps, stepText(walkthrough, flag), [moved]), hintFor([flag, moved], [area], MOVED_HINT, stepText(walkthrough, flag, '_moved'))];
});

export function pikminHintGraph(): HintGraph {
    const everywhere = AREAS.map(a => a.id);
    return {
        schemaVersion: 1,
        gameId: PIKMIN_GAME_ID,
        hints: [
            ...AREAS.flatMap(({ id, onion }) => (onion ? [hint(nextOnion(onion), [id], ONION_HINTS[onion])] : [])),
            ...partHints,
            ...AREAS.map(({ id }) => hint(nextArea(id), everywhere.filter(e => e !== id), ELSEWHERE_HINT)),
            ...[NEXT_GROW, ...COLOURS.map(nextGrow)].map(flag => hint(flag, everywhere, GROW_HINT)),
        ],
    };
}
