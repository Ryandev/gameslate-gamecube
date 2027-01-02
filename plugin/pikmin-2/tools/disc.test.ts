import fs from 'node:fs';
import { actorLabelToSlug, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { CREATURE_LABELS } from '../guide/creature-notes.js';
import { KIT } from '../kit.js';
import { AREAS, PIKMIN2_US_BUILD } from '../stages.js';
import { GROUND_TREASURES } from '../treasures.js';
import { filesOf, pinsOf } from './assets.js';
import { groundOf } from './maps.js';
import { buildPictures } from './pictures.js';

/*
 * The readers on the player's own disc image (PIKMIN2_DISC): skipped unless it's set, as the disc
 * never leaves the PC it's on. It asserts shapes, never the disc's numbers.
 */
const discPath = findLocalEnv('PIKMIN2_DISC');
const TIMEOUT_MS = 120_000;

function discFile(path: string): InputFile {
    const fd = fs.openSync(path, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => { const out = new Uint8Array(length); return out.subarray(0, fs.readSync(fd, out, 0, length, offset)); } };
}

describe.skipIf(!discPath)('the disc itself', () => {
    const disc = (): GcDisc => openGcDisc(discFile(discPath ?? ''));

    it('PIKTWO-27: marks each treasure above ground once, in the area that counts it, and every cave', { timeout: TIMEOUT_MS }, () => {
        expect(findBuildId(discFile(discPath ?? ''))).toBe(PIKMIN2_US_BUILD);
        const d = disc();
        const known = new Set(GROUND_TREASURES.map(t => t.id));
        const found = AREAS.map(area => ({ area, pins: pinsOf(d, area) }));
        expect(found.flatMap(f => f.pins.filter(p => known.has(p.id)).map(p => p.id)).sort()).toEqual([...known].sort());
        for (const { area, pins } of found) {
            expect([area.id, pins.filter(p => known.has(p.id)).length]).toEqual([area.id, area.ground]);
            expect(area.caves.filter(c => !pins.some(p => p.id === c.id))).toEqual([]);
            expect(pins.some(p => p.id === 'ship'), area.id).toBe(true);
        }
        /* PIKTWO-47: the two big ones above ground, each once */
        expect(found.flatMap(f => f.pins.filter(p => p.category === 'bosses').map(p => [f.area.id, p.id]))).toEqual([['awakening-wood', 'boss-burrowing-snagret'], ['perplexing-pool', 'boss-toady-bloyster']]);
        /* each of the three waits somewhere until it is found */
        expect([...new Set(found.flatMap(f => f.pins.filter(p => p.id.endsWith('-onion-waiting')).map(p => p.id)))].sort()).toEqual(['blue-onion-waiting', 'red-onion-waiting', 'yellow-onion-waiting']);
    });

    it('PIKTWO-67: has a picture for every creature with a name and every piece of the kit, and the rest beside them, no two the same', { timeout: TIMEOUT_MS }, () => {
        const made = buildPictures(disc()).flatMap(o => (o.kind === 'image' ? [o] : []));
        const names = [...new Set([...CREATURE_LABELS.values()].map(actorLabelToSlug)), ...KIT.map(p => p.id)];
        expect(made.slice(0, names.length).map(o => o.id)).toEqual(names);
        /* but for a captain's face, which serves on the Map and on his page */
        const faces = made.filter(o => o.id.startsWith('face-'));
        expect(faces).toHaveLength(3);
        expect(new Set(made.map(o => Buffer.from(o.pixels).toString('base64'))).size).toBe(made.length - faces.length);
        /* each shows something, on nothing */
        expect(made.filter(o => { const alpha = o.pixels.filter((_, i) => i % 4 === 3); return !alpha.includes(0) || !alpha.includes(255); }).map(o => o.id)).toEqual([]);
    });

    it('PIKTWO-66: nothing else has its mark where a cave has, and the one cave under a clog says so', { timeout: TIMEOUT_MS }, () => {
        const d = disc();
        const mouths = AREAS.flatMap(area => {
            const pins = pinsOf(d, area);
            return area.caves.map(cave => {
                const mouth = pins.find(p => p.id === cave.id);
                const near = pins.filter(p => p.id.replace('-unknown', '') !== cave.id && p.world && mouth?.world && Math.hypot(p.world[0] - mouth.world[0], p.world[2] - mouth.world[2]) < 20);
                return { cave: cave.id, near: near.map(p => p.id), isUnder: pins.find(p => p.id === `${cave.id}-unknown`)?.context?.includes('clog'), isTold: mouth?.context?.includes('clog') };
            });
        });
        expect(mouths.filter(m => m.near.length > 0)).toEqual([]);
        expect(mouths.filter(m => m.isUnder).map(m => m.cave)).toEqual(['shower-room']);
        /* he has been down it: the clog is gone */
        expect(mouths.filter(m => m.isTold).map(m => m.cave)).toEqual([]);
    });

    it('PIKTWO-27: every level reads, with ground, water where there is some, and ways', { timeout: TIMEOUT_MS }, () => {
        const d = disc();
        const known = new Set(GROUND_TREASURES.map(t => t.id));
        for (const area of AREAS) {
            const files = filesOf(d, area);
            expect(files.model.model.triangles.length, area.id).toBeGreaterThan(1000);
            expect(groundOf({ ...files, spots: files.ways }).dry.length, area.id).toBeGreaterThan(500);
            expect(files.ways.length, area.id).toBeGreaterThan(10);
            /* PIKTWO-31: whatever is cut away of the ground, each way, treasure and cave still has some under it */
            const { dry, wet } = groundOf({ ...files, spots: [...files.ways, ...files.pins.map(p => p.world)] });
            const under = ([x, , z]: readonly [number, number, number]): boolean => [...dry, ...wet].some(([a, b, c]) => {
                const sides = [[a, b], [b, c], [c, a]].map(([p = a, q = b]) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x));
                return sides.every(s => s >= 0) || sides.every(s => s <= 0);
            });
            const goals = files.pins.filter(p => known.has(p.id) || area.caves.some(c => c.id === p.id));
            expect(goals.length, area.id).toBe(area.ground + area.caves.length);
            expect(goals.filter(p => !under(p.world)).map(p => p.id), area.id).toEqual([]);
            expect(files.ways.filter(w => !under(w)).length, area.id).toBeLessThan(files.ways.length / 50);
            /* every pin stands on the ground or a little over it, so places and ground go by one measure */
            const [xs, zs] = [files.collision.map(t => t.a.x), files.collision.map(t => t.a.z)];
            const span = (all: readonly number[]): [number, number] => all.reduce<[number, number]>(([lo, hi], n) => [Math.min(lo, n), Math.max(hi, n)], [Infinity, -Infinity]);
            const [[x0, x1], [z0, z1]] = [span(xs), span(zs)];
            expect(files.pins.filter(p => p.world[0] < x0 || p.world[0] > x1 || p.world[2] < z0 || p.world[2] > z1), area.id).toEqual([]);
        }
    });
});
