import fs from 'node:fs';
import { parseSupportFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { momentsIn, readBuilt, recorded } from '../gamecube/fixtures/counted.js';
import { ofTheMaps, ofTheMoments, ofThePack, readCards } from './counted.fixtures.js';
import { fakeTtydMemory } from './fixtures/fake-ttyd.js';
import { FOE_TITLES } from './guide/foe-names.js';
import { readTtydRaw, TTYD_GAME_ID } from './source.js';

/*
 * The numbers support.json gives, held to the pack, to the maps your own Mabel built (GAMECUBE_MAPS) and to
 * memory recorded in running games (GAMECUBE_MOMENTS): .env.local.example.
 */
const MAPS = findLocalEnv('GAMECUBE_MAPS');
const MOMENTS = findLocalEnv('GAMECUBE_MOMENTS');
const TIMEOUT_MS = 120_000;
const { features } = parseSupportFile(fs.readFileSync(new URL('./support.json', import.meta.url), 'utf8'));

describe('the counts of The Thousand-Year Door’s support record', () => {
    it('TTYD-29: are what the pack has, with what is missing by name', () => {
        const counts = ofThePack();
        expect(Object.keys(counts).length).toBeGreaterThan(20);
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS)('TTYD-29: are what the built maps have', { timeout: TIMEOUT_MS }, () => {
        const counts = ofTheMaps(readBuilt(MAPS ?? '', TTYD_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS)('TTYD-36: each foe is called on the Map what its card is, so that the one finds the other', () => {
        const cards = readCards(readBuilt(MAPS ?? '', TTYD_GAME_ID)).map(c => c.name);
        expect(cards.sort()).toEqual([...FOE_TITLES.values()].sort());
    });

    it.skipIf(!MAPS || !MOMENTS)('TTYD-29: are what was recorded in the running game', { timeout: TIMEOUT_MS }, () => {
        const moments = momentsIn(MOMENTS ?? '', TTYD_GAME_ID, memory => readTtydRaw(fakeTtydMemory(memory)));
        expect(moments.length).toBeGreaterThan(0);
        const counts = ofTheMoments(moments, readBuilt(MAPS ?? '', TTYD_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });
});
