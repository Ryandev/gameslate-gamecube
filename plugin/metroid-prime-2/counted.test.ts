import fs from 'node:fs';
import { parseSupportFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { ofPack } from '../metroid/fixtures/counted.js';
import { withMetroidModule } from '../testing/wasm.js';
import { COUNTED, ofDisc, ofDumps } from './fixtures/counted.js';
import { BUILD_TIMEOUT_MS, DISC } from './fixtures/disc.js';

/* The numbers support.json gives, held to the pack, to your own disc and to the recorded states (.env.local.example). */
withMetroidModule();

const DUMPS = findLocalEnv('PRIME2_SNAPSHOTS');
const { features } = parseSupportFile(fs.readFileSync(new URL('./support.json', import.meta.url), 'utf8'));
const recorded = (ids: readonly string[]) => Object.fromEntries(ids.map(id => [id, features[id]?.count]));

describe('the counts of the support record', () => {
    it('ECHOES-30: are what the pack has, with what is missing by name', () => {
        const counts = ofPack(COUNTED);
        expect(Object.keys(counts).length).toBeGreaterThan(40);
        expect(recorded(Object.keys(counts))).toEqual(counts);
    });

    it.runIf(DISC)('ECHOES-30: are what the disc has', { timeout: BUILD_TIMEOUT_MS }, () => {
        const counts = ofDisc();
        expect(Object.keys(counts).length).toBeGreaterThan(5);
        expect(recorded(Object.keys(counts))).toEqual(counts);
    });

    it.runIf(DUMPS)('ECHOES-30: say a place is seen only where a recorded state stands in it', { timeout: BUILD_TIMEOUT_MS }, () => {
        const counts = ofDumps(DUMPS ?? '');
        expect(recorded(Object.keys(counts))).toEqual(counts);
    });
});
