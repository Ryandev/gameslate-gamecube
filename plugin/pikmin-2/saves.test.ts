import fs from 'node:fs';
import path from 'node:path';
import { Bytes, guard, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { BEST, CARD_DEBT_PAID, FOE_KINDS, KEPT_BYTES } from './addresses.js';
import { BEST_SET, bestResults } from './best.js';
import { BIG_ONES, SURPRISES } from './creatures.js';
import { KIND_NAMES } from './kind-names.js';
import { workFlag } from './flags.js';
import { FOES } from './guide/creature-notes.js';
import { readKept, type KeptWork } from './kept.js';
import { areaOfCourse, AREAS } from './stages.js';
import { pinsOf } from './tools/assets.js';

/*
 * What the game keeps of the areas he has left, as shared saves hold it (PIKMIN2_SAVES, a folder of
 * .gci files): the game writes it to the memory card byte for byte as it is in memory. Each area
 * must end at the sizes written beside it, and every work in it be one the disc places (PIKMIN2_DISC).
 */
const SAVES = findLocalEnv('PIKMIN2_SAVES');
const DISC = findLocalEnv('PIKMIN2_DISC');
const TIMEOUT_MS = 120_000;

/* GeneratorCache::write: a byte and nine numbers for each course, one more than the story has, then the three sizes and the bytes themselves */
const COURSES = 5;
const COURSE_BYTES = 1 + 9 * 4;
const SIZES_BYTES = 12;

interface Kept {
    readonly file: string;
    readonly course: number;
    readonly works: readonly KeptWork[];
}

function storesIn(data: Buffer): number[] {
    const stores: number[] = [];
    for (let at = COURSES * COURSE_BYTES; at + SIZES_BYTES + KEPT_BYTES <= data.length; at++) {
        if (data.readUInt32BE(at) === KEPT_BYTES && data.readUInt32BE(at + 4) + data.readUInt32BE(at + 8) === KEPT_BYTES) stores.push(at);
    }
    return stores;
}

function keptIn(file: string): Kept[] {
    const data = fs.readFileSync(file);
    return storesIn(data).flatMap(at => {
        const table = new Bytes(new Uint8Array(data.subarray(at - COURSES * COURSE_BYTES, at)));
        const heap = at + SIZES_BYTES;
        return Array.from({ length: COURSES }, (_, i) => i * COURSE_BYTES).flatMap((from, i) => {
            const n = (k: number): number => table.readUInt32BE(from + 1 + k * 4);
            expect(n(0), 'the courses stand in the game’s own order').toBe(i);
            if (table.readUInt8(from) !== 0) return [];
            const bytes = new Uint8Array(data.subarray(heap + n(1), heap + n(1) + n(2)));
            return [{ file: path.basename(file), course: n(0), works: readKept(bytes, { placers: n(3), bytes: [n(4), n(6)], things: n(5) }) }];
        });
    });
}

/* TekiStat::Mgr::write: how many kinds, then for each how many he has beaten, how many Pikmin it cost, and a byte of marks */
const LOG_ROW_BYTES = 9;
const LOG_MARKS = 3;
const LOG_MOST = 100_000;

/** Every log of creatures in a save, each as how many of a kind he has beaten. */
function logsIn(data: Buffer): number[][] {
    const logs: number[][] = [];
    for (let at = 0; at + 4 + FOE_KINDS * LOG_ROW_BYTES <= data.length; at++) {
        if (data.readUInt32BE(at) !== FOE_KINDS) continue;
        const rows = Array.from({ length: FOE_KINDS }, (_, i) => at + 4 + i * LOG_ROW_BYTES).map(row => [data.readUInt32BE(row), data.readUInt32BE(row + 4), data.readUInt8(row + 8)] as const);
        if (rows.every(([beaten, cost, marks]) => beaten < LOG_MOST && cost < LOG_MOST && marks <= LOG_MARKS)) logs.push(rows.map(([beaten]) => beaten));
    }
    return logs;
}

/* PlayCommonData::write: which way of writing it is, a byte of marks, and the ranks as best.ts has them */
const COMMON_VERSION = 2;
const MARKS_MOST = 7;
const RANKS_BYTES = BEST.kinds * 2 * BEST.ranks * 4;
const NO_RESULT = -1;

/** Every copy of the card's best results in a save, but for a card on which no debt was paid. */
function bestIn(data: Buffer): number[][] {
    const found: number[][] = [];
    for (let at = 0; at + 5 + RANKS_BYTES <= data.length; at++) {
        if (data.readUInt32BE(at) !== COMMON_VERSION || data.readUInt8(at + 4) > MARKS_MOST || (data.readUInt8(at + 4) & CARD_DEBT_PAID) === 0) continue;
        const ranks = Array.from({ length: RANKS_BYTES / 4 }, (_, i) => data.readInt32BE(at + 5 + i * 4));
        /* each list its fewest first, and what is empty at its end */
        const inOrder = ranks.every((n, i) => n >= NO_RESULT && (i % BEST.ranks === 0 || n === NO_RESULT || (ranks[i - 1] ?? 0) <= n && ranks[i - 1] !== NO_RESULT));
        if (inOrder && ranks.some(n => n > 0)) found.push([...data.subarray(at + 5, at + 5 + RANKS_BYTES)]);
    }
    return found;
}

const savesOf = (folder: string): Buffer[] => fs.readdirSync(folder).filter(f => f.endsWith('.gci')).map(f => fs.readFileSync(path.join(folder, f)));

const savesIn = (folder: string): Kept[] => fs.readdirSync(folder).filter(f => f.endsWith('.gci')).flatMap(f => keptIn(path.join(folder, f)));

function image(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => { const out = new Uint8Array(length); return out.subarray(0, fs.readSync(fd, out, 0, length, offset)); } };
}

describe.skipIf(!SAVES)('the areas he has left, on shared saves', () => {
    it('PIKTWO-28: every area of every save is read to its very end, some works done and some not', () => {
        const all = savesIn(SAVES ?? '');
        expect(new Set(all.map(k => areaOfCourse(k.course)?.id))).toEqual(new Set(AREAS.map(a => a.id)));
        for (const done of [true, false]) expect(all.some(k => k.works.some(w => w.done === done))).toBe(true);
    });

    it('PIKTWO-43: the log of creatures has as many kinds as are read, and those beaten in the saves are told of', () => {
        const told = new Set<number>([...FOES.flatMap(f => f.kinds), ...SURPRISES.map(s => s.kind)]);
        const logs = fs.readdirSync(SAVES ?? '').filter(f => f.endsWith('.gci')).flatMap(f => logsIn(fs.readFileSync(path.join(SAVES ?? '', f))));
        expect(logs.length).toBeGreaterThan(0);
        const beaten = new Set(logs.flatMap(log => log.flatMap((n, kind) => (n > 0 ? [kind] : []))));
        expect([...SURPRISES, ...BIG_ONES].filter(s => !beaten.has(s.kind)).map(s => s.id)).toEqual([]);
        expect([...beaten].filter(k => !told.has(k)).map(k => KIND_NAMES[k]).sort()).toEqual(['Pelplant', 'ShijimiChou', 'Tyre']);
    });

    it('PIKTWO-69: the best results on the shared cards: with one run told of, the Pikmin born of each colour are its sum, and those lost to each thing no more than all it lost', () => {
        const all = savesOf(SAVES ?? '').flatMap(bestIn);
        expect(all.length).toBeGreaterThan(0);
        let runs = 0;
        for (const bytes of all) {
            const rows = new Map(bestResults({ phase: 'menu', provenance: { source: 'ram', asOf: 1 }, locationId: 'menus', position: null, objectives: {}, flags: { 'met-purple': true, 'met-white': true }, flagSets: { [BEST_SET]: bytes } }).flatMap(l => l.entries.map(e => [e.title, e.when.replaceAll('\u00a0', ' ')])));
            expect(rows.size).toBe(BEST.kinds);
            for (const list of ['To pay the debt', 'To find every treasure']) {
                const of = (title: string): number[] => (rows.get(title)?.split(' · ').find(s => s.startsWith(list)) ?? '').split(': ').slice(1).join().split(', ').filter(Boolean).map(Number);
                if (of('Days spent').length !== 1) continue;
                runs++;
                const sum = (...titles: string[]): number => titles.flatMap(of).reduce((a, b) => a + b, 0);
                expect(sum('Lost in battle', 'Lost to fire', 'Lost to water', 'Lost to electricity', 'Lost to explosions', 'Lost to poison', 'Left behind')).toBeLessThanOrEqual(sum('Pikmin lost'));
                expect(sum(...['Red', 'Yellow', 'Blue', 'White', 'Purple'].map(c => `${c} Pikmin born`))).toBe(sum('Pikmin born'));
            }
        }
        expect(runs).toBeGreaterThan(0);
    });

    it.skipIf(!DISC)('PIKTWO-30: each work kept has its pin on the Map, and each pin with a tick its work; but for a clog on a cave’s mouth, which the cave’s own pin tells of', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(image(DISC ?? ''));
        const ticked = new Map(AREAS.map(a => [a.id, new Set(pinsOf(disc, a).flatMap(p => (p.collectedBy && 'flag' in p.collectedBy && p.collectedBy.flag.startsWith('done-') ? [p.collectedBy.flag] : [])))]));
        const told = new Map(AREAS.map(a => [a.id, pinsOf(disc, a).filter(p => p.context?.includes('clog under water lies on its mouth')).map(p => p.world)]));
        for (const { file, course, works } of savesIn(SAVES ?? '')) {
            const area = areaOfCourse(course);
            guard(area !== undefined, 'an area of the story');
            const isTold = ([x, z]: readonly [number, number]): boolean => (told.get(area.id) ?? []).some(at => at && Math.hypot(at[0] - x, at[2] - z) < 20);
            expect([...new Set(works.filter(w => !isTold(w.spot)).map(w => workFlag(area.id, w.spot)))].sort(), `${file} ${area.name}`).toEqual([...(ticked.get(area.id) ?? [])].sort());
        }
    });
});
