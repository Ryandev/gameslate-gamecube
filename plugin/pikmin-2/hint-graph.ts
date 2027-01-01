import { guardNotNull, type HintGraph } from '@mabelguide/sdk';
import { hintFor, stepText, type Hint } from '../pikmin/guide/both-games.js';
import { nextArea, nextCave, nextDown, nextFlag, nextFlower, nextGrow, nextOnion, NEXT_GROW } from './next-flags.js';
import { CAVE_HINTS, DOWN_HINT, ELSEWHERE_HINT, FLOWER_HINT, GROW_HINT, ONION_HINTS, TREASURE_HINTS } from './guide/hints.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { walkthrough } from './guide/walkthrough.js';
import { ONION_WAITS } from './next.js';
import { PIKMIN2_GAME_ID } from './read.js';
import { AREAS, ONION_COLOURS } from './stages.js';

/*
 * The chat's own hints as the registry has them: `hints.json` is made from this by its test. One
 * answers only while Next is its step, which the state says by one flag, and where that step is done.
 */

const hint = (flag: string, locationIds: string[], steps: Hint) => hintFor([flag], locationIds, steps, stepText(walkthrough, flag));
const written = (hints: Readonly<Record<string, Hint>>, id: string): Hint => {
    const found = hints[id];
    guardNotNull(found, () => `no hint for ${id}`);
    return found;
};

export function pikmin2HintGraph(): HintGraph {
    const everywhere = AREAS.map(a => a.id);
    return {
        schemaVersion: 1,
        gameId: PIKMIN2_GAME_ID,
        hints: [
            ...ONION_WAITS.map(({ colour, area }) => hint(nextOnion(colour), [area], ONION_HINTS[colour])),
            ...TREASURE_NOTES.map(({ id, area }) => hint(nextFlag(id), [area], written(TREASURE_HINTS, id))),
            ...AREAS.flatMap(a => a.caves.flatMap(({ id }) => [hint(nextCave(id), [a.id], written(CAVE_HINTS, id)), hint(nextDown(id), [id], DOWN_HINT)])),
            ...AREAS.map(({ id }) => hint(nextArea(id), everywhere.filter(e => e !== id), ELSEWHERE_HINT)),
            ...[NEXT_GROW, ...ONION_COLOURS.map(nextGrow)].map(flag => hint(flag, everywhere, GROW_HINT)),
            ...(['purple', 'white'] as const).map(c => hint(nextFlower(c), everywhere, FLOWER_HINT)),
        ],
    };
}
