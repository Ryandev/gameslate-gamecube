import { evaluate, namesMatcher, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../pack.js';
import { CAST, WHO_IS_WHO } from './people.js';
import { STORY } from './story.js';
import { TROUBLES } from './troubles.js';
import { STORY_PARTS } from './story-steps.js';

const LAST = 405;
const at = (story: number): GameState => ({ phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: 'gor_01', position: null, objectives: {}, flags: {}, inventory: [], counters: { [STORY]: story }, flagSets: { saved: Array.from({ length: 1024 }, () => 0) } });

interface Text {
    readonly of: string;
    readonly words: string;
    readonly shown: Condition | undefined;
}
const texts: Text[] = [
    ...catalogue.missions.map(m => ({ of: m.id, words: TROUBLES.filter(t => m.id === `trouble-${t.no}`).map(t => [t.title, t.detail, t.needs, t.reward].join(' ')).join(), shown: m.revealWhen })),
    ...catalogue.reference.flatMap(s => s.entries.map(e => ({ of: `${s.id} ${e.id}`, words: [e.title, e.summary, e.where, ...(e.notes ?? [])].join(' '), shown: e.revealWhen }))),
    /* a step shows once all before it are behind */
    ...STORY_PARTS.flatMap(p => p.steps).map((s, i, all) => ({ of: `step ${s.done}`, words: `${s.title} ${s.text}`, shown: { counter: STORY, gte: Math.max(0, ...all.slice(0, i).map(b => b.done)) } })),
];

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
