import fs from 'node:fs';
import { parseSupportFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { momentsIn, readBuilt, recorded } from '../gamecube/fixtures/counted.js';
import { ofTheMaps, ofTheMoments, ofThePack } from './counted.fixtures.js';
import { fakePikmin2Memory } from './fixtures/fake-pikmin-2.js';
import { PIKMIN2_GAME_ID, readPikmin2Raw } from './read.js';

/*
 * The numbers support.json gives, held to the pack, to the maps your own Mabel built (GAMECUBE_MAPS) and to
 * memory recorded in running games (GAMECUBE_MOMENTS): .env.local.example.
 */
const MAPS = findLocalEnv('GAMECUBE_MAPS');
const MOMENTS = findLocalEnv('GAMECUBE_MOMENTS');
const TIMEOUT_MS = 120_000;
const { features } = parseSupportFile(fs.readFileSync(new URL('./support.json', import.meta.url), 'utf8'));

describe('the counts of Pikmin 2’s support record', () => {
    it('PIKTWO-78: are what the pack has, with what is missing by name', () => {
        const counts = ofThePack();
        expect(Object.keys(counts).length).toBeGreaterThan(25);
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS)('PIKTWO-78: are what the built maps have', { timeout: TIMEOUT_MS }, () => {
        const counts = ofTheMaps(readBuilt(MAPS ?? '', PIKMIN2_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS || !MOMENTS)('PIKTWO-78: are what was recorded in the running game', { timeout: TIMEOUT_MS }, () => {
        const moments = momentsIn(MOMENTS ?? '', PIKMIN2_GAME_ID, memory => readPikmin2Raw(fakePikmin2Memory(memory)));
        expect(moments.length).toBeGreaterThan(0);
        const counts = ofTheMoments(moments, readBuilt(MAPS ?? '', PIKMIN2_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });
});
