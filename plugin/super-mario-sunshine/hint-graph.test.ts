import { filterHintGraph, HintGraphSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import hintsFile from '../registry/games/super-mario-sunshine/hints.json';
import { flagsOf, stateWith, steps, story } from './fixtures/story.js';
import { visitedFlag } from './flags.js';
import { STEP_EXTRAS } from './guide/step-extras.js';
import { hintFile, sunshineHintGraph } from './hint-graph.js';
import { AREA } from './stages.js';

const graph = HintGraphSchema.parse(hintsFile);

describe('the chat’s own hints', () => {
    it('SUNSHINE-30: the file is what the hints make, one for each step of the story and for nothing else', async () => {
        await expect(hintFile(sunshineHintGraph())).toMatchFileSnapshot('../registry/games/super-mario-sunshine/hints.json');
        expect(Object.keys(STEP_EXTRAS).sort()).toEqual(steps.map(s => s.id).sort());
    });

    it('SUNSHINE-30: it answers with those of the step that is Next and no other, a nudge, more, and the whole of it', () => {
        for (const { step, state } of story) {
            const answers = filterHintGraph(graph, state, 3, { shuffled: false, objectives: new Map() });
            expect(answers.map(a => a.id), step.id).toEqual([`hint_${step.id}`]);
            expect(answers[0]?.availableTiers).toEqual({ 1: STEP_EXTRAS[step.id]?.nudge, 2: STEP_EXTRAS[step.id]?.more, 3: step.text });
        }
    });

    it('SUNSHINE-30: with the story over it has none, and a save loaded after another has its own', () => {
        const over = stateWith([visitedFlag(AREA.plaza), ...steps.flatMap(s => flagsOf(s.done))]);
        expect(filterHintGraph(graph, over, 3, { shuffled: false, objectives: new Map() })).toEqual([]);
        expect(Object.values(over.flags).filter(Boolean)).toEqual([]);
        expect(stateWith([visitedFlag(AREA.plaza)]).flags['next-airstrip']).toBe(true);
    });

    it('SUNSHINE-30: no two say the same, and the nudge isn’t the answer', () => {
        const said = Object.values(STEP_EXTRAS).flatMap(e => [e.nudge, e.more]);
        expect(said.filter((t, i) => said.indexOf(t) !== i)).toEqual([]);
        for (const s of steps) expect(s.text, s.id).not.toContain(STEP_EXTRAS[s.id]?.nudge);
    });
});
