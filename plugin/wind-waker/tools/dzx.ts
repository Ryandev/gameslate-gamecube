/*! Derived from zeldaret/tww (CC0-1.0): the chunk list of d_stage.h (dStage_fileHeader, dStage_nodeHeader), its SCLS entries (stage_scls_info_class), indexed by an exit id as dStage_changeScene does, its FLOR entries (dStage_FloorInfo_dt_c), banded by height as dMap_GetFloorInfoDtP reads them, and its STAG's stage type and save table (stage_stag_info_class, dStage_stagInfo_GetSTType, dStage_stagInfo_GetSaveTbl, StageType) */
import { Bytes } from '@gameslate/sdk';

/*
 * A stage's or room's chunk file (`dzs/stage.dzs`, `dzr/room.dzr`): a count, then 12-byte chunk
 * headers (a four-letter tag, an entry count, the entries' offset from the file's start). This
 * reads the two chunks the maps use: SCLS, the exits' destinations, 12 bytes each (the stage's
 * name in 8, the spawn point, the room, the wipe), and FLOR, a dungeon's floors, 20 bytes each
 * (the height the floor starts at, f32; its number; the rooms on it, s8 × 14, -1 for none, read
 * whole as d_map.cpp does), and from stage.dzs's STAG the stage's type. A
 * collision triangle's exit id indexes the room's SCLS list (dStage_changeScene).
 */

const CHUNK_BYTES = 12;
const SCLS_BYTES = 12;
const STAGE_NAME_BYTES = 8;
const FLOR_BYTES = 0x14;
const FLOR_ROOMS = 14;
const NO_ROOM = -1;
const STAG_BYTES = 0x20;
const STAG_TYPE_AT = 0x0c;
const STAG_TYPE_SHIFT = 16;
const STAG_TYPE_MASK = 7;
/** StageType (d_stage.h): the ones the maps tell apart. */
export const STAGE_TYPE = { BOSS: 3, MINIBOSS: 6 } as const;
/** d_map.cpp's floor numbers: B5F is 123, 1F 128, 5F 132. */
export const FLOOR_1F = 128;
const FLOOR_B5F = 123;
const FLOOR_5F = 132;

export interface ExitDestination {
    readonly stage: string;
    /** the room, s8: -1 keeps the stage's own start room */
    readonly room: number;
}

/** One FLOR entry: a dungeon floor, from its lower height up to the next entry's. */
export interface FloorEntry {
    /** where the floor starts: the first entry's has no floor under it, so holds everything below */
    readonly lowerY: number;
    /** d_map.cpp's numbering (FLOOR_1F is 1F) */
    readonly floorNo: number;
    readonly rooms: readonly number[];
}

function findChunk(bytes: Bytes, tag: string): { count: number; at: number } | undefined {
    const chunks = bytes.readUInt32BE(0);
    if (4 + chunks * CHUNK_BYTES > bytes.length) throw new Error(`a chunk file lists ${chunks} chunks past its end`);
    for (let i = 0; i < chunks; i++) {
        const h = 4 + i * CHUNK_BYTES;
        if (bytes.toString('latin1', h, h + 4) !== tag) continue;
        return { count: bytes.readInt32BE(h + 4), at: bytes.readUInt32BE(h + 8) };
    }
    return undefined;
}

function entriesOf(bytes: Bytes, tag: string, entryBytes: number): { count: number; at: number } | undefined {
    const chunk = findChunk(bytes, tag);
    if (chunk && (chunk.count < 0 || chunk.at + chunk.count * entryBytes > bytes.length)) {
        throw new Error(`${tag}: ${chunk.count} entries at ${chunk.at} run off the file`);
    }
    return chunk;
}

/** The FLOR list in order (dMap_GetFloorInfoDtP takes it sorted by height); empty when the file
 * has none (a stage of one floor). Refuses a floor number outside B5F..5F, which the game asserts,
 * and a list out of height order, which its banding can't read. */
export function parseFloors(data: Uint8Array): FloorEntry[] {
    const bytes = new Bytes(data);
    const chunk = entriesOf(bytes, 'FLOR', FLOR_BYTES);
    if (!chunk) return [];
    const floors = Array.from({ length: chunk.count }, (_, i): FloorEntry => {
        const at = chunk.at + i * FLOR_BYTES;
        const lowerY = bytes.readFloatBE(at);
        const floorNo = bytes.readUInt8(at + 4);
        if (!Number.isFinite(lowerY)) throw new Error(`FLOR: floor ${i}'s height is not a number`);
        if (floorNo < FLOOR_B5F || floorNo > FLOOR_5F) throw new Error(`FLOR: floor ${i} has no floor number (${floorNo})`);
        const rooms: number[] = [];
        for (let r = 0; r < FLOR_ROOMS; r++) {
            const room = bytes.readInt8(at + 5 + r);
            if (room < NO_ROOM) throw new Error(`FLOR: floor ${i} lists room ${room}`);
            if (room !== NO_ROOM) rooms.push(room);
        }
        return { lowerY, floorNo, rooms };
    });
    floors.forEach((f, i) => {
        const below = floors[i - 1];
        if (below && below.lowerY > f.lowerY) throw new Error(`FLOR: floor ${i} starts below the one before it`);
        if (floors.findIndex(o => o.floorNo === f.floorNo) !== i) throw new Error(`FLOR: floor ${i} repeats floor number ${f.floorNo}`);
    });
    return floors;
}

/** stage.dzs's stage type (StageType: 3 a boss's, 6 a miniboss's); refuses a file with no STAG,
 * which every stage has. */
export function parseStageType(data: Uint8Array): number {
    const bytes = new Bytes(data);
    const chunk = entriesOf(bytes, 'STAG', STAG_BYTES);
    if (!chunk || chunk.count < 1) throw new Error('stage.dzs has no STAG');
    return (bytes.readUInt32BE(chunk.at + STAG_TYPE_AT) >>> STAG_TYPE_SHIFT) & STAG_TYPE_MASK;
}

const STAG_PROP_AT = 0x09;
/** dStage_stagInfo_GetSaveTbl: the save table (dSv_save_c's 16) the stage keeps its bits in */
const SAVE_TABLES = 16;

/** stage.dzs's save table (STAG's mProp >> 1); refuses a file with no STAG, or a table the save
 * hasn't. */
export function parseStageSaveTable(data: Uint8Array): number {
    const bytes = new Bytes(data);
    const chunk = entriesOf(bytes, 'STAG', STAG_BYTES);
    if (!chunk || chunk.count < 1) throw new Error('stage.dzs has no STAG');
    const table = (bytes.readUInt8(chunk.at + STAG_PROP_AT) >> 1) & 0x7f;
    if (table >= SAVE_TABLES) throw new Error(`STAG: save table ${table} is not 0..${SAVE_TABLES - 1}`);
    return table;
}

/** The SCLS list in order; empty when the file has none (a room no exit leaves). */
export function parseExits(data: Uint8Array): ExitDestination[] {
    const bytes = new Bytes(data);
    const chunk = entriesOf(bytes, 'SCLS', SCLS_BYTES);
    if (!chunk) return [];
    return Array.from({ length: chunk.count }, (_, i) => {
        const at = chunk.at + i * SCLS_BYTES;
        const end = bytes.indexOf(0, at);
        const nameEnd = end < 0 || end > at + STAGE_NAME_BYTES ? at + STAGE_NAME_BYTES : end;
        return { stage: bytes.toString('latin1', at, nameEnd), room: bytes.readInt8(at + 9) };
    });
}
