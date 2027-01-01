import { evaluate, findRowPin, type EvaluationContext, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { fakeTtydMem1, fakeTtydMemory, type FakeTtyd } from '../fixtures/fake-ttyd.js';
import { JOB_FLAGS } from '../flags.js';
import { catalogue } from '../pack.js';
import { readTtydRaw, ttydState } from '../source.js';
import { SKIPPED_SECTION } from './skipped.js';
import { COUNTED_JOBS, jobCountId, SOLVED, TROUBLES } from './troubles.js';

const decode = (f: FakeTtyd): GameState => {
    const raw = readTtydRaw(fakeTtydMemory(fakeTtydMem1(f)));
    if (!raw) throw new Error('no read');
    return ttydState(raw, 1);
};
const mission = (id: string) => {
    const found = catalogue.missions.find(m => m.id === id);
    if (!found) throw new Error(`no ${id}`);
    return found;
};
const partsIn = (no: number, f: FakeTtyd): string[] => (mission(`trouble-${no}`).steps ?? []).map(s => evaluate(s.done, decode(f)));
const kept = (...n: number[]): number[] => n.map(i => JOB_FLAGS.first + i);
const noContext: EvaluationContext = {};

describe('the parts of a trouble', () => {
    it('TTYD-40: tick by what the game keeps of the job in hand, and of no other', () => {
        expect(partsIn(4, { job: [4, 0], flags: kept(0, 1) })).toEqual(['met', 'met', 'unmet', 'unmet']);
        expect(partsIn(4, { job: [13, 0], flags: kept(0, 1) })).toEqual(['unmet', 'unmet', 'unmet', 'unmet']);
        /* the flags are wiped for the next one, and a job done stays done */
        expect(partsIn(4, { flags: [SOLVED + 4] })).toEqual(['met', 'met', 'met', 'met']);
    });

    it('TTYD-40: what the train’s cook has been given, a thing each', () => {
        expect(partsIn(22, { job: [22, 0b101], flags: kept(0) })).toEqual(['met', 'met', 'unmet', 'met']);
    });

    it('TTYD-40: how many of so many, for the two that count, and only their own', () => {
        const counts = (f: FakeTtyd) => [...COUNTED_JOBS.keys()].map(no => decode(f).counters?.[jobCountId(no)]);
        expect(counts({ job: [9, 3] })).toEqual([3, 0]);
        expect(counts({ job: [28, 2] })).toEqual([0, 2]);
        expect(counts({ job: [22, 7] })).toEqual([0, 0]);
        expect(counts({ flags: [SOLVED + 9] })).toEqual([5, 0]);
    });
});

describe('a trouble on the Map', () => {
    const pinOf = (no: number, f: FakeTtyd) => findRowPin(mission(`trouble-${no}`).pins, decode(f), noContext)?.pinId;

    it('TTYD-40: is the board until he takes it, then whoever has it, and nowhere once it is done', () => {
        for (const { no, pin } of TROUBLES) {
            expect(pinOf(no, { story: 405 })).toBe('job_board');
            expect(pinOf(no, { story: 405, job: [no, 0] })).toBe(pin ? pin.id : `job_${no}`);
            expect(pinOf(no, { story: 405, flags: [SOLVED + no] })).toBeUndefined();
        }
    });
});

describe('the fights the story goes past', () => {
    const shown = (f: FakeTtyd) => catalogue.missions.filter(m => m.section === SKIPPED_SECTION && m.revealWhen && evaluate(m.revealWhen, decode(f)) === 'met');

    it('TTYD-41: are listed once the way there is open, and ticked by the save', () => {
        expect([0, 7, 112, 197].map(story => shown({ story }).length)).toEqual([0, 1, 2, 3]);
        const beaten = decode({ story: 405, flags: [1213, 2226, 5085] });
        expect(shown({ story: 405 }).map(m => [evaluate(m.done, beaten), evaluate(m.done, decode({ story: 405 }))])).toEqual([['met', 'unmet'], ['met', 'unmet'], ['met', 'unmet']]);
    });
});
