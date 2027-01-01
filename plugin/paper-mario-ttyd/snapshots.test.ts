import fs from 'node:fs';
import path from 'node:path';
import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { fakeTtydMemory } from './fixtures/fake-ttyd.js';
import { FLAG_SET } from './flags.js';
import { catalogue } from './pack.js';
import { readTtydRaw, ttydState } from './source.js';

/*
 * Memory dumps of headless runs (TTYD_SNAPSHOTS), each beside what the game's own screen showed at that
 * moment, read off a screenshot by hand. Nothing here is the dumps'.
 */
const DIR = findLocalEnv('TTYD_SNAPSHOTS');
const SeenSchema = z
    .object({
        phase: z.enum(['title', 'menu', 'in_stage']),
        room: z.string().optional(),
        counters: z.record(z.string(), z.number()).default({}),
        /** the way he faces, flies or sails, where that is straight to a side */
        facing: z.union([z.literal(90), z.literal(270)]).optional(),
        /** a Star Piece was picked up, and nothing else happened, since an earlier dump */
        pickedSince: z.string().optional(),
        /** the foes of a battle from the left, one with its health where the screen has the number */
        foes: z.array(z.tuple([z.string(), z.number()]).or(z.string())).optional(),
        /** the parts behind him of the job in hand: how many, and the title */
        job: z.object({ title: z.string(), done: z.number() }).optional(),
    })
    .strict();

const names = DIR ? fs.readdirSync(DIR).flatMap(f => (f.endsWith('.seen.json') ? [f.slice(0, -'.seen.json'.length)] : [])) : [];
const seenIn = (name: string) => SeenSchema.parse(JSON.parse(fs.readFileSync(path.join(DIR ?? '', `${name}.seen.json`), 'utf8')));
const stateIn = (name: string) => {
    const raw = readTtydRaw(fakeTtydMemory(new Uint8Array(fs.readFileSync(path.join(DIR ?? '', `${name}.bin`)))));
    if (!raw) throw new Error(`no read of ${name}`);
    return ttydState(raw, 1);
};
const flagsIn = (name: string) => (stateIn(name).flagSets?.[FLAG_SET] ?? []).flatMap((byte, i) => [0, 1, 2, 3, 4, 5, 6, 7].filter(bit => (byte >> bit) & 1).map(bit => i * 8 + bit));

describe.runIf(DIR)('against the screen', () => {
    it('has dumps to check', () => expect(names.length).toBeGreaterThan(0));

    it.each(names)('TTYD-10, 11, 12, 24: %s', name => {
        const [seen, state] = [seenIn(name), stateIn(name)];
        expect(state.phase).toBe(seen.phase);
        if (seen.phase !== 'in_stage') return expect(state.counters).toBeUndefined();
        expect(state.locationId).toBe(seen.room);
        expect(state.counters).toMatchObject(seen.counters);
        if (seen.facing !== undefined) expect(state.position?.headingDeg).toBeCloseTo(seen.facing);
    });

    it.each(names.filter(n => seenIn(n).foes))('TTYD-36, 37: %s: the foes the screen shows, and their health', name => {
        const foes = (stateIn(name).enemies ?? []).filter(e => e.health).sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
        const seen = (seenIn(name).foes ?? []).map(foe => (typeof foe === 'string' ? { name: foe } : { name: foe[0], left: foe[1] }));
        expect(foes.map(e => e.label)).toEqual(seen.map(s => s.name));
        seen.forEach(({ left }, i) => left === undefined || expect(foes[i]?.health?.left).toBe(left));
    });

    it.each(names.filter(n => seenIn(n).job))('TTYD-40: %s: the parts of the job in hand', name => {
        const { title = '', done } = seenIn(name).job ?? {};
        const job = catalogue.missions.find(m => m.title === title);
        expect((job?.steps ?? []).filter(s => s.done && evaluate(s.done, stateIn(name)) === 'met')).toHaveLength(done ?? NaN);
    });

    it.each(names.filter(n => seenIn(n).pickedSince))('TTYD-07, 12: %s: one flag and one Star Piece more', name => {
        const before = seenIn(name).pickedSince ?? '';
        const had = new Set(flagsIn(before));
        expect(flagsIn(name).filter(f => !had.has(f))).toHaveLength(1);
        for (const id of ['starPieces', 'starPiecesFound']) expect(stateIn(name).counters?.[id]).toBe((stateIn(before).counters?.[id] ?? NaN) + 1);
    });
});
