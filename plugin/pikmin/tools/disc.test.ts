import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { InputFile } from '@mabelguide/sdk';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { findBuildId, openGcDisc } from '../../gamecube/disc.js';
import { missions } from '../guide/missions.js';
import { PART_NOTES } from '../guide/part-notes.js';
import { partsList } from '../guide/parts-list.js';
import { walkthrough } from '../guide/walkthrough.js';
import { SURPRISES } from '../met.js';
import { PARTS } from '../parts.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { AREAS, PIKMIN_US_BUILD } from '../stages.js';
import { pinsOf } from './assets.js';
import { groundOf } from './maps.js';
import { readMod } from './mod.js';
import { readLoads, readWaypoints } from './tables.js';

/*
 * The readers on the player's own disc image (PIKMIN_DISC): skipped unless it's set, as the disc
 * never leaves the PC it's on. It asserts shapes, never the disc's numbers.
 */
const discPath = findLocalEnv('PIKMIN_DISC');
const TIMEOUT_MS = 120_000;

function discFile(path: string): InputFile {
    const fd = fs.openSync(path, 'r');
    return {
        name: 'mine.iso',
        size: fs.fstatSync(fd).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
        },
    };
}

describe.skipIf(!discPath)('the disc itself', () => {
    it('PIKMIN-28: marks each of the ship’s 30 parts once, and the Onions still to be found', { timeout: TIMEOUT_MS }, () => {
        const file = discFile(discPath ?? '');
        expect(findBuildId(file)).toBe(PIKMIN_US_BUILD);
        const disc = openGcDisc(file);
        const pins = AREAS.flatMap(a => pinsOf(disc, a));
        expect(pins.filter(p => p.category === PIN_CATEGORIES.parts && !p.id.includes('_')).map(p => p.id).sort()).toEqual(PARTS.map(p => p.id).sort());
        /* he has the red one from the start, so it never waits */
        expect([...new Set(pins.filter(p => p.id.endsWith('-onion-waiting')).map(p => p.id))].sort()).toEqual(['blue-onion-waiting', 'yellow-onion-waiting']);
        for (const area of AREAS) {
            const own = pins.filter(p => p.area === area.id);
            expect(own.some(p => p.id === 'ship'), area.id).toBe(true);
            expect(new Set(own.map(p => p.id)).size, area.id).toBe(own.length);
        }
    });

    it('PIKMIN-35: Missions has each part in the area it lies in, and asks for as many as the disc does', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const least = new Map(readLoads(disc.read('dataDir/parms/pelMgr.bin')).map(l => [l.id, l.least]));
        const areaOf = new Map(AREAS.flatMap(a => pinsOf(disc, a).map(p => [p.id, a.id] as const)));
        expect(PART_NOTES.map(p => [p.id, p.least, p.area])).toEqual(PART_NOTES.map(p => [p.id, least.get(p.id), areaOf.get(p.id)]));
    });

    it('PIKMIN-41: every place a step, a row or a list names is on the map it names', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const pins = new Map(AREAS.map(a => [a.id, new Set(pinsOf(disc, a).map(p => p.id))]));
        const steps = walkthrough.chapters.flatMap(c => c.steps);
        const named = [
            ...steps.flatMap(s => (s.pinId ? [{ from: s.id, areas: s.locationId ? [s.locationId] : AREAS.map(a => a.id), pin: s.pinId }] : [])),
            ...missions.flatMap(m => (m.pins ?? []).map(p => ({ from: m.id, areas: [p.locationId], pin: p.pinId }))),
            ...(partsList.entries ?? []).map(e => ({ from: e.id, areas: [e.locationId ?? ''], pin: e.pinId ?? '' })),
        ];
        /* a colour is grown where its Onion stands, and that is in every area he may be in but the last ones' */
        expect(named.flatMap(({ from, areas, pin }) => areas.filter(a => !pins.get(a)?.has(pin)).map(a => `${from}: ${pin} isn't in ${a}`))).toEqual([]);
        expect(steps.filter(s => s.pinId).length / steps.length).toBeGreaterThan(0.6);
    });

    it('PIKMIN-45: each of the eight nobody expects has its mark, where the disc has it', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        const bosses = AREAS.flatMap(a => pinsOf(disc, a)).filter(p => p.category === PIN_CATEGORIES.bosses);
        const known = SURPRISES.map(s => s.id).filter(id => bosses.some(b => b.id.startsWith(`boss_${id}_`)));
        expect(known).toEqual(SURPRISES.map(s => s.id));
        /* of three snagrets one holds the part, and only its mark ticks */
        const ticks = bosses.filter(b => b.collectedBy !== undefined).map(b => SURPRISES.find(s => b.id.startsWith(`boss_${s.id}_`))?.id);
        expect(ticks.sort()).toEqual(SURPRISES.filter(s => s.holds !== undefined).map(s => s.id).sort());
        expect(bosses.filter(b => b.id.startsWith('boss_snagret_'))).toHaveLength(3);
    });

    it('PIKMIN-28: every level reads, with ground and paths', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(discPath ?? ''));
        for (const area of AREAS) {
            const model = readMod(disc.read(`dataDir/courses/${area.model}`));
            expect(model.triangles.length, area.id).toBeGreaterThan(1000);
            expect(groundOf(model.collision).dry.length, area.id).toBeGreaterThan(1000);
            expect(readWaypoints(model.trailer).length, area.id).toBeGreaterThan(10);
        }
    });
});
