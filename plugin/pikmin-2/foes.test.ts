import fs from 'node:fs';
import path from 'node:path';
import { ActorNotesFileSchema, GameStateSchema, guardNotNull, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc, type GcDisc } from '../gamecube/disc.js';
import { FOE_NAMES, SURPRISES } from './creatures.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { buildCreatureNotes, FOES } from './guide/creature-notes.js';
import { readPikmin2Raw, type Pikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import type { Area } from './stages.js';
import { readPlaces, type Placed } from './tools/places.js';

function live(f: FakePikmin2) {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('no read');
    const state = pikmin2State(raw, 1);
    GameStateSchema.parse(state);
    return state.enemies?.map(({ id: _, ...e }) => e);
}
const labels = (f: FakePikmin2) => live(f)?.map(e => e.label);

describe('the creatures of the area', () => {
    it('PIKTWO-50: each is where the game has it, by its own name, with what its gauge shows', () => {
        expect(live({ live: [{ kind: 42, at: [10, 20, -30], left: 61.4, full: 750 }, { kind: 17, at: [1, 2, 3] }] })).toEqual([
            { label: 'Orange Bulborb', notes: 'full_grown_bulborbs', x: 10, y: 20, z: -30, health: { left: 61, full: 750 } },
            { label: 'Yellow Wollywog', notes: 'wollywogs', x: 1, y: 2, z: 3, health: { left: 100, full: 100 } },
        ]);
    });

    it('PIKTWO-50: the two bloysters are the one manager’s, and each goes by its own name', () => {
        expect(labels({ live: [{ kind: 101 }, { kind: 71 }], foes: { 71: [1, 0] } })).toEqual(['Toady Bloyster', 'Ranging Bloyster']);
    });

    it('PIKTWO-50: one that hides, one not to be seen, one that is beaten and what is no creature are left out', () => {
        /* a sheargrub in the ground, a skitter leaf as a leaf; a flower, an egg, a pellet plant, a boulder */
        const hides = [{ kind: 12, noGauge: true }, { kind: 79, noGauge: true }, { kind: 56, dead: true, unseen: true }, { kind: 2, dead: true }, { kind: 2, left: 0 }];
        expect(live({ live: [...hides, ...[3, 37, 0, 19].map(kind => ({ kind }))] })).toEqual([]);
        expect(labels({ live: [{ kind: 12 }, { kind: 79 }, ...hides] })).toEqual(['Female Sheargrub', 'Skitter Leaf']);
    });

    it('PIKTWO-50: one that never has a gauge is there without health, but not while it is not to be seen', () => {
        expect(live({ live: [{ kind: 9, noGauge: true }, { kind: 16, noGauge: true, unseen: true }] })).toEqual([{ label: 'Iridescent Flint Beetle', notes: 'flint_and_glint_beetles_doodlebug', x: 0, y: 0, z: 0 }]);
        /* its gauge comes with the first hit */
        expect(live({ live: [{ kind: 54, left: 50 }], foes: { 54: [0, 1] } })).toMatchObject([{ label: 'Mamuta', health: { left: 50, full: 100 } }]);
    });

    it('PIKTWO-51: one nobody expects is "?" and has no card until he has met it; the game’s bosses are told as bosses', () => {
        const at = { live: [{ kind: 34, at: [1, 2, 3] as const }] };
        expect(live(at)).toEqual([{ label: '?', x: 1, y: 2, z: 3, health: { left: 100, full: 100 }, boss: true }]);
        expect(live({ ...at, foes: { 34: [0, 2] } })).toMatchObject([{ label: 'Burrowing Snagret', notes: 'burrowing_snagret', boss: true }]);
        expect(live({ live: [{ kind: 101 }, { kind: 54 }, { kind: 2 }] })?.map(e => e.boss)).toEqual([true, undefined, undefined]);
    });

    it('PIKTWO-52: a big one that hides where it comes and goes is there without health; where a pin marks it, the pin does', () => {
        const hiding = [{ kind: 34, at: [1, 2, 3] as const, noGauge: true }, { kind: 56, at: [4, 5, 6] as const, unseen: true }];
        const waits = (x: number, y: number, z: number) => ({ label: '?', x, y, z, boss: true });
        expect(live({ course: 0, live: hiding })).toEqual([waits(4, 5, 6), waits(1, 2, 3)]);
        expect(live({ course: 1, live: hiding })).toEqual([waits(4, 5, 6)]);
        expect(labels({ course: 1, live: [{ kind: 34 }], foes: { 34: [1, 0] } })).toEqual(['Burrowing Snagret']);
    });

    it('PIKTWO-50: none down a cave, nor before the game has made them', () => {
        expect(live({ live: [{ kind: 2 }], course: 0, cave: ['t_01', 0] })).toBeUndefined();
        expect(live({ gauges: false })).toEqual([]);
    });

    it('PIKTWO-51: each creature the Map can draw has a card that says how to beat it', () => {
        const made = buildCreatureNotes();
        if (made.kind !== 'notes') throw new Error('no notes');
        const { actors } = ActorNotesFileSchema.parse(JSON.parse(made.json));
        const kinds = [...FOE_NAMES.keys(), ...SURPRISES.map(s => s.kind)];
        /* every kind Ref tells of but the flowers */
        expect([...FOE_NAMES.keys()].sort()).toEqual(FOES.filter(f => f.id !== 'candypop').flatMap(f => f.kinds).sort());
        const enemies = live({ live: kinds.map(kind => ({ kind })), foes: Object.fromEntries(kinds.map(k => [k, [1, 0] as const])) }) ?? [];
        expect(enemies).toHaveLength(kinds.length);
        expect(enemies.filter(e => !actors[e.notes ?? '']?.tip).map(e => e.label)).toEqual([]);
        /* a boss's pin finds its card by its name */
        for (const name of ['burrowing_snagret', 'toady_bloyster']) expect(Object.keys(actors)).toContain(name);
    });
});

/*
 * The creatures as a real run had them in memory (PIKMIN2_RUN, a folder of MEM1 dumps, `ram-*.bin`),
 * held against what the player's disc places (PIKMIN2_DISC). Made-up memory is written through the
 * reader's own offsets, so it can't show one of them wrong; this can.
 */
const RUN = findLocalEnv('PIKMIN2_RUN');
const DISC = findLocalEnv('PIKMIN2_DISC');
const TIMEOUT_MS = 120_000;
/* how far one may have gone from where the disc puts it, in the game's units */
const NEAR = 600;

function discFile(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => {
        const out = new Uint8Array(length);
        return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
    } };
}

/** What the area's lists place, those for some days too. */
const everyDay = (disc: GcDisc, area: Area): Placed[] =>
    [...disc.files.keys()].filter(f => f.startsWith(`user/Abe/map/${area.folder}/`) && f.endsWith('.txt') && !f.endsWith('route.txt')).flatMap(f => readPlaces(Buffer.from(disc.read(f)).toString('latin1')));

const above = (folder: string): { file: string; area: Area; foes: NonNullable<Pikmin2Raw['place']>['foes'] }[] =>
    fs.readdirSync(folder).filter(f => /^ram-.*\.bin$/.test(f)).sort().flatMap(file => {
        const raw = readPikmin2Raw(fakePikmin2Memory(new Uint8Array(fs.readFileSync(path.join(folder, file)))));
        guardNotNull(raw, () => `${file} does not read`);
        return raw.place && !raw.place.cave ? [{ file, area: raw.place.area, foes: raw.place.foes }] : [];
    });

describe.skipIf(!RUN)('the creatures of a real run', () => {
    it('PIKTWO-50: each has as much life as its kind can have, or less, and none has none', { timeout: TIMEOUT_MS }, () => {
        const seen = above(RUN ?? '');
        expect(seen.length).toBeGreaterThan(0);
        for (const { file, foes } of seen) {
            expect(foes.length, file).toBeGreaterThan(5);
            expect(foes.filter(({ health }) => health && !(health.left > 0 && health.left <= health.full)).map(f => f.kind), file).toEqual([]);
        }
    });

    it.skipIf(!DISC)('PIKTWO-50: each is of a kind the disc puts there, not far from where', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(discFile(DISC ?? ''));
        const lost = above(RUN ?? '').flatMap(({ file, area, foes }) => {
            const placed = everyDay(disc, area);
            return foes.filter(({ kind, at }) => !placed.some(({ thing, at: from }) => thing.kind === 'creature' && thing.foe === kind && Math.hypot(from[0] - at[0], from[2] - at[2]) < NEAR)).map(f => `${file}: ${f.kind} at ${f.at.map(Math.round).join()}`);
        });
        expect(lost).toEqual([]);
    });
});
