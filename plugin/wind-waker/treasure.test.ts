import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { findTreasureName, getTreasureName } from './treasure.js';

describe('the treasure names', () => {
    it.each([
        [0x60, undefined],
        [0x61, 'Triforce Shard 1'],
        [0x68, 'Triforce Shard 8'],
        [0x69, undefined],
        [0x78, undefined],
        [0x79, 'Triforce Chart'],
        [0x80, 'Triforce Chart'],
        [0x81, undefined],
        [0xa2, undefined],
        [0xa3, 'Tingle Statue'],
        [0xa7, 'Tingle Statue'],
        [0xa8, undefined],
        [0xc1, undefined],
        [0xc2, 'Treasure Chart'],
        [0xfe, 'Treasure Chart'],
        [0xff, undefined],
    ])('names item 0x%s at the edges of its range', (itemNo, name) => expect(findTreasureName(itemNo)).toBe(name));

    it('throws for an item it has no name for, when a name is needed', () => {
        expect(getTreasureName(0x07)).toBe('Piece of Heart');
        expect(() => getTreasureName(0x99)).toThrow(/no name for item 0x99/);
    });
});

/* each name against the decomp's item enum (d_item_data.h's dItemNo_*_e), with TWW_DECOMP set */
const decomp = findLocalEnv('TWW_DECOMP');
describe.runIf(decomp)('against the decomp', () => {
    const PATTERNS: ReadonlyArray<[RegExp, RegExp]> = [
        [/^(\w+) Rupee$/, /_RUPEE_e$/],
        [/^Piece of Heart$/, /^dItemNo_HEART_PIECE_e$/],
        [/^Heart Container$/, /^dItemNo_HEART_CONTAINER_e$/],
        [/^Bombs$/, /^dItemNo_BOMB(_\d+|_BAG)_e$/],
        [/^Arrows$/, /^dItemNo_ARROW_\d+_e$/],
        [/^Triforce Chart$/, /^dItemNo_TRIFORCE_MAP_\d_e$/],
        [/^Tingle Statue$/, /^dItemNo_TINGLE_STATUE_\d_e$/],
        [/^Treasure Chart$/, /^dItemNo_COLLECT_MAP_\d+_e$/],
        [/upgrade$/, /^dItemNo_MAX_\w+_UP\d_e$/],
    ];
    it('gives every numbered item a name the decomp agrees with', () => {
        const items = new Map<number, string>();
        for (const m of fs.readFileSync(path.join(decomp ?? '', 'include/d/d_item_data.h'), 'utf8').matchAll(/\/\* (0x[0-9A-F]+) \*\/ (dItemNo_\w+_e)(,?\s*\/\/ Unused)?/g))
            if (!m[3]) items.set(Number(m[1]), m[2] ?? '');
        /* the decomp's shorter names for ours */
        const ALIASES: Readonly<Record<string, string>> = {
            "Hero's Bow": 'BOW',
            "Hero's Sword": 'SWORD',
            "Hero's Shield": 'SHIELD',
            'Fire and Ice Arrows': 'MAGIC_ARROW',
            'Light Arrows': 'LIGHT_ARROW',
            'Dungeon Map': 'MAP',
            'Big Key': 'BOSS_KEY',
            'Red Chu Jelly': 'RED_JELLY',
            'Green Chu Jelly': 'GREEN_JELLY',
            'Blue Chu Jelly': 'BLUE_JELLY',
            'Boko Baba Seed': 'BOKOBABA_SEED',
        };
        const enumOf = (name: string) => `dItemNo_${ALIASES[name] ?? name.toUpperCase().replace(/'/g, '').replace(/[^A-Z]+/g, '_')}_e`;
        for (let no = 0; no <= 0xff; no++) {
            const name = findTreasureName(no);
            if (name === undefined) continue;
            const item = items.get(no);
            expect(item, `0x${no.toString(16)} ${name}`).toBeDefined();
            /* a shard's number is the decomp's: Triforce Shard 3 is dItemNo_TRIFORCE3_e */
            const shard = /^Triforce Shard (\d)$/.exec(name);
            if (shard) {
                expect(item, name).toBe(`dItemNo_TRIFORCE${shard[1]}_e`);
                continue;
            }
            const pattern = PATTERNS.find(([label]) => label.test(name));
            if (pattern) expect(item, name).toMatch(pattern[1]);
            else expect(item, name).toBe(enumOf(name));
        }
    });
});
