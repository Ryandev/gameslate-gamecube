import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { fakeSunshineMemory } from './fixtures/fake-sunshine.js';
import { BLUE_COINS_AN_AREA, FLAG_SET } from './flags.js';
import { readSunshineRaw, sunshineState } from './source.js';
import { PLACES } from './stages.js';

/*
 * Memory dumps of headless runs (SUNSHINE_SNAPSHOTS), each beside what the game's own screen showed at
 * that moment, read off a screenshot by hand. Nothing here is the dumps'.
 */
const DIR = findLocalEnv('SUNSHINE_SNAPSHOTS');
const SeenSchema = z
    .object({
        phase: z.enum(['title', 'menu', 'in_stage']),
        place: z.string().optional(),
        counters: z.record(z.string(), z.number()).default({}),
        facing: z.enum(['north']).optional(),
        /** the nozzles on his tank, as its picture draws them, and that it was full */
        worn: z.array(z.string()).optional(),
        fullTank: z.literal(true).optional(),
        /** he sprayed, or walked straight on, in the same run since an earlier dump */
        sprayedSince: z.string().optional(),
        walkedSince: z.string().optional(),
    })
    .strict();
const NORTH_DEG = 180;
const SHINE_FLAGS = 120;
const FIRST_BLUE = SHINE_FLAGS;
const AREAS_WITH_BLUE = 9;
const TURN_SLACK_DEG = 2;

const names = DIR ? fs.readdirSync(DIR).flatMap(f => (f.endsWith('.seen.json') ? [f.slice(0, -'.seen.json'.length)] : [])) : [];
const seenIn = (name: string) => SeenSchema.parse(JSON.parse(fs.readFileSync(path.join(DIR ?? '', `${name}.seen.json`), 'utf8')));
const stateIn = (name: string) => {
    const raw = readSunshineRaw(fakeSunshineMemory(new Uint8Array(fs.readFileSync(path.join(DIR ?? '', `${name}.bin`)))));
    if (!raw) throw new Error(`no read of ${name}`);
    return sunshineState(raw, 1);
};
const counter = (name: string, id: string) => {
    const n = stateIn(name).counters?.[id];
    if (n === undefined) throw new Error(`${name} has no ${id}`);
    return n;
};
const placeOf = (name: string) => {
    const { position } = stateIn(name);
    if (!position) throw new Error(`nowhere in ${name}`);
    return position;
};

/* what the disc places there in that episode, by hand from its scene (creatures.test.ts holds the kinds) */
const BIANCO_3 = { 'Pokey head': 14, Pondskater: 4, Plurp: 2, 'Seedy Pod': 4, 'Wire Trap': 1 } as const;

describe.runIf(DIR)('against the screen', () => {
    it('has dumps to check', () => expect(names.length).toBeGreaterThan(0));

    it.each(names)('SUNSHINE-10, 11, 12: %s', name => {
        const seen = seenIn(name);
        const state = stateIn(name);
        expect(state.phase).toBe(seen.phase);
        if (seen.phase !== 'in_stage') return expect(state.counters).toBeUndefined();
        expect(PLACES.find(p => p.id === state.locationId)?.name).toBe(seen.place);
        expect(state.counters).toMatchObject(seen.counters);
        if (seen.worn) expect(state.inventory).toEqual(seen.worn);
        if (seen.fullTank) expect(counter(name, 'water')).toBe(counter(name, 'waterMax'));
        if (seen.facing === 'north') expect(state.position?.headingDeg).toBe(NORTH_DEG);
        /* the game's own two books agree: the flags, and the count it keeps beside them */
        const bits = state.flagSets?.[FLAG_SET] ?? [];
        const set = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i).filter(f => ((bits[f >> 3] ?? 0) >> (f & 7)) & 1).length;
        expect(set(0, SHINE_FLAGS)).toBe(state.counters?.['shines']);
        expect(set(FIRST_BLUE, AREAS_WITH_BLUE * BLUE_COINS_AN_AREA)).toBe(state.counters?.['blueCoins']);
    });

    it.each(names.filter(n => seenIn(n).phase === 'in_stage'))('SUNSHINE-24: %s: no creature the episode has none of, and no more than it has', name => {
        const { enemies, locationId, counters } = stateIn(name);
        const found = new Map<string, number>();
        for (const { label } of enemies ?? []) found.set(label, (found.get(label) ?? 0) + 1);
        const has: Readonly<Record<string, number>> = locationId === 'bianco-hills' && counters?.['episode'] === 2 ? BIANCO_3 : {};
        for (const [label, some] of found) expect(some, label).toBeLessThanOrEqual(has[label] ?? 0);
        if (locationId === 'bianco-hills') expect([...found.keys()]).toEqual(expect.arrayContaining(['Pondskater', 'Seedy Pod', 'Plurp', 'Wire Trap']));
        expect(enemies, 'the stage has made its creatures').toBeDefined();
    });

    it.each(names.filter(n => seenIn(n).sprayedSince))('SUNSHINE-12: %s: the water went down, and what the tank holds did not', name => {
        const before = seenIn(name).sprayedSince ?? '';
        expect(counter(name, 'water')).toBeLessThan(counter(before, 'water'));
        expect(counter(name, 'waterMax')).toBe(counter(before, 'waterMax'));
    });

    it.each(names.filter(n => seenIn(n).walkedSince))('SUNSHINE-11: %s: he faces the way he walked', name => {
        const [from, to] = [placeOf(seenIn(name).walkedSince ?? ''), placeOf(name)];
        const wentDeg = (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI;
        expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeGreaterThan(500);
        expect(Math.abs((to.headingDeg ?? NaN) - ((wentDeg + 360) % 360))).toBeLessThan(TURN_SLACK_DEG);
    });
});
