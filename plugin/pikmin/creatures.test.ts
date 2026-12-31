import fs from 'node:fs';
import path from 'node:path';
import { guardNotNull, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { fakePikminMemory } from './fixtures/fake-pikmin.js';
import { readPikminRaw, type PikminRaw } from './source.js';
import { areaOfStage } from './stages.js';
import { placedIn } from './tools/assets.js';
import { placedAs } from './tools/pins.js';

/*
 * The creatures as real runs had them in memory (PIKMIN_RUN, a folder of MEM1 dumps, `ram-*.bin`),
 * held against what the player's disc places (PIKMIN_DISC). Made-up memory is written through the
 * reader's own offsets, so it can't show one of them wrong; this can.
 */
const RUN = findLocalEnv('PIKMIN_RUN');
const DISC = findLocalEnv('PIKMIN_DISC');
const TIMEOUT_MS = 120_000;
/* how far one may have walked from where the disc puts it, in the game's units: those on foot and in the water stay within about 260 */
const NEAR = 600;
/* it flies after him wherever he goes, so only its area is held */
const ROAMS = 'snitchbug';

function discFile(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => {
        const out = new Uint8Array(length);
        return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
    } };
}

const areasOf = (folder: string): { file: string; area: NonNullable<PikminRaw['area']> }[] =>
    fs.readdirSync(folder).filter(f => /^ram-.*\.bin$/.test(f)).sort().flatMap(file => {
        const raw = readPikminRaw(fakePikminMemory(new Uint8Array(fs.readFileSync(path.join(folder, file)))));
        return raw?.area && raw.area.creatures.length > 0 ? [{ file, area: raw.area }] : [];
    });

describe.skipIf(!RUN)('the creatures of a real run', () => {
    it('PIKMIN-44: each has as much life as its kind can have, or less, and none has none', { timeout: TIMEOUT_MS }, () => {
        const seen = areasOf(RUN ?? '');
        expect(seen.length).toBeGreaterThan(0);
        for (const { file, area } of seen)
            for (const { is, health } of area.creatures) {
                if (!health) continue;
                expect(health.left, `${file}: ${is}`).toBeGreaterThan(0);
                expect(health.left, `${file}: ${is}`).toBeLessThanOrEqual(health.full);
            }
    });

    it.skipIf(!DISC)('PIKMIN-44: each is of a kind the disc puts there, not far from where', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(DISC ?? ''));
        const lost: string[] = [];
        for (const { file, area } of areasOf(RUN ?? '')) {
            const place = areaOfStage(area.stage);
            guardNotNull(place, 'no such area');
            const placed = placedIn(disc, place).flatMap(p => p.things).map(t => ({ is: placedAs(t.thing), at: t.at }));
            for (const { is, at } of area.creatures)
                if (!placed.some(p => p.is === is && (is === ROAMS || Math.hypot(p.at[0] - at[0], p.at[2] - at[2]) < NEAR))) lost.push(`${file}: ${is}`);
        }
        expect(lost).toEqual([]);
    });
});
