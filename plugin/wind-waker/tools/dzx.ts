/*! Derived from zeldaret/tww (CC0-1.0): the chunk list of d_stage.h (dStage_fileHeader, dStage_nodeHeader), its SCLS entries (stage_scls_info_class), indexed by an exit id as dStage_changeScene does, its FLOR entries (dStage_FloorInfo_dt_c), banded by height as dMap_GetFloorInfoDtP reads them, and its STAG's stage type and save table (stage_stag_info_class, dStage_stagInfo_GetSTType, dStage_stagInfo_GetSaveTbl, StageType), and its MULT entries (dStage_Mult_info), found by room as dComIfGp_getMapTrans finds them; its light palettes (stage_palet_info_class, stage_pselect_info_class, stage_envr_info_class), chosen for a room as dScnKy_env_light_c::setLight_palno_get chooses them (the room's EnvR entry, the clear-weather colour set, the time's palette from l_time_attribute, or a boss stage's l_time_attribute_boss), and an actor's colours from a palette (mActor_C0, mActor_K0), as settingTevStruct gives them to an actor's TEV */
import { Bytes } from '@mabelguide/sdk';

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
const MULT_BYTES = 0xc;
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

/** Where a room's models stand: moved by (x, z) and turned about the vertical by `angle` (s16,
 * 0x10000 a whole turn), as daBg_c::create places them; the collision is already in place. */
export interface RoomPlacement {
    readonly x: number;
    readonly z: number;
    readonly angle: number;
}

/** stage.dzs's MULT list by room, the first entry for a room winning as dComIfGp_getMapTrans
 * finds it; empty when the stage has none (its rooms' models stand where they're modelled). */
export function parseRoomPlacements(data: Uint8Array): Map<number, RoomPlacement> {
    const bytes = new Bytes(data);
    const chunk = entriesOf(bytes, 'MULT', MULT_BYTES);
    const out = new Map<number, RoomPlacement>();
    if (!chunk) return out;
    for (let i = 0; i < chunk.count; i++) {
        const at = chunk.at + i * MULT_BYTES;
        const room = bytes.readUInt8(at + 0xa);
        const x = bytes.readFloatBE(at);
        const z = bytes.readFloatBE(at + 4);
        if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error(`MULT: room ${room}'s place is not a number`);
        if (!out.has(room)) out.set(room, { x, z, angle: bytes.readInt16BE(at + 8) });
    }
    return out;
}

const PALE_BYTES = 0x2c;
const PALE_BG_AT = 0x06;
const COLO_BYTES = 0xc;
const ENVR_BYTES = 8;
/** l_time_attribute's entry for 150°-270° (midday) takes palette slot 2 */
export const MIDDAY_PALETTE_SLOT = 2;
/* a boss stage runs l_time_attribute_boss instead (dScnKy_env_light_c's setup), whose entry from
 * 180° (noon) starts at slot 3 */
const BOSS_MIDDAY_PALETTE_SLOT = 3;

/** The palette slot a stage of this type lights its rooms from at noon. */
export const middayPaletteSlot = (stageType: number): number => (stageType === STAGE_TYPE.BOSS ? BOSS_MIDDAY_PALETTE_SLOT : MIDDAY_PALETTE_SLOT);
const CLEAR_WEATHER = 0;
const BG_MODELS = 4;

export type Rgb = readonly [number, number, number];

/** The colours a background model's TEV registers C0 and K0 take (mBGn_C0, mBGn_K0). */
export interface BgLight {
    readonly c0: Rgb;
    readonly k0: Rgb;
}

/** The same pair for an actor: its TEV's C0 and K0 (mActor_C0, mActor_K0). */
export type ActorLight = BgLight;

/** Where a room's palette (Pale) starts in stage.dzs, or which link of the chain runs off the
 * file: the room's EnvR entry picks a colour set (Colo) for the weather, which picks a palette for
 * the time of day. The game indexes EnvR by the room's number unchecked
 * (dScnKy_env_light_c::settingTevStruct), and a few stages have rooms past its end (Earth Temple's,
 * a cave's): it reads on into the bytes the loaded file holds next, so this does too, stopping only
 * at an entry past the file's end, whose bytes the file doesn't hold. */
function walkPalette(bytes: Bytes, data: Uint8Array, room: number, slot: number): { at: number } | { runsOff: string } {
    const pale = entriesOf(bytes, 'Pale', PALE_BYTES);
    const colo = entriesOf(bytes, 'Colo', COLO_BYTES);
    const envr = entriesOf(bytes, 'EnvR', ENVR_BYTES);
    if (!pale || !colo || !envr) throw new Error('stage.dzs has no light palettes (Pale, Colo, EnvR)');
    const entry = (list: { at: number }, size: number, i: number): number | undefined => {
        const at = list.at + i * size;
        return i < 0 || at + size > data.length ? undefined : at;
    };
    const envrAt = entry(envr, ENVR_BYTES, room);
    if (envrAt === undefined) return { runsOff: `EnvR: room ${room}` };
    const set = bytes.readUInt8(envrAt + CLEAR_WEATHER);
    const coloAt = entry(colo, COLO_BYTES, set);
    if (coloAt === undefined) return { runsOff: `Colo: colour set ${set}` };
    const palette = bytes.readUInt8(coloAt + slot);
    const at = entry(pale, PALE_BYTES, palette);
    return at === undefined ? { runsOff: `Pale: palette ${palette}` } : { at };
}

function paletteAt(bytes: Bytes, data: Uint8Array, room: number, slot: number): number {
    const found = walkPalette(bytes, data, room, slot);
    if ('runsOff' in found) throw new Error(`${found.runsOff} runs off stage.dzs`);
    return found.at;
}

/** Whether stage.dzs holds the room's whole light chain (EnvR, Colo, Pale) at this slot: false when
 * the game would read a link of it from past the file's end, which the file can't give. */
export const roomLightInFile = (data: Uint8Array, room: number, slot: number): boolean => !('runsOff' in walkPalette(new Bytes(data), data, room, slot));

const rgbAt = (bytes: Bytes, o: number): Rgb => [bytes.readUInt8(o), bytes.readUInt8(o + 1), bytes.readUInt8(o + 2)];

/** The colours each of a room's four background models is lit with (mBGn_C0, mBGn_K0). */
export function parseRoomLight(data: Uint8Array, room: number, slot: number): BgLight[] {
    const bytes = new Bytes(data);
    const at = paletteAt(bytes, data, room, slot) + PALE_BG_AT;
    return Array.from({ length: BG_MODELS }, (_, i) => ({ c0: rgbAt(bytes, at + i * 6), k0: rgbAt(bytes, at + i * 6 + 3) }));
}

/** The colours an actor in the room is lit with (the palette's mActor_C0 and mActor_K0, its first
 * six bytes), which settingTevStruct loads into an actor's TEV C0 and K0. */
export function parseActorLight(data: Uint8Array, room: number, slot: number): ActorLight {
    const bytes = new Bytes(data);
    const at = paletteAt(bytes, data, room, slot);
    return { c0: rgbAt(bytes, at), k0: rgbAt(bytes, at + 3) };
}
