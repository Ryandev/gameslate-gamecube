import { guardNotNull, type HintGraph } from '@mabelguide/sdk';
import { STEP_HINTS } from './guide/hints.js';
import { STORY } from './guide/story.js';
import { nextFlag } from './next-flag.js';
import { roomId, ROOMS, stageOf } from './rooms.js';
import { RE4_GAME_ID } from './source.js';

/*
 * The chat's own hints as the registry has them: `hints.json` is made from this by its test. One
 * answers only while Next is its step, which the state says by one flag, wherever he is in that
 * part of the game or the one before.
 */

const STEPS = STORY.flatMap(c => c.steps);
const roomsOf = (stages: ReadonlySet<number>): string[] => ROOMS.filter(r => stages.has(stageOf(r.no))).map(r => roomId(r.no));

export function re4HintGraph(): HintGraph {
    return {
        schemaVersion: 1,
        gameId: RE4_GAME_ID,
        hints: STEPS.map(({ id, room, text }, i) => {
            const hint = STEP_HINTS[id];
            guardNotNull(hint, () => `no hint for ${id}`);
            const before = STEPS[i - 1]?.room ?? room;
            return { id: `hint-${id}`, locationIds: roomsOf(new Set([stageOf(before), stageOf(room)])), requires: { flags: [nextFlag(id)] }, excludes: {}, reveals: [], isPlotSpoiler: false, tiers: { '1': hint[0], '2': hint[1], '3': text } };
        }),
    };
}

/** One line for each hint. */
export const hintFile = ({ hints, ...head }: HintGraph): string => `${JSON.stringify(head).slice(0, -1)},"hints":[\n${hints.map(h => JSON.stringify(h)).join(',\n')}\n]}\n`;
