import { filterHintGraph, HintGraphSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import hintsFile from '../registry/games/paper-mario-ttyd/hints.json';
import { state } from './fixtures/fake-state.js';
import { HINTS } from './guide/hints.js';
import { STEPS, stepId, storyBefore } from './guide/walkthrough.js';
import { hintFile, ttydHintGraph } from './hint-graph.js';

const graph = HintGraphSchema.parse(hintsFile);
const answers = (at: GameState) => filterHintGraph(graph, at, 3, { shuffled: false, objectives: new Map() });

describe('the chat’s own hints', () => {
    it('TTYD-48: the file is what the hints make, one for each step of the story and for nothing else', async () => {
        await expect(hintFile(ttydHintGraph())).toMatchFileSnapshot('../registry/games/paper-mario-ttyd/hints.json');
        expect(Object.keys(HINTS).sort()).toEqual(STEPS.map(stepId).sort());
    });

    it('TTYD-48: it answers with those of the step that is Next and no other, a nudge, more, and the whole of it', () => {
        for (const step of STEPS) {
            const id = stepId(step);
            /* what was done ahead of its turn is behind him */
            const ahead = STEPS.slice(0, STEPS.indexOf(step)).filter(s => s.done > storyBefore(step));
            const at = { ...state(storyBefore(step), ...ahead.flatMap(s => s.flag ?? [])), inventory: ahead.flatMap(s => s.has ?? []) };
            const given = answers(at);
            expect(given.map(a => a.id), id).toEqual([`hint_${id}`]);
            expect(given[0]?.availableTiers).toEqual({ 1: HINTS[id]?.[0], 2: HINTS[id]?.[1], 3: step.text });
        }
    });

    it('TTYD-48: with the story over it has none, and the nudge isn’t the answer', () => {
        expect(answers(state(405))).toEqual([]);
        for (const step of STEPS) expect(step.text, stepId(step)).not.toContain(HINTS[stepId(step)]?.[0]);
    });
});
