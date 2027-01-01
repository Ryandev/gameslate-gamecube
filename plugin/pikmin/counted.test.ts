import fs from 'node:fs';
import { parseSupportFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { momentsIn, readBuilt, recorded, share } from '../gamecube/fixtures/counted.js';
import { ofTheMaps, ofTheMoments, ofThePack } from './counted.fixtures.js';
import { fakePikminMemory } from './fixtures/fake-pikmin.js';
import { PIKMIN_GAME_ID, readPikminRaw } from './source.js';

/*
 * The numbers support.json gives, held to the pack, to the maps your own Mabel built (GAMECUBE_MAPS) and to
 * memory recorded in running games (GAMECUBE_MOMENTS): .env.local.example.
 */
const MAPS = findLocalEnv('GAMECUBE_MAPS');
const MOMENTS = findLocalEnv('GAMECUBE_MOMENTS');
const TIMEOUT_MS = 120_000;
const { features } = parseSupportFile(fs.readFileSync(new URL('./support.json', import.meta.url), 'utf8'));

describe('the counts of Pikmin’s support record', () => {
    it('PIKMIN-61: are what the pack has, with what is missing by name', () => {
        const counts = ofThePack();
        expect(Object.keys(counts).length).toBeGreaterThan(25);
        expect(recorded(features, counts)).toEqual(counts);
    });

    it('PIKMIN-61: name each missing thing once, and the first ten of a great many', () => {
        const all = Array.from({ length: 130 }, (_, i) => i);
        const name = (i: number): string => (i < 2 ? 'Wall' : `Wall ${i}`);
        expect(share(all.slice(0, 4), { has: i => i === 3, name })).toEqual({ have: 1, of: 4, missing: ['Wall', 'Wall (2)', 'Wall 2'] });
        expect(share(all, { has: () => false, name }).missing).toHaveLength(10);
        expect(share(all, { has: () => true, name })).toEqual({ have: 130, of: 130 });
    });

    it.skipIf(!MAPS)('PIKMIN-61: are what the built maps have', { timeout: TIMEOUT_MS }, () => {
        const counts = ofTheMaps(readBuilt(MAPS ?? '', PIKMIN_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS || !MOMENTS)('PIKMIN-61: are what was recorded in the running game', { timeout: TIMEOUT_MS }, () => {
        const moments = momentsIn(MOMENTS ?? '', PIKMIN_GAME_ID, memory => readPikminRaw(fakePikminMemory(memory)));
        expect(moments.length).toBeGreaterThan(0);
        const counts = ofTheMoments(moments, readBuilt(MAPS ?? '', PIKMIN_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });
});
