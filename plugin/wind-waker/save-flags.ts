/*! Derived from zeldaret/tww (CC0-1.0): the save's stage memories and where the stage Link is in keeps its own (d_save.h's dSv_memBit_c, dSv_ocean_c, dSv_info_c and dSv_save_c's stage numbers; d_stage.cpp's dStage_stagInfoInit, getSave and putSave; d_save.cpp's isTbox, isItem, isOceanSvBit) */
import type { Bytes, Condition } from '@mabelguide/sdk';
import { TWW_OFFSETS as O, TWW_SIZES } from './addresses.js';

/** Whether this read has the save's values: false on the title, the file select and a load (which has a real place). */
export const SAVE_READ_FLAG = 'save-read';

/*
 * The save bits that say a collectible was taken, streamed as flag sets the map's pins test:
 *
 * - `tbox`: each of the 16 save tables' opened chests (dSv_memBit_c::mTbox), 4 bytes a table;
 * - `fieldItems`: each table's field items taken (mItem, read as isItem reads it: bit i in the
 *   word i >> 5 from mItem), 8 bytes a table. mItem is one word: bits 32 to 63 land in
 *   mVisitedRoom[0], as the game's own isItem reads them, which a room's first visit sets
 *   too: no run has backed one, so the pins give such a bit no condition (tools/pins.ts);
 * - `salvage`: each sea sector's salvaged spots (dSv_ocean_c), 2 bytes a sector;
 * - `bosses`: each table's boss beaten (mDungeonItem's STAGE_BOSS_ENEMY, isStageBossEnemy), one
 *   bit a table: bit t is table t's. Only that bit streams: the map, compass and boss key bits
 *   beside it no run has backed.
 *
 * Bit i of a set's entry is byte i >> 3 of it, mask 1 << (i & 7). The stage Link is in works on a
 * copy of its table (mMemory, taken by dStage_stagInfoInit and put back when the stage ends), so
 * that table is read from the copy, by the table number the game took it from (mDan.mStageNo).
 */

export const SAVE_TABLES = 16;
/** dSv_save_c::STAGE_SEA2: the table some of the sea's chests keep their bit in */
export const STAGE_SEA2 = 1;
export const SEA_SECTORS = 50;
const TBOX_BYTES = 4;
const FIELD_ITEM_BYTES = 8;
const SECTOR_BYTES = 2;
const NO_STAGE = -1;

/** dSv_memBit_c's STAGE_BOSS_ENEMY: the bit of mDungeonItem a dying boss sets */
export const STAGE_BOSS_ENEMY = 3;
const BOSS_BYTES = SAVE_TABLES / 8;
/** dSv_memBit_c's STAGE_BOSS_DEMO: the bit set once the boss's opening scene has played */
export const STAGE_BOSS_DEMO = 5;
/** the old bosses' rematches in Ganon's Tower, whose table (8) says nothing of the four */
const REMATCH_STAGES: ReadonlySet<string> = new Set(['Xboss0', 'Xboss1', 'Xboss2', 'Xboss3']);

/**
 * The save tables (dSv_save_c's stage numbers) whose boss sets STAGE_BOSS_ENEMY as it dies, each
 * the table its boss room's stage file names (STAG's save table, read from the player's disc:
 * M_DragB, kinBOSS, SirenB, M2tower, M_DaiB, kazeB). Puppet Ganon and Ganondorf set no such bit
 * (d_a_bgn, d_a_gnd), and the old bosses' rematches set Ganon's Tower's table (8), not their own.
 */
export const TWW_BOSS_TABLES = {
    gohma: 3 /* STAGE_DRC: d_a_btd */,
    kalleDemos: 4 /* STAGE_FW: d_a_bmd */,
    gohdan: 5 /* STAGE_TOTG: d_a_bst */,
    helmarocKing: 2 /* STAGE_FF, the second visit: d_a_bdk */,
    jalhalla: 6 /* STAGE_ET: d_a_bpw */,
    molgera: 7 /* STAGE_WT: d_a_bwd */,
} as const;

export const TWW_FLAG_SETS = ['tbox', 'fieldItems', 'salvage', 'bosses'] as const;

const bit = (set: string, entryBytes: number, entry: number, i: number): Condition => ({
    bit: { set, index: entry * entryBytes + (i >> 3), mask: 1 << (i & 7) },
});

export const chestCollectedBy = (table: number, no: number): Condition => bit('tbox', TBOX_BYTES, table, no);
export const fieldItemCollectedBy = (table: number, no: number): Condition => bit('fieldItems', FIELD_ITEM_BYTES, table, no);
export const salvageCollectedBy = (sector: number, no: number): Condition => bit('salvage', SECTOR_BYTES, sector, no);
export const bossBeatenBy = (table: number): Condition => bit('bosses', BOSS_BYTES, 0, table);

/** What the read covers: from the saved tables to the current table's number, in one piece. */
export const SAVE_BITS_AT = O.savedMemory;
export const SAVE_BITS_BYTES = O.danStageNo + 1 - O.savedMemory;

/** Whether the stage's boss fight is on, as the game's own boss meter asks (d_meter.cpp's
 * dMeter_enemyMove): the boss's opening scene has played and it isn't beaten, or the stage is one
 * of the rematches. */
export function bossFightOn(stage: string, bytes: Bytes): boolean {
    if (REMATCH_STAGES.has(stage)) return true;
    const dungeon = bytes.readUInt8(O.memory + O.dungeonItem - SAVE_BITS_AT);
    return (dungeon & (1 << STAGE_BOSS_DEMO)) !== 0 && (dungeon & (1 << STAGE_BOSS_ENEMY)) === 0;
}

/* a big-endian word as the little-endian bytes the sets number bits by */
function pushWordBytes(into: number[], w: number): void {
    into.push(w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, w >>> 24);
}

/** The four sets, from the bytes at SAVE_BITS_AT (SAVE_BITS_BYTES of them). */
export function saveFlagSets(bytes: Bytes): Record<(typeof TWW_FLAG_SETS)[number], number[]> {
    const current = bytes.readInt8(O.danStageNo - SAVE_BITS_AT);
    if (current !== NO_STAGE && (current < 0 || current >= SAVE_TABLES))
        throw new Error(`wind-waker: the stage's save table ${current} is not -1..${SAVE_TABLES - 1}`);
    const tableAt = (t: number): number =>
        t === current ? O.memory - SAVE_BITS_AT : t * TWW_SIZES.dSv_memBit_c;
    const tbox: number[] = [];
    const fieldItems: number[] = [];
    const bosses = new Array<number>(BOSS_BYTES).fill(0);
    for (let t = 0; t < SAVE_TABLES; t++) {
        const at = tableAt(t);
        pushWordBytes(tbox, bytes.readUInt32BE(at + O.tbox));
        pushWordBytes(fieldItems, bytes.readUInt32BE(at + O.itemBits));
        pushWordBytes(fieldItems, bytes.readUInt32BE(at + O.itemBits + 4));
        /* only the boss bit is read: a bit past the six the game has (onDungeonItem asserts its
         * bit number is below 6), a hacked save's, is ignored */
        const dungeon = bytes.readUInt8(at + O.dungeonItem);
        if (dungeon & (1 << STAGE_BOSS_ENEMY)) bosses[t >> 3] = (bosses[t >> 3] ?? 0) | (1 << (t & 7));
    }
    const salvage: number[] = [];
    for (let s = 0; s < SEA_SECTORS; s++) {
        const v = bytes.readUInt16BE(O.ocean - SAVE_BITS_AT + s * SECTOR_BYTES);
        salvage.push(v & 0xff, v >>> 8);
    }
    return { tbox, fieldItems, salvage, bosses };
}
