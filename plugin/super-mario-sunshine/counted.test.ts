import fs from 'node:fs';
import { countFullList, parseSupportFile, type InputFile } from '@mabelguide/sdk';
import { findBuiltGame } from '@mabelguide/sdk/host';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { momentsIn, readBuilt, recorded } from '../gamecube/fixtures/counted.js';
import { NOTHING_TO_USE, nothingToUse, ofTheMaps, ofTheMoments, ofThePack } from './counted.fixtures.js';
import { fakeSunshineMemory } from './fixtures/fake-sunshine.js';
import { sunshinePack } from './pack.js';
import { readSunshineRaw, SUNSHINE_GAME_ID } from './source.js';

/*
 * The numbers support.json gives, held to the pack, to the maps your own Mabel built (GAMECUBE_MAPS) and to
 * memory recorded in running games (GAMECUBE_MOMENTS): .env.local.example.
 */
const MAPS = findLocalEnv('GAMECUBE_MAPS');
const MOMENTS = findLocalEnv('GAMECUBE_MOMENTS');
const DISC = findLocalEnv('SUNSHINE_DISC');
const TIMEOUT_MS = 120_000;
const { features } = parseSupportFile(fs.readFileSync(new URL('./support.json', import.meta.url), 'utf8'));

describe('the counts of Super Mario Sunshine’s support record', () => {
    it('SUNSHINE-45: are what the pack has, with what is missing by name', () => {
        const counts = ofThePack();
        expect(Object.keys(counts).length).toBeGreaterThan(25);
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS)('SUNSHINE-45: are what the built maps have', { timeout: TIMEOUT_MS }, () => {
        const counts = ofTheMaps(readBuilt(MAPS ?? '', SUNSHINE_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });

    it.skipIf(!MAPS)('SUNSHINE-45: are what the sdk’s own count finds in the built maps', { timeout: TIMEOUT_MS }, () => {
        const { catalogue, theme } = sunshinePack;
        const found = countFullList({ catalogue, theme, built: findBuiltGame(MAPS ?? '', { gameId: SUNSHINE_GAME_ID, catalogue }) });
        expect(found['look.logo']).toMatchObject({ have: 1, missing: [] });
        for (const id of ['map.peoplePictures', 'ref.peoplePictures'] as const) {
            expect({ id, have: features[id]?.count?.have }).toEqual({ id, have: found[id]?.have });
            expect(features[id]?.count?.missing ?? []).toEqual(found[id]?.missing ?? []);
        }
    });

    it.skipIf(!DISC)('SUNSHINE-45: leave out of the chat’s things only the places where the disc has nothing to use', { timeout: TIMEOUT_MS }, () => {
        const fd = fs.openSync(DISC ?? '', 'r');
        const image: InputFile = { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => {
            const out = new Uint8Array(length);
            return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
        } };
        expect(nothingToUse(openGcDisc(image)).sort()).toEqual([...NOTHING_TO_USE]);
        fs.closeSync(fd);
    });

    it.skipIf(!MAPS || !MOMENTS)('SUNSHINE-45: are what was recorded in the running game', { timeout: TIMEOUT_MS }, () => {
        const moments = momentsIn(MOMENTS ?? '', SUNSHINE_GAME_ID, memory => readSunshineRaw(fakeSunshineMemory(memory)));
        expect(moments.length).toBeGreaterThan(0);
        const counts = ofTheMoments(moments, readBuilt(MAPS ?? '', SUNSHINE_GAME_ID));
        expect(recorded(features, counts)).toEqual(counts);
    });
});
