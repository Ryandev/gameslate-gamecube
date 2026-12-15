/*! Derived from zeldaret/tww (CC0-1.0): the save's stage memories and where the stage Link is in keeps its own (d_save.h's dSv_memBit_c, dSv_ocean_c and dSv_info_c; d_stage.cpp's dStage_stagInfoInit, getSave and putSave; d_save.cpp's isTbox, isItem, isOceanSvBit) */
import type { Bytes, Condition } from '@gameslate/sdk';
import { TWW_OFFSETS as O, TWW_SIZES } from './addresses.js';

/*
 * The save bits that say a collectible was taken, streamed as flag sets the map's pins test:
 *
 * - `tbox`: each of the 16 save tables' opened chests (dSv_memBit_c::mTbox), 4 bytes a table;
 * - `fieldItems`: each table's field items taken (mItem, read as isItem reads it: bit i in the
 *   word i >> 5 from mItem), 8 bytes a table. mItem is one word: bits 32 to 63 land in
 *   mVisitedRoom[0], as the game's own isItem reads them, which a room's first visit sets
 *   too: no run has backed one, so the pins give such a bit no condition (tools/pins.ts);
 * - `salvage`: each sea sector's salvaged spots (dSv_ocean_c), 2 bytes a sector.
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

export const TWW_FLAG_SETS = ['tbox', 'fieldItems', 'salvage'] as const;

const bit = (set: string, entryBytes: number, entry: number, i: number): Condition => ({
    bit: { set, index: entry * entryBytes + (i >> 3), mask: 1 << (i & 7) },
});

export const chestCollectedBy = (table: number, no: number): Condition => bit('tbox', TBOX_BYTES, table, no);
export const fieldItemCollectedBy = (table: number, no: number): Condition => bit('fieldItems', FIELD_ITEM_BYTES, table, no);
export const salvageCollectedBy = (sector: number, no: number): Condition => bit('salvage', SECTOR_BYTES, sector, no);

/** What the read covers: from the saved tables to the current table's number, in one piece. */
export const SAVE_BITS_AT = O.savedMemory;
export const SAVE_BITS_BYTES = O.danStageNo + 1 - O.savedMemory;

/* a big-endian word as the little-endian bytes the sets number bits by */
function pushWordBytes(into: number[], w: number): void {
    into.push(w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, w >>> 24);
}

/** The three sets, from the bytes at SAVE_BITS_AT (SAVE_BITS_BYTES of them). */
export function saveFlagSets(bytes: Bytes): Record<(typeof TWW_FLAG_SETS)[number], number[]> {
    const current = bytes.readInt8(O.danStageNo - SAVE_BITS_AT);
    if (current !== NO_STAGE && (current < 0 || current >= SAVE_TABLES))
        throw new Error(`wind-waker: the stage's save table ${current} is not -1..${SAVE_TABLES - 1}`);
    const tableAt = (t: number): number =>
        t === current ? O.memory - SAVE_BITS_AT : t * TWW_SIZES.dSv_memBit_c;
    const tbox: number[] = [];
    const fieldItems: number[] = [];
    for (let t = 0; t < SAVE_TABLES; t++) {
        const at = tableAt(t);
        pushWordBytes(tbox, bytes.readUInt32BE(at + O.tbox));
        pushWordBytes(fieldItems, bytes.readUInt32BE(at + O.itemBits));
        pushWordBytes(fieldItems, bytes.readUInt32BE(at + O.itemBits + 4));
    }
    const salvage: number[] = [];
    for (let s = 0; s < SEA_SECTORS; s++) {
        const v = bytes.readUInt16BE(O.ocean - SAVE_BITS_AT + s * SECTOR_BYTES);
        salvage.push(v & 0xff, v >>> 8);
    }
    return { tbox, fieldItems, salvage };
}
