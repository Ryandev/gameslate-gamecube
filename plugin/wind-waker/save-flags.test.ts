import { evaluate, type GameState } from '@mabelguide/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { TWW_SYMBOLS } from './addresses.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { TWW_TRACKED, type TwwEvidenceGroup } from './evidence.js';
import { readTwwRaw, twwState } from './source.js';
import { bossBeatenBy, chestCollectedBy, fieldItemCollectedBy, salvageCollectedBy, SAVE_BITS_AT, SAVE_BITS_BYTES, saveFlagSets, STAGE_BOSS_ENEMY, TWW_BOSS_TABLES } from './save-flags.js';

function setsOf(f: FakeTww) {
    const bytes = fakeTwwMemory(fakeTwwMem1(f)).read(BigInt(TWW_SYMBOLS.g_dComIfG_gameInfo + SAVE_BITS_AT), SAVE_BITS_BYTES);
    if (!bytes) throw new Error('no read');
    return saveFlagSets(bytes);
}

function readOrThrow(f: FakeTww, tracked: ReadonlySet<TwwEvidenceGroup>) {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), tracked);
    if (!raw) throw new Error('no read');
    return raw;
}

const stateWith = (flagSets: GameState['flagSets']): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 1 },
    locationId: 'x',
    position: null,
    objectives: {},
    flags: {},
    ...(flagSets ? { flagSets } : {}),
});

describe('the save bits as flag sets', () => {
    it("numbers a table's chest bits as the game does: chest i is mTbox's bit i", () => {
        const sets = setsOf({ savedTables: { 3: { tbox: (1 << 10) | (1 << 31) } } });
        expect(sets.tbox).toHaveLength(16 * 4);
        expect(sets.tbox.slice(12, 16)).toEqual([0, 0x04, 0, 0x80]);
        const state = stateWith({ tbox: sets.tbox });
        expect(evaluate(chestCollectedBy(3, 10), state)).toBe('met');
        expect(evaluate(chestCollectedBy(3, 31), state)).toBe('met');
        expect(evaluate(chestCollectedBy(3, 9), state)).toBe('unmet');
        expect(evaluate(chestCollectedBy(2, 10), state)).toBe('unmet');
    });

    it("reads the stage Link is in from its own copy, not the save's (mDan names the table)", () => {
        const f: FakeTww = { savedTables: { 4: { tbox: 0 } }, currentTable: { tbox: 1 << 5 }, danStageNo: 4 };
        const state = stateWith({ tbox: setsOf(f).tbox });
        expect(evaluate(chestCollectedBy(4, 5), state)).toBe('met');
        /* and every other table still from the save: table 3's chest 5 isn't the copy's */
        expect(evaluate(chestCollectedBy(3, 5), state)).toBe('unmet');
        const both = stateWith({ tbox: setsOf({ ...f, savedTables: { 4: { tbox: 1 << 6 } } }).tbox });
        expect(evaluate(chestCollectedBy(4, 6), both)).toBe('unmet');
        /* with no stage's copy taken (-1), every table is the save's */
        const none = stateWith({ tbox: setsOf({ ...f, danStageNo: -1 }).tbox });
        expect(evaluate(chestCollectedBy(4, 5), none)).toBe('unmet');
    });

    it('refuses a table number the save has none of', () => {
        expect(() => setsOf({ danStageNo: 16 })).toThrow(/save table 16 is not -1..15/);
        expect(() => setsOf({ danStageNo: -2 })).toThrow(/save table -2/);
    });

    it("reads a field item's bit from the word isItem indexes: bit 40 is the second word's bit 8", () => {
        const sets = setsOf({ savedTables: { 11: { item: [1 << 3, 1 << 8] } } });
        const state = stateWith({ fieldItems: sets.fieldItems });
        expect(evaluate(fieldItemCollectedBy(11, 3), state)).toBe('met');
        expect(evaluate(fieldItemCollectedBy(11, 40), state)).toBe('met');
        expect(evaluate(fieldItemCollectedBy(11, 8), state)).toBe('unmet');
    });

    it("reads a table's boss bit (mDungeonItem's bit 3) alone, as table t's bit t", () => {
        /* table 6's map, compass, boss key, heart and boss demo bits, but not the boss beaten */
        const sets = setsOf({ savedTables: { 6: { dungeonItem: 0x37 }, 7: { dungeonItem: 0x08 }, 2: { dungeonItem: 0x3b } } });
        expect(sets.bosses).toEqual([0x84, 0x00]);
        const state = stateWith({ bosses: sets.bosses });
        expect(evaluate(bossBeatenBy(7), state)).toBe('met');
        expect(evaluate(bossBeatenBy(2), state)).toBe('met');
        expect(evaluate(bossBeatenBy(6), state)).toBe('unmet');
        expect(evaluate(bossBeatenBy(3), state)).toBe('unmet');
        expect(setsOf({ savedTables: { 15: { dungeonItem: 0x08 } } }).bosses).toEqual([0, 0x80]);
    });

    it("reads the boss of the stage Link is in from the stage's own copy", () => {
        /* beaten in the copy, not yet in the save: the copy is put back only when the stage ends */
        const f: FakeTww = { savedTables: { 3: { dungeonItem: 0x37 }, 4: { dungeonItem: 0x08 } }, currentTable: { dungeonItem: 0x3f }, danStageNo: 3 };
        const state = stateWith({ bosses: setsOf(f).bosses });
        expect(evaluate(bossBeatenBy(3), state)).toBe('met');
        expect(evaluate(bossBeatenBy(4), state)).toBe('met');
        /* and the save's bit doesn't stand in for a copy that lacks it */
        const copyClear = stateWith({ bosses: setsOf({ ...f, savedTables: { 3: { dungeonItem: 0x08 } }, currentTable: { dungeonItem: 0 } }).bosses });
        expect(evaluate(bossBeatenBy(3), copyClear)).toBe('unmet');
    });

    it('TWW-04: reads the boss bit past dungeon bits the game never sets, in the save or in the copy', () => {
        const sets = setsOf({ savedTables: { 5: { dungeonItem: 0x48 } }, currentTable: { dungeonItem: 0xc8 }, danStageNo: 9 });
        /* table 5's boss bit (0x08) is set in the save; table 9's only in the copy, beside bits
         * past the six, so its bit shows the copy was read */
        expect(sets.bosses[0]).toBe(1 << 5);
        expect(sets.bosses[1]).toBe(1 << 1);
    });

    it("reads a sector's salvage bits from its own word", () => {
        const sets = setsOf({ ocean: { 23: (1 << 9) | 1 } });
        expect(sets.salvage).toHaveLength(100);
        const state = stateWith({ salvage: sets.salvage });
        expect(evaluate(salvageCollectedBy(23, 9), state)).toBe('met');
        expect(evaluate(salvageCollectedBy(23, 0), state)).toBe('met');
        expect(evaluate(salvageCollectedBy(22, 9), state)).toBe('unmet');
    });

    it('TWW-26: ships the chests and field items, verified on screen, the stage Link is in read from its own copy', () => {
        const f: FakeTww = {
            savedTables: { 3: { tbox: 1 << 9 } },
            currentTable: { tbox: 1 << 10, item: [1 << 5, 0] },
            danStageNo: 3,
            ocean: { 23: 1 << 9 },
        };
        const shipped = twwState(readOrThrow(f, TWW_TRACKED), 1, TWW_TRACKED);
        expect(evaluate(chestCollectedBy(3, 10), shipped)).toBe('met');
        expect(evaluate(chestCollectedBy(3, 9), shipped)).toBe('unmet');
        expect(evaluate(fieldItemCollectedBy(3, 5), shipped)).toBe('met');
        expect(evaluate(fieldItemCollectedBy(3, 4), shipped)).toBe('unmet');
    });

    /* checked on screen on 2026-12-16 (#5; README, Verification, "Checked on screen") */
    it("TWW-26, TWW-46: ships the sea's salvage bits, so an unmarked spot's pin reads salvaged or not", () => {
        const shipped = twwState(readOrThrow({ ocean: { 23: 1 << 9 } }, TWW_TRACKED), 1, TWW_TRACKED);
        expect(shipped.flagSets).toHaveProperty('salvage');
        expect(evaluate(salvageCollectedBy(23, 9), shipped)).toBe('met');
        expect(evaluate(salvageCollectedBy(23, 8), shipped)).toBe('unmet');
        expect(evaluate(salvageCollectedBy(22, 9), shipped)).toBe('unmet');
    });
});

/* Needs zeldaret/tww (TWW_DECOMP in .env.local): each boss's table is the stage number d_save.h
 * names for its dungeon (dSv_save_c's STAGE_* list) */
const DECOMP = findLocalEnv('TWW_DECOMP');
describe.runIf(DECOMP)('the boss tables against the decomp', () => {
    it("are dSv_save_c's stage numbers for each boss's dungeon", () => {
        if (!DECOMP) throw new Error('TWW_DECOMP is not set');
        const header = fs.readFileSync(path.join(DECOMP, 'include/d/d_save.h'), 'utf8');
        const stageNo = (name: string): number => {
            const m = new RegExp(`/\\* 0x([0-9A-Fa-f]+) \\*/ ${name},`).exec(header);
            if (!m?.[1]) throw new Error(`d_save.h names no ${name}`);
            return parseInt(m[1], 16);
        };
        expect(TWW_BOSS_TABLES).toEqual({
            gohma: stageNo('STAGE_DRC'),
            kalleDemos: stageNo('STAGE_FW'),
            gohdan: stageNo('STAGE_TOTG'),
            helmarocKing: stageNo('STAGE_FF'),
            jalhalla: stageNo('STAGE_ET'),
            molgera: stageNo('STAGE_WT'),
        });
        /* and the bit a dying boss sets is dSv_memBit_c's STAGE_BOSS_ENEMY, not STAGE_LIFE beside it */
        expect(STAGE_BOSS_ENEMY).toBe(stageNo('STAGE_BOSS_ENEMY'));
    });
});
