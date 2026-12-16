import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { hallLetter, TWW_FIGURINE_SIGHTINGS } from './figurine-sightings.js';
import { FIGURINE_EVENT_BYTES, TWW_FIGURINE_COUNT, TWW_FIGURINES } from './figurines.js';
import { getPlace } from './places.js';
import { findLocalEnv } from '../../tools/local-env.mjs';

const BITS_PER_BYTE = 8;
const runHall = (run: string): string | undefined => /^(?:fd2|walk|look)-([A-G])/.exec(run)?.[1];

describe('the figurine sightings', () => {
    it('TWW-34: names a figurine once, each a figurine of the game', () => {
        expect([...TWW_FIGURINE_SIGHTINGS.keys()].every(n => n >= 0 && n < TWW_FIGURINE_COUNT)).toBe(true);
        expect(TWW_FIGURINE_SIGHTINGS.size).toBe(new Set(TWW_FIGURINE_SIGHTINGS.keys()).size);
    });

    it('TWW-34: sees each made in one run and its stand empty in another, both in its own hall', () => {
        for (const [no, s] of TWW_FIGURINE_SIGHTINGS) {
            expect(s.made.run, `figurine ${no}`).not.toBe(s.empty.run);
            expect(runHall(s.made.run), `figurine ${no}`).toBe(hallLetter(no));
            expect(runHall(s.empty.run), `figurine ${no}`).toBe(hallLetter(no));
        }
    });

    it('TWW-34: names the shot of every walk and look run, made and empty', () => {
        for (const [no, s] of TWW_FIGURINE_SIGHTINGS)
            for (const side of [s.made, s.empty])
                if (!side.run.startsWith('fd2-')) expect(side.shot, `figurine ${no}`).toMatch(/^\d+-s\d-(c|l\d|r\d)$/);
    });
});

/* Needs the runs' state logs (TWW_FIGURINE_RUNS in .env.local: a folder holding each run's folder,
 * `<run>/watch.jsonl`, as the gaming PC keeps them). Every state the run logged is read: the hall
 * it stood in and the figurine set its save held, which must not change through the run. */
const runsDir = findLocalEnv('TWW_FIGURINE_RUNS');

interface RunLog {
    readonly places: ReadonlySet<string>;
    readonly sets: readonly (readonly number[])[];
}

function readRun(run: string): RunLog {
    const file = path.join(runsDir ?? '', run, 'watch.jsonl');
    const places = new Set<string>();
    const sets: number[][] = [];
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (!line.startsWith('{')) continue;
        const entry: unknown = JSON.parse(line);
        if (typeof entry !== 'object' || entry === null || !('state' in entry)) continue;
        const state = entry.state;
        if (typeof state !== 'object' || state === null) continue;
        if ('locationId' in state && typeof state.locationId === 'string') places.add(state.locationId);
        if ('flagSets' in state && typeof state.flagSets === 'object' && state.flagSets !== null && 'figurines' in state.flagSets) {
            const set = state.flagSets.figurines;
            if (!Array.isArray(set) || !set.every(v => typeof v === 'number')) throw new Error(`${run}: a figurine set that isn't bytes`);
            sets.push(set);
        }
    }
    return { places, sets };
}

const isMade = (set: readonly number[], no: number): boolean =>
    ((set[Math.floor(no / BITS_PER_BYTE)] ?? 0) & (1 << no % BITS_PER_BYTE)) !== 0;

describe.runIf(runsDir)("against the runs' state logs", () => {
    it('TWW-34: each run stood in its hall, its save one figurine set throughout', () => {
        const runs = new Set([...TWW_FIGURINE_SIGHTINGS.values()].flatMap(s => [s.made.run, s.empty.run]));
        for (const run of runs) {
            const log = readRun(run);
            const hall = TWW_FIGURINES.find(f => f.hall.endsWith(runHall(run) ?? '?'))?.hall ?? '';
            expect(log.places, run).toContain(getPlace(hall, 0).id);
            expect(log.sets.length, run).toBeGreaterThan(0);
            for (const set of log.sets) {
                expect(set, run).toHaveLength(FIGURINE_EVENT_BYTES.length);
                expect(set, run).toEqual(log.sets[0]);
            }
        }
    });

    it("TWW-34: each figurine made in its made run's save and not in its empty run's", () => {
        for (const [no, s] of TWW_FIGURINE_SIGHTINGS) {
            const [made] = readRun(s.made.run).sets;
            const [empty] = readRun(s.empty.run).sets;
            expect(made && isMade(made, no), `figurine ${no} in ${s.made.run}`).toBe(true);
            expect(empty && isMade(empty, no), `figurine ${no} in ${s.empty.run}`).toBe(false);
        }
    });
});
