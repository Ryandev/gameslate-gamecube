import { filterHintGraph, HintGraphSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import hintsFile from '../registry/games/pikmin/hints.json';
import { nextFlag, nextGrow } from './flags.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { hintFile } from './guide/both-games.js';
import { CREATURE_PAGES } from './guide/creature-notes.js';
import { pikminHintGraph } from './hint-graph.js';
import { NEXT_FLAGS } from './next.js';
import { movedFlag, PARTS } from './parts.js';
import { pikminState, readPikminRaw } from './source.js';
import { AREAS } from './stages.js';

const stateOf = (f: FakePikmin): GameState => {
    const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
    if (!raw) throw new Error('no read');
    return pikminState(raw, 1);
};
const answers = (s: GameState, tier: 1 | 2 | 3) => filterHintGraph(HintGraphSchema.parse(hintsFile), s, tier, { shuffled: false, objectives: new Map() }).map(h => h.availableTiers[tier]);

describe('the chat’s own hints', () => {
    it('PIKMIN-52: the file is what the hints make, one for all that Next can pick in an area', async () => {
        await expect(hintFile(pikminHintGraph())).toMatchFileSnapshot('../registry/games/pikmin/hints.json');
        const said = pikminHintGraph().hints.flatMap(h => h.requires.flags ?? []);
        expect(NEXT_FLAGS.filter(f => !said.includes(f))).toEqual([...AREAS.map(a => `next-landing-${a.id}`), 'next-grow-choosing']);
    });

    it('PIKMIN-52: it answers with what Next says now, in three steps, and with one only', () => {
        const base = stateOf({ stage: 1, onions: 0b010, parts: ['ust5'] });
        const flags = Object.fromEntries(Object.entries(base.flags).map(([id, on]) => [id, NEXT_FLAGS.includes(id) ? id === nextFlag('ust4') : on]));
        const at = { ...base, flags };
        expect(answers(at, 1)).toEqual(['Nothing guards it. You only need many hands.']);
        expect(answers(at, 2)).toEqual(['It is behind the soft wall by the ship. Take 40 along.']);
        expect(answers(at, 3)).toEqual([expect.stringContaining('Bring ')]);
        const moved = { ...base, flags: { ...flags, [movedFlag('ust4')]: true } };
        expect(answers(moved, 2)).toEqual(['It lies where it was dropped. The Map marks that spot while you are in the area.']);
        expect(answers(moved, 3)).toEqual([expect.stringContaining('It lies where it was dropped or put down')]);
        expect(answers({ ...base, flags: { ...flags, [nextFlag('ust4')]: false, [nextGrow('red')]: true } }, 1)).toEqual(['What is left takes more Pikmin, or a colour you have too few of.']);
    });

    it('PIKMIN-52: none names a ship part, a creature or an area before the last step', () => {
        const said = pikminHintGraph().hints.flatMap(h => [h.tiers['1'], h.tiers['2']]).join('\n').toLowerCase();
        const names = [...PARTS.map(p => p.name), ...CREATURE_PAGES.flatMap(p => [p.title, ...('names' in p ? p.names : [])]), ...AREAS.map(a => a.name)];
        expect(names.filter(n => said.includes(n.toLowerCase()))).toEqual([]);
        /* nor half of a name, but for the colour and words that are everyday ones */
        const words = [...new Set(names.flatMap(n => n.toLowerCase().split(/[^a-z’]+/)).filter(w => w.length > 4))];
        const everyday = ['spring', 'forest', 'water', 'yellow'];
        expect(words.filter(w => !everyday.includes(w) && new RegExp(`\\b${w}\\b`).test(said))).toEqual([]);
    });
});
