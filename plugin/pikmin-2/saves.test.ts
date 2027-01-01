import fs from 'node:fs';
import path from 'node:path';
import { Bytes, guard, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { BEST, CARD_DEBT_PAID, FOE_KINDS, KEPT_BYTES, LEVEL } from './addresses.js';
import { BEST_SET, bestResults } from './best.js';
import { CAVE_TREASURES } from './cave-treasures.js';
import { LEVELS } from './challenge.js';
import { BIG_ONES, SURPRISES } from './creatures.js';
import { KIND_NAMES } from './kind-names.js';
import { workFlag } from './flags.js';
import { FOES } from './guide/creature-notes.js';
import { readKept, type KeptWork } from './kept.js';
import { areaOfCourse, AREAS } from './stages.js';
import { pinsOf } from './tools/assets.js';
import { TREASURE_LISTS, treasureId } from './treasures.js';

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

/* PlayChallengeGameData::write, right after the results: the mode's own marks, then each level's with three scores for one player and three for two */
const LEVEL_SAVED_BYTES = 2 + 6 * 4;
const LEVEL_MARKS_MOST = 0x3f;

/** What each card says of Challenge Mode, beside its best results: its own marks, then each level's. */
function levelsIn(data: Buffer): { readonly mode: number; readonly levels: readonly number[]; readonly after: number }[] {
    const found: { mode: number; levels: number[]; after: number }[] = [];
    for (const best of bestIn(data)) {
        const at = data.indexOf(Buffer.from(best)) + RANKS_BYTES;
        found.push({ mode: data.readUInt8(at), levels: LEVELS.map((_, i) => data.readUInt16BE(at + 1 + i * LEVEL_SAVED_BYTES)), after: at + 1 + LEVELS.length * LEVEL_SAVED_BYTES });
    }
    return found;
}

/* PlayData::write: three lists, each of the treasures, the kit and the creatures: what he has found, what he took that day, and what the pod holds */
const FOUND = 2;
const TREASURES_AT = 2;
const KIT_AT = TREASURES_AT + TREASURE_LISTS.treasure + 2;
const LISTS_BYTES = 258;
const AFTER_LISTS = 3 * LISTS_BYTES + 16;

/** Every story in a save that has found something: the ids it has, those of them in the pod, and the game's own count of each cave, in the order of AREAS. */
function treasuresIn(data: Buffer): { readonly found: readonly string[]; readonly pod: readonly string[]; readonly caves: readonly number[] }[] {
    const isLists = (at: number): boolean => at + LISTS_BYTES <= data.length && data.readUInt16BE(at) === TREASURE_LISTS.treasure && data.readUInt16BE(at + KIT_AT - 2) === TREASURE_LISTS.kit;
    const marked = (at: number, mark: number): string[] => [[TREASURES_AT, 'treasure'] as const, [KIT_AT, 'kit'] as const].flatMap(([from, list]) => Array.from({ length: TREASURE_LISTS[list] }, (_, i) => i).filter(i => (data.readUInt8(at + from + i) & mark) !== 0).map(i => treasureId(list, i)));
    const stories: { found: string[]; pod: string[]; caves: number[] }[] = [];
    for (let at = 0; at + AFTER_LISTS < data.length; at++) {
        if (![0, 1, 2].every(k => isLists(at + k * LISTS_BYTES))) continue;
        const courses = data.readUInt32BE(at + AFTER_LISTS);
        let own = at + AFTER_LISTS + 4 + 2 * courses;
        /* an area's count of caves, then two bytes a cave: how many are found, and whether he has been */
        const caves = AREAS.flatMap(area => {
            const from = own + 1;
            own = from + 2 * data.readUInt8(own);
            return area.caves.map((_, i) => data.readUInt8(from + 2 * i));
        });
        const found = marked(at, FOUND);
        if (found.length > 0) stories.push({ found, pod: marked(at + 2 * LISTS_BYTES, 0xff), caves });
    }
    return stories;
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

    it('PIKTWO-74: each cave’s own count in every story is the treasures the list has there, but for what the pod still holds', () => {
        const stories = savesOf(SAVES ?? '').flatMap(treasuresIn);
        for (const { found, pod, caves } of stories) {
            const out = found.filter(id => !pod.includes(id));
            expect(AREAS.flatMap(a => a.caves).map(c => CAVE_TREASURES.filter(t => t.cave === c.id && out.includes(t.id)).length)).toEqual(caves);
        }
        /* one saved on the Dream Den's third sublevel, its pod not empty: what it holds is from the two above */
        const below = stories.filter(s => s.pod.length > 0).map(s => s.pod.map(id => CAVE_TREASURES.find(t => t.id === id)).map(t => [t?.cave, t?.sublevels]));
        expect(below).toEqual([[['dream-den', [2]], ['dream-den', [2]], ['dream-den', [1]]]]);
        expect(new Set(stories.map(s => s.found.length)).size).toBeGreaterThan(3);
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

    it('PIKTWO-72: on the shared cards every level of Challenge Mode is open, closed or cleared as the game allows: five open from the first, one more for each cleared, and a pink flower only on one that is cleared', () => {
        const all = savesOf(SAVES ?? '').flatMap(levelsIn);
        expect(all.length).toBeGreaterThan(0);
        for (const { mode, levels } of all) {
            expect(mode & LEVEL.playable).toBe(LEVEL.playable);
            expect(levels.filter(n => n > LEVEL_MARKS_MOST)).toEqual([]);
            const count = (mark: number): number => levels.filter(n => (n & mark) !== 0).length;
            expect(count(LEVEL.open)).toBe(Math.min(LEVELS.length, 5 + count(LEVEL.cleared)));
            expect(levels.filter(n => (n & LEVEL.pink) !== 0 && (n & LEVEL.cleared) === 0)).toEqual([]);
        }
        expect(all.some(({ levels }) => levels.some(n => (n & LEVEL.cleared) !== 0))).toBe(true);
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
