import { createEvaluationContext, evaluate, filterHintGraph, HintGraphSchema, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import hintsFile from '../../registry/games/resident-evil-4/hints.json';
import { fakeRe4Mem1, fakeRe4Memory, type FakeRe4 } from '../fixtures/fake-re4.js';
import { hintFile, re4HintGraph } from '../hint-graph.js';
import { nextFlag } from '../next-flag.js';
import { catalogue } from '../pack.js';
import { ROOMS } from '../rooms.js';
import { re4State, readRe4Raw } from '../source.js';
import { STEP_HINTS } from './hints.js';
import { PEOPLE, STORY_SO_FAR } from './people.js';
import { STORY } from './story.js';

const stateOf = (f: FakeRe4): GameState => {
    const rooms = ROOMS.map(({ no }) => f.rooms?.find(r => r.room === no) ?? { room: no, entered: 0 });
    const raw = readRe4Raw(fakeRe4Memory(fakeRe4Mem1({ ...f, rooms })));
    if (!raw) throw new Error('no read');
    return re4State(raw, 1);
};
const isMet = (s: GameState, c: Condition | undefined): boolean => c === undefined || evaluate(c, s, createEvaluationContext(catalogue, s)) === 'met';

const STEPS = STORY.flatMap((c, chapter) => c.steps.map(step => ({ ...step, chapter })));
/* the save of one who comes to a step: every room of the story up to it, and the chapters that are over */
const ARRIVALS = STEPS.map((step, i) => ({ step, state: stateOf({ room: step.room, chapter: step.chapter, rooms: [...new Set(STEPS.slice(0, i + 1).map(s => s.room))].map(room => ({ room, entered: 0x80 })) }) }));
const AT_THE_END = stateOf({ room: 0x333, chapter: 18, rooms: ROOMS.map(r => ({ room: r.no, entered: 0x80, flags: r.no === 0x333 ? [0b0100_0000] : [] })) });

/* who is held back until he is met, by the word nobody may say before */
const NAMES: Readonly<Record<string, RegExp>> = { luis: /Luis|Sera\b/, chief: /Mendez|Bitores/, saddler: /Saddler|Osmund/, salazar: /Salazar|Ramon/, ada: /\bAda\b/, krauser: /Krauser/, mike: /\bMike\b/ };
const unmet = (s: GameState): RegExp[] => Object.entries(NAMES).flatMap(([id, name]) => (isMet(s, PEOPLE.entries.find(e => e.id === `who-${id}`)?.revealWhen) ? [] : [name]));

const PAGES = ['before', 'story-so-far', 'people', 'on-screen', 'goods'];
const pages = catalogue.reference.filter(r => PAGES.includes(r.id));
const shownOn = (s: GameState) => pages.flatMap(p => p.entries.filter(e => isMet(s, e.revealWhen)));

describe('REFOUR-30: the Manual’s story and people', () => {
    it('has all its pages', () => {
        expect(pages.map(p => p.id).sort()).toEqual([...PAGES].sort());
        const refs = (catalogue.manual?.sections ?? []).flatMap(s => [...('ref' in s ? [s.ref] : []), ...('soFar' in s && s.soFar ? [s.soFar] : [])]);
        expect(PAGES.filter(p => !refs.includes(p))).toEqual([]);
    });

    it('tells a part more with every chapter that is over, and the end only after it', () => {
        const parts = (s: GameState) => STORY_SO_FAR.entries.filter(e => isMet(s, e.revealWhen)).length;
        expect(parts(stateOf({}))).toBe(0);
        const arrived = STORY.map((_, chapter) => ARRIVALS.filter(a => a.step.chapter === chapter).map(a => parts(a.state)));
        expect(arrived.map(a => a.at(-1))).toEqual(STORY.map((_, chapter) => chapter + 1));
        expect(parts(ARRIVALS.at(-1)?.state ?? AT_THE_END)).toBe(STORY_SO_FAR.entries.length - 1);
        expect(parts(AT_THE_END)).toBe(STORY_SO_FAR.entries.length);
    });

    it('names each of them first where he meets them', () => {
        const first = Object.keys(NAMES).map(id => [id, ARRIVALS.find(a => isMet(a.state, PEOPLE.entries.find(e => e.id === `who-${id}`)?.revealWhen))?.step.id]);
        expect(Object.fromEntries(first)).toEqual({ luis: 'emblem', chief: 'chief-front', saddler: 'village-night', salazar: 'sewer', ada: 'dining', krauser: 'lasers', mike: 'inner-yard' });
    });

    it('never says a name before that, on any of its pages, at any step', () => {
        const said = ARRIVALS.flatMap(({ step, state }) => {
            const text = shownOn(state).flatMap(e => [e.title, e.summary ?? '']).join('\n');
            return unmet(state).filter(name => name.test(text)).map(name => `${step.id}: ${name.source}`);
        });
        expect(said).toEqual([]);
        expect(unmet(ARRIVALS[0]?.state ?? AT_THE_END)).toHaveLength(Object.keys(NAMES).length);
    });
});

describe('REFOUR-31: the chat’s own hints', () => {
    it('are in the file as they are written, one for each step of the story', async () => {
        await expect(hintFile(re4HintGraph())).toMatchFileSnapshot('../../registry/games/resident-evil-4/hints.json');
        expect(re4HintGraph().hints.map(h => h.requires.flags)).toEqual(STEPS.map(s => [nextFlag(s.id)]));
        expect(Object.keys(STEP_HINTS).filter(id => !STEPS.some(s => s.id === id))).toEqual([]);
    });

    it('answer with a nudge, then more, then what Next says, wherever Next is', () => {
        const graph = HintGraphSchema.parse(hintsFile);
        const answer = (s: GameState, tier: 1 | 2 | 3) => filterHintGraph(graph, s, tier, { shuffled: false, objectives: new Map() }).map(h => h.availableTiers[tier]);
        const atChapterStarts = STORY.map((c, chapter) => ({ step: c.steps[0], state: stateOf({ chapter, room: c.steps[0]?.room ?? 0 }) }));
        for (const { step, state } of atChapterStarts) {
            const hint = STEP_HINTS[step?.id ?? ''];
            expect([answer(state, 1), answer(state, 2), answer(state, 3)]).toEqual([[hint?.[0]], [hint?.[1]], [step?.text]]);
        }
    });

    it('give a nudge that isn’t the answer, and name nobody he hasn’t met', () => {
        const said = ARRIVALS.flatMap(({ step, state }) => unmet(state).filter(name => (STEP_HINTS[step.id] ?? []).some(h => name.test(h))).map(name => `${step.id}: ${name.source}`));
        expect(said).toEqual([]);
        for (const { id, text } of STEPS) expect(new Set([...(STEP_HINTS[id] ?? []), text]).size).toBe(3);
    });
});
