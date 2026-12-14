/*! Derived from zeldaret/tww (CC0-1.0): the chunk list of d_stage.h (dStage_fileHeader, dStage_nodeHeader) and its SCLS entries (stage_scls_info_class), indexed by an exit id as dStage_changeScene does */
import { Bytes } from '@gameslate/sdk';

/*
 * A stage's or room's chunk file (`dzs/stage.dzs`, `dzr/room.dzr`): a count, then 12-byte chunk
 * headers (a four-letter tag, an entry count, the entries' offset from the file's start). This
 * reads the one chunk the maps use: SCLS, the exits' destinations, 12 bytes each (the stage's
 * name in 8, the spawn point, the room, the wipe). A collision triangle's exit id indexes the
 * room's SCLS list (dStage_changeScene).
 */

const CHUNK_BYTES = 12;
const SCLS_BYTES = 12;
const STAGE_NAME_BYTES = 8;

export interface ExitDestination {
    readonly stage: string;
    /** the room, s8: -1 keeps the stage's own start room */
    readonly room: number;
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

/** The SCLS list in order; empty when the file has none (a room no exit leaves). */
export function parseExits(data: Uint8Array): ExitDestination[] {
    const bytes = new Bytes(data);
    const chunk = findChunk(bytes, 'SCLS');
    if (!chunk) return [];
    if (chunk.count < 0 || chunk.at + chunk.count * SCLS_BYTES > bytes.length) {
        throw new Error(`SCLS: ${chunk.count} entries at ${chunk.at} run off the file`);
    }
    return Array.from({ length: chunk.count }, (_, i) => {
        const at = chunk.at + i * SCLS_BYTES;
        const end = bytes.indexOf(0, at);
        const nameEnd = end < 0 || end > at + STAGE_NAME_BYTES ? at + STAGE_NAME_BYTES : end;
        return { stage: bytes.toString('latin1', at, nameEnd), room: bytes.readInt8(at + 9) };
    });
}
