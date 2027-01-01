import { evaluate, namesMatcher, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../pack.js';
import { CAST, personId, WHO_IS_WHO } from './people.js';
import { STORY } from './story.js';
import { storyBefore } from './walkthrough.js';
import { STORY_PARTS } from './story-steps.js';

const LAST = 405;
const at = (story: number): GameState => ({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: 'gor_01', position: null, objectives: {}, flags: {}, inventory: [], counters: { [STORY]: story }, flagSets: { saved: Array.from({ length: 1024 }, () => 0) } });

interface Text {
    readonly of: string;
    readonly words: string;
    readonly shown: Condition | undefined;
}
const texts: Text[] = [
    ...catalogue.missions.map(m => ({ of: m.id, words: [m.title, m.detail, m.needsText, m.reward, ...(m.steps ?? []).map(s => s.label)].filter(w => typeof w === 'string').join(' '), shown: m.revealWhen })),
    ...catalogue.reference.flatMap(s => s.entries.map(e => ({ of: `${s.id} ${e.id}`, words: [e.title, e.summary, e.where, ...(e.notes ?? [])].join(' '), shown: e.revealWhen }))),
    /* a step shows once all before it are behind */
    ...STORY_PARTS.flatMap(p => p.steps).map((s, i, all) => ({ of: `step ${s.done}`, words: `${s.title} ${s.text}`, shown: { counter: STORY, gte: Math.max(0, ...all.slice(0, i).map(b => b.done)) } })),
];

describe('who is pictured when', () => {
    it('TTYD-39: no step pictures anybody before the story has brought Mario to them', () => {
        const pictured = STORY_PARTS.flatMap(p => p.steps).flatMap(s => (s.shows ?? []).filter(id => id.startsWith('who-')).map(id => ({ step: s.done, before: storyBefore(s), id, who: CAST.find(p => `who-${personId(p.name)}` === id) })));
        expect(pictured.length).toBeGreaterThan(60);
        expect(pictured.filter(p => p.who === undefined || p.who.met > p.before).map(p => `${p.step} ${p.id} ${p.who?.met}`)).toEqual([]);
    });
});

describe('who is named when', () => {
    /** Who a text that shows already names before their own page does. */
    const named = (all: readonly Text[]): string[] =>
        Array.from({ length: LAST + 1 }, (_, story) => at(story)).flatMap((state, story) => {
            const hidden = WHO_IS_WHO.entries.filter(e => e.revealWhen !== undefined && evaluate(e.revealWhen, state) !== 'met');
            const shown = all.filter(t => t.shown === undefined || evaluate(t.shown, state) === 'met');
            return shown.flatMap(t => hidden.filter(e => namesMatcher([e.title])(t.words)).map(e => `${t.of} names ${e.title} at ${story}`));
        });
    const once = (all: readonly string[]): string[] => [...new Set(all.map(s => s.replace(/ at \d+$/, '')))];

    it('TTYD-35: no text says a name before the story has brought Mario to them', () => {
        expect(texts.length).toBeGreaterThan(300);
        expect(once(named(texts))).toEqual([]);
    });

    it('TTYD-35: one that does is found', () => {
        const last = CAST.at(-1);
        expect(once(named([{ of: 'a text', words: `Ask ${last?.name} first.`, shown: undefined }]))).toEqual([`a text names ${last?.name}`]);
    });
});
