import fs from 'node:fs';
import path from 'node:path';
import { Bytes, guard, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { KEPT_BYTES } from './addresses.js';
import { workFlag } from './flags.js';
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

    it.skipIf(!DISC)('PIKTWO-30: each work kept has its pin on the Map, and each pin with a tick its work', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(image(DISC ?? ''));
        const ticked = new Map(AREAS.map(a => [a.id, new Set(pinsOf(disc, a).flatMap(p => (p.collectedBy && 'flag' in p.collectedBy && p.collectedBy.flag.startsWith('done-') ? [p.collectedBy.flag] : [])))]));
        for (const { file, course, works } of savesIn(SAVES ?? '')) {
            const area = areaOfCourse(course);
            guard(area !== undefined, 'an area of the story');
            expect([...new Set(works.map(w => workFlag(area.id, w.spot)))].sort(), `${file} ${area.name}`).toEqual([...(ticked.get(area.id) ?? [])].sort());
        }
    });
});
