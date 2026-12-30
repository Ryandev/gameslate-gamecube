/*! Derived from zeldaret/tww (CC0-1.0): the actor chunks of d_stage.cpp (ACTR, TRES and SCOB and their layers' ACT0..ACTb, TRE0..TREb, SCO0..SCOb), their entries (stage_actor_data_class, stage_tgsc_data_class, fopAcM_prmBase_class), and a stage TRES entry's room (daTbox_c: home.angle.x & 0x3F) */
import { Bytes } from '@mabelguide/sdk';

/*
 * The actors a room or stage file places: each entry's object name (d_stage.cpp's l_objectName
 * turns it into the actor), its parameters, position and angles, from the chunks the game spawns
 * from. Chunks come in a base set and twelve layers (0..b): which layer a room loads depends on
 * the story, so every layer's actors are read and the layer kept.
 */

const CHUNK_BYTES = 12;
const NAME_BYTES = 8;
/* stage_actor_data_class: the name, then fopAcM_prmBase_class (params, position, angles, set id) */
const ACTOR_BYTES = 0x20;
/* stage_tgsc_data_class: the same, then a scale (three u8 and a pad) */
const SCALED_BYTES = 0x24;
const LAYERS = '0123456789ab';
/** daTbox_c's room, for a chest the stage file places (TRES in stage.dzs) */
const STAGE_TRES_ROOM_MASK = 0x3f;

export type ActorChunk = 'ACTR' | 'TRES' | 'SCOB';

export interface ActorEntry {
    readonly name: string;
    readonly chunk: ActorChunk;
    /** the layer's digit (0..b), or undefined for the base chunk every layer loads */
    readonly layer?: string;
    readonly params: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly angleX: number;
    readonly angleY: number;
    readonly angleZ: number;
}

const ENTRY_BYTES: Record<ActorChunk, number> = { ACTR: ACTOR_BYTES, TRES: ACTOR_BYTES, SCOB: SCALED_BYTES };
/* a layer's chunk tag: ACT0, TRE0, SCO0 */
const LAYER_PREFIX: Record<ActorChunk, string> = { ACTR: 'ACT', TRES: 'TRE', SCOB: 'SCO' };

function chunkTable(bytes: Bytes): Map<string, { count: number; at: number }> {
    const chunks = bytes.readUInt32BE(0);
    if (4 + chunks * CHUNK_BYTES > bytes.length) throw new Error(`a chunk file lists ${chunks} chunks past its end`);
    const table = new Map<string, { count: number; at: number }>();
    for (let i = 0; i < chunks; i++) {
        const h = 4 + i * CHUNK_BYTES;
        const tag = bytes.toString('latin1', h, h + 4);
        if (table.has(tag)) throw new Error(`a chunk file has two ${tag} chunks`);
        table.set(tag, { count: bytes.readInt32BE(h + 4), at: bytes.readUInt32BE(h + 8) });
    }
    return table;
}

function readName(bytes: Bytes, at: number): string {
    const end = bytes.indexOf(0, at);
    return bytes.toString('latin1', at, end < 0 || end > at + NAME_BYTES ? at + NAME_BYTES : end);
}

/** Every actor the file places, base chunks first, then each layer's, in the file's order. */
export function parseActors(data: Uint8Array): ActorEntry[] {
    const bytes = new Bytes(data);
    const table = chunkTable(bytes);
    const out: ActorEntry[] = [];
    for (const chunk of ['ACTR', 'TRES', 'SCOB'] as const) {
        const tags: Array<[string, string | undefined]> = [[chunk, undefined], ...[...LAYERS].map((l): [string, string] => [`${LAYER_PREFIX[chunk]}${l}`, l])];
        for (const [tag, layer] of tags) {
            const found = table.get(tag);
            if (!found) continue;
            const size = ENTRY_BYTES[chunk];
            if (found.count < 0 || found.at + found.count * size > bytes.length) {
                throw new Error(`${tag}: ${found.count} entries at ${found.at} run off the file`);
            }
            for (let i = 0; i < found.count; i++) {
                const at = found.at + i * size;
                const p = at + NAME_BYTES;
                out.push({
                    name: readName(bytes, at),
                    chunk,
                    ...(layer === undefined ? {} : { layer }),
                    params: bytes.readUInt32BE(p),
                    x: bytes.readFloatBE(p + 4),
                    y: bytes.readFloatBE(p + 8),
                    z: bytes.readFloatBE(p + 12),
                    angleX: bytes.readInt16BE(p + 16),
                    angleY: bytes.readInt16BE(p + 18),
                    angleZ: bytes.readInt16BE(p + 20),
                });
            }
        }
    }
    for (const a of out) {
        if (![a.x, a.y, a.z].every(Number.isFinite)) throw new Error(`${a.chunk}: ${a.name}'s position is not a number`);
    }
    return out;
}

/** The room a chest in a stage file's TRES stands in (daTbox_c reads it from its x angle). */
export const stageChestRoom = (entry: ActorEntry): number => entry.angleX & STAGE_TRES_ROOM_MASK;
