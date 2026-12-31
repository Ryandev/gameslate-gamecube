import { guardNotNull, type HintGraph } from '@mabelguide/sdk';
import { nextArea, nextCave, nextDown, nextFlag, nextFlower, nextGrow, nextOnion, NEXT_GROW } from './next-flags.js';
import { CAVE_HINTS, DOWN_HINT, ELSEWHERE_HINT, FLOWER_HINT, GROW_HINT, ONION_HINTS, TREASURE_HINTS, type Hint } from './guide/hints.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { walkthrough } from './guide/walkthrough.js';
import { ONION_WAITS } from './next.js';
import { PIKMIN2_GAME_ID } from './read.js';
import { AREAS, ONION_COLOURS } from './stages.js';

/*
 * The chat's own hints as the registry has them: `hints.json` is made from this by its test. One
 * answers only while Next is its step, which the state says by one flag, and where that step is done.
 */

const NEXT_STEPS = walkthrough.chapters.find(c => c.id === 'next')?.steps ?? [];
/** What Next says of it: the third hint. */
function textOf(flag: string): string {
    const step = NEXT_STEPS.find(s => JSON.stringify(s.when).includes(`"${flag}"`));
    guardNotNull(step, () => `Next has no step for ${flag}`);
    return step.text;
}

const hint = (flag: string, locationIds: string[], [nudge, more]: Hint) => ({ id: `hint_${flag}`, locationIds, requires: { flags: [flag] }, excludes: {}, reveals: [], isPlotSpoiler: false, tiers: { '1': nudge, '2': more, '3': textOf(flag) } });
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

/** One line for each hint. */
export const hintFile = ({ hints, ...head }: HintGraph): string => `${JSON.stringify(head).slice(0, -1)},"hints":[\n${hints.map(h => JSON.stringify(h)).join(',\n')}\n]}\n`;
