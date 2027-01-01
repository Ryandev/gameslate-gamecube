import { evaluate, spoilerProblems, type GameState } from '@mabelguide/sdk';
import { playAsNext } from '@mabelguide/sdk/testing';
import { describe, expect, it } from 'vitest';
import { FLAG_BYTES, FLAG_SET } from '../flags.js';
import { HAMMERS } from '../items.js';
import { catalogue } from '../pack.js';
import { findRoom, ROOMS } from '../rooms.js';
import { SHOWN_BY_THEN } from './people.js';
import { REACHED_AT, reachedWhen } from './reached.js';
import { STORY } from './story.js';
import { STORY_PARTS } from './story-steps.js';
import { TROUBLES, troubleMissions } from './troubles.js';

const LAST = 405;
const steps = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps);
const written = STORY_PARTS.flatMap(p => p.steps);

const at = (story: number, flags: readonly number[] = [], inventory: string[] = []): GameState => {
    const bytes = Array.from({ length: FLAG_BYTES }, () => 0);
    for (const f of flags) bytes[f >> 3] = (bytes[f >> 3] ?? 0) | (1 << (f & 7));
    return { phase: 'in_stage', locationId: 'gor_01', position: null, objectives: {}, flags: {}, provenance: { source: 'ram', asOf: 1 }, inventory, counters: { [STORY]: story }, flagSets: { [FLAG_SET]: bytes } };
};
/* every way of having done, or not, what may be done ahead of its turn */
const early: readonly ({ readonly flag: number } | { readonly has: string })[] = written.flatMap(s => [...(s.flag === undefined ? [] : [{ flag: s.flag }]), ...(s.has === undefined ? [] : [{ has: s.has }])]);
const ways = Array.from({ length: 2 ** early.length }, (_, way) => early.filter((_e, i) => (way >> i) & 1));
const stateIn = (story: number, way: (typeof ways)[number]): GameState => at(story, way.flatMap(e => ('flag' in e ? [e.flag] : [])), way.flatMap(e => ('has' in e ? [e.has] : [])));

const isDone = (i: number, state: GameState): boolean => {
    const done = steps[i]?.done;
    return done !== undefined && evaluate(done, state) === 'met';
};

describe('TTYD-20: the story as steps', () => {
    it('comes in the counter’s own order, each step at a place there is', () => {
        const order = written.map(s => s.done);
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(order[order.length - 1]).toBe(LAST);
        expect(new Set(steps.map(s => s.id)).size).toBe(written.length);
        expect(written.filter(s => s.room !== undefined && !findRoom(s.room)).map(s => s.room)).toEqual([]);
    });

    it('has one next step wherever the counter stands: all before it done, and it told', () => {
        for (let story = 0; story < LAST; story++) {
            const state = at(story);
            const next = steps.findIndex((_, i) => !isDone(i, state));
            expect(steps.slice(next).some((_, i) => isDone(next + i, state)), `${story}`).toBe(false);
            const shown = steps[next]?.revealWhen;
            expect(shown === undefined || evaluate(shown, state) === 'met', `${story}`).toBe(true);
            /* the one after it stays a "?" */
            const after = steps[next + 1]?.revealWhen;
            expect(after === undefined || evaluate(after, state) === 'unmet', `${story}`).toBe(true);
        }
        expect(steps.every((_, i) => isDone(i, at(LAST)))).toBe(true);
    });

    it('what is Next is always told, whatever was done ahead of its turn', () => {
        expect(early).toHaveLength(5);
        for (let story = 0; story < LAST; story++) {
            for (const way of ways) {
                const state = stateIn(story, way);
                const told = steps[steps.findIndex((_, i) => !isDone(i, state))]?.revealWhen;
                if (told !== undefined && evaluate(told, state) !== 'met') expect.fail(`${story} with ${JSON.stringify(way)}`);
            }
        }
    });

    it('Next never goes back when a thing is used up or given away: only what he keeps for good says a step is done', () => {
        const KEPT = HAMMERS.map(h => h.id);
        expect(written.flatMap(s => (s.has === undefined ? [] : [s.has])).filter(h => !KEPT.includes(h))).toEqual([]);
        const nextAt = (state: GameState): string | undefined => steps[steps.findIndex((_, i) => !isDone(i, state))]?.title;
        /* the Grotto Key picked up, then gone in its lock, with the story where it was */
        expect(nextAt(at(245))).toBe('Find the Grotto Key');
        expect(nextAt(at(245, [2977], ['grotto-key']))).toBe('Open the last black chest');
        expect(nextAt(at(245, [2977]))).toBe('Open the last black chest');
    });

    it('sends him for the Ultra Hammer before the way that needs it', () => {
        const nextAt = (state: GameState): string | undefined => steps[steps.findIndex((_, i) => !isDone(i, state))]?.title;
        expect(nextAt(at(350))).toBe('Get the strongest hammer');
        expect(nextAt(at(352))).toBe('Get the strongest hammer');
        expect(nextAt(at(350, [], ['ultra-hammer']))).toBe('Go to the village in the snow');
        expect(nextAt(at(347, [], ['ultra-hammer']))).toBe('Give the professor some time');
        expect(nextAt(at(353))).toBe('Bring Bobbery to the mayor');
    });

    it('sends nobody to a place the game can’t be in: a door still shut, or another’s part of the story', () => {
        const placeAt = (story: number): string | undefined => steps[steps.findIndex((_, i) => !isDone(i, at(story)))]?.locationId;
        /* the lady’s room is behind a shut door until she comes along; the ships meet off the beach */
        expect([77, 82, 86, 259, 382].map(placeAt)).toEqual(['win_04', 'win_04', 'win_04', 'muj_00', 'las_05']);
        /* where Bowser is walked about, and his hall, which has no map */
        expect([60, 170, 266, 374].map(placeAt)).toEqual([undefined, 'mri_01', 'usu_00', 'pik_01']);
        expect(written.filter(s => s.room === undefined).map(s => s.done)).toEqual([61]);
    });

    it('a step the counter can’t tell apart goes by its own flag', () => {
        const [rich, general] = [steps.findIndex(s => s.title === 'Get the rich man to agree'), steps.findIndex(s => s.title === 'Get the general to agree')];
        expect([rich, general].map(i => isDone(i, at(355)))).toEqual([false, false]);
        expect([rich, general].map(i => isDone(i, at(355, [3874])))).toEqual([true, false]);
        expect([rich, general].map(i => isDone(i, at(355, [3874, 3876])))).toEqual([true, true]);
    });

    it('a step done long before its turn neither jumps the queue nor tells the one after it', () => {
        const early = at(71, [1188]);
        const cook = steps.findIndex(s => s.id === 's-122-gor_01-1188');
        const after = steps[cook + 1]?.revealWhen;
        expect([cook, cook + 1].map(i => isDone(i, early))).toEqual([true, false]);
        expect(steps[steps.findIndex((_, i) => !isDone(i, early))]?.id).toBe('s-76-mri_00');
        expect(after && evaluate(after, early)).toBe('unmet');
        expect(after && evaluate(after, at(121, [1188]))).toBe('met');
    });

    it('played as Next, no title gives away what is still held back', () => {
        const { seen, told } = playAsNext(catalogue);
        expect(seen).toEqual(steps.map(s => s.id));
        expect(told).toEqual([]);
        expect(spoilerProblems(catalogue, { allowedNames: SHOWN_BY_THEN })).toEqual([]);
    });
});

describe('TTYD-21: the troubles', () => {
    it('are all thirty, each by the flag the game sets as it is solved', () => {
        expect(TROUBLES.map(t => t.no)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
        for (const [i, m] of troubleMissions.entries()) {
            const others = Array.from({ length: 30 }, (_, k) => 5375 + k).filter(f => f !== 5375 + i);
            expect(evaluate(m.done, at(0, [5375 + i])), m.id).toBe('met');
            expect(evaluate(m.done, at(LAST, others)), m.id).toBe('unmet');
        }
    });

    it('a job in a part of the town he can’t get to yet is told once he can, or has taken it', () => {
        const lahla = troubleMissions.find(t => t.id === 'trouble-11');
        const told = (story: number, job: number) => lahla?.revealWhen && evaluate(lahla.revealWhen, { ...at(story), counters: { story, job } });
        expect([told(112, 0), told(112, 10), told(112, 11), told(122, 0)]).toEqual(['unmet', 'unmet', 'met', 'met']);
    });

    it('are listed only once the board has them', () => {
        const listed = (story: number): number => troubleMissions.filter(m => m.when && evaluate(m.when, at(story)) === 'met').length;
        expect([22, 23, 56, 112, 122, 164, 215, 261, 281, 339, 373, 401].map(listed)).toEqual([0, 6, 9, 11, 12, 15, 18, 20, 21, 24, 27, 30]);
    });
});

describe('TTYD-22: places on a save already under way', () => {
    it('names only rooms there are', () => {
        expect([...REACHED_AT.keys()].filter(r => !ROOMS.some(o => o.id === r))).toEqual([]);
        expect(reachedWhen('jon_00')).toBeUndefined();
    });

    it('counts every room a finished step was in, by the end of that step', () => {
        const late = written.flatMap(s => {
            const step = s.room === undefined ? undefined : REACHED_AT.get(s.room);
            return step !== undefined && step > s.done ? [`${s.room} at ${step}, left at ${s.done}`] : [];
        });
        expect(late).toEqual([]);
        expect(written.filter(s => s.room !== undefined && !REACHED_AT.has(s.room)).map(s => s.room)).toEqual([]);
    });
});
