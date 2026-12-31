import fs from 'node:fs';
import path from 'node:path';
import { Bytes, guard, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { openGcDisc } from '../gamecube/disc.js';
import { KEPT_BYTES } from './addresses.js';
import { workFlag } from './flags.js';
import { PARTS } from './parts.js';
import { areaOfStage, AREAS } from './stages.js';
import { readKept, type KeptArea } from './store.js';
import { pinsOf } from './tools/assets.js';

/*
 * The store of areas left, as shared saves hold it (PIKMIN_SAVES, a folder of .gci files): the game
 * writes it to the memory card byte for byte as it is in memory. Each area read must end at the
 * sizes written beside it, and every wall, bridge and box in it be one the disc places (PIKMIN_DISC).
 */
const SAVES = findLocalEnv('PIKMIN_SAVES');
const DISC = findLocalEnv('PIKMIN_DISC');
const TIMEOUT_MS = 120_000;

const FIRST_SLOT = 0x6040;
const SLOT_BYTES = 0x8000;
const SLOTS = 4;
const IN_USE = 2;
const STORE_MARK = 'hcac';
const NUMBERS = 9;

interface Kept {
    readonly file: string;
    readonly stage: number;
    readonly area: KeptArea;
}

function keptIn(file: string): Kept[] {
    const data = fs.readFileSync(file);
    return Array.from({ length: SLOTS }, (_, i) => data.subarray(FIRST_SLOT + i * SLOT_BYTES, FIRST_SLOT + (i + 1) * SLOT_BYTES))
        .filter(slot => slot[0] === IN_USE)
        .flatMap(slot => {
            const heap = slot.indexOf(STORE_MARK) + STORE_MARK.length + 8;
            const table = new Bytes(new Uint8Array(slot.subarray(heap + KEPT_BYTES)));
            return AREAS.flatMap((_, i) => {
                const at = i * (1 + NUMBERS * 4);
                /* none kept of this one */
                if (table.readUInt8(at) !== 0) return [];
                const n = (k: number): number => table.readUInt32BE(at + 1 + k * 4);
                const bytes = new Uint8Array(slot.subarray(heap + n(1), heap + n(1) + n(2)));
                return [{ file: path.basename(file), stage: n(0), area: readKept(bytes, { bytes: [n(3), n(4), n(5)], placers: n(6), things: n(7), parts: n(8) }) }];
            });
        });
}

const savesIn = (folder: string): Kept[] => fs.readdirSync(folder).filter(f => f.endsWith('.gci')).flatMap(f => keptIn(path.join(folder, f)));

function image(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => { const out = new Uint8Array(length); return out.subarray(0, fs.readSync(fd, out, 0, length, offset)); } };
}

describe.skipIf(!SAVES)('the store, on shared saves', () => {
    it('PIKMIN-31: every area of every save is read to its very end, with parts of the ship and nothing else lying there', () => {
        const all = savesIn(SAVES ?? '');
        expect(new Set(all.map(k => k.stage)).size).toBe(AREAS.length);
        for (const { file, stage, area } of all) for (const part of area.parts) expect(PARTS.map(p => p.id), `${file} ${stage}`).toContain(part.id);
        expect(all.some(k => k.area.works.some(w => w.done)) && all.some(k => k.area.works.some(w => !w.done))).toBe(true);
    });

    it.skipIf(!DISC)('PIKMIN-31: each wall, bridge and box kept has its pin on the Map, and each pin its place in the store', { timeout: TIMEOUT_MS }, () => {
        const disc = openGcDisc(image(DISC ?? ''));
        const flagsOf = new Map(AREAS.map(a => [a.stage, new Set(pinsOf(disc, a).flatMap(p => (p.collectedBy && 'flag' in p.collectedBy && p.collectedBy.flag.startsWith('done-') ? [p.collectedBy.flag] : [])))]));
        for (const { file, stage, area } of savesIn(SAVES ?? '')) {
            const place = areaOfStage(stage);
            guard(place !== undefined, 'an area the game has');
            const kept = new Set(area.works.map(w => workFlag(stage, w.spot[0], w.spot[1])));
            expect([...kept].sort(), `${file} ${place.name}`).toEqual([...(flagsOf.get(stage) ?? [])].sort());
        }
    });
});
