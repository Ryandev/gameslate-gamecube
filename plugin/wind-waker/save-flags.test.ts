import { evaluate, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_SYMBOLS } from './addresses.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { TWW_ALL_GROUPS, TWW_TRACKED, type TwwEvidenceGroup } from './evidence.js';
import { readTwwRaw, twwState } from './source.js';
import { chestCollectedBy, fieldItemCollectedBy, salvageCollectedBy, SAVE_BITS_AT, SAVE_BITS_BYTES, saveFlagSets } from './save-flags.js';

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

    it("reads a sector's salvage bits from its own word", () => {
        const sets = setsOf({ ocean: { 23: (1 << 9) | 1 } });
        expect(sets.salvage).toHaveLength(100);
        const state = stateWith({ salvage: sets.salvage });
        expect(evaluate(salvageCollectedBy(23, 9), state)).toBe('met');
        expect(evaluate(salvageCollectedBy(23, 0), state)).toBe('met');
        expect(evaluate(salvageCollectedBy(22, 9), state)).toBe('unmet');
    });

    it('TWW-26: ships the chests, verified on screen, the stage Link is in read from its own copy; field items and salvage stay unknown', () => {
        const f: FakeTww = {
            savedTables: { 3: { tbox: 1 << 9 } },
            currentTable: { tbox: 1 << 10, item: [1 << 5, 0] },
            danStageNo: 3,
            ocean: { 23: 1 << 9 },
        };
        const shipped = twwState(readOrThrow(f, TWW_TRACKED), 1, TWW_TRACKED);
        expect(evaluate(chestCollectedBy(3, 10), shipped)).toBe('met');
        expect(evaluate(chestCollectedBy(3, 9), shipped)).toBe('unmet');
        expect(shipped.flagSets).not.toHaveProperty('fieldItems');
        expect(evaluate(fieldItemCollectedBy(3, 5), shipped)).toBe('unknown');
        expect(shipped.flagSets).not.toHaveProperty('salvage');
        expect(evaluate(salvageCollectedBy(23, 9), shipped)).toBe('unknown');
        const streamed = twwState(readOrThrow(f, TWW_ALL_GROUPS), 1, TWW_ALL_GROUPS);
        expect(evaluate(fieldItemCollectedBy(3, 5), streamed)).toBe('met');
        expect(evaluate(salvageCollectedBy(23, 9), streamed)).toBe('met');
    });
});
