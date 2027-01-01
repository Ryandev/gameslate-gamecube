/*! Derived from PrimeDecomp/echoes (CC0-1.0): a room's sections as its CGameArea reads them (VerifyHeader, GetSectionIndex) */
import { Bytes, guard } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import { Cursor } from '../../metroid/cursor.js';
import type { RoomFile, RoomFormat } from '../../metroid/rooms/room-file.js';
import { LZO_CHUNKS } from '../../metroid/rooms/unpack.js';

/*
 * A room (MREA): a header, its sections' sizes, the blocks its sections are packed in, then the
 * blocks. A room is megabytes, so a block is unpacked only when a section in it is asked for.
 */
const MREA_MAGIC = 0xdeadbeef;
const ALIGN = 32;
const HEADER_BYTES = 128;
const BLOCK_BYTES = 16;
/* where the header keeps each */
const MODELS_AT = 56;
const LAYERS_AT = 60;
const SECTIONS_AT = 64;
const SCRIPT_AT = 72;
const MADE_AT = 76;
const COLLISION_AT = 80;
const LAMPS_AT = 88;
const BLOCKS_AT = 112;

const aligned = (at: number): number => Math.ceil(at / ALIGN) * ALIGN;

interface Block {
    readonly at: number;
    readonly unpacked: number;
    readonly packed: number;
    /** its first section, and the one after its last */
    readonly from: number;
    readonly to: number;
}

function readBlock(room: ByteRange, { at, unpacked, packed }: Block): Uint8Array {
    if (packed === 0) return room.read(at, unpacked);
    /* its bytes end at a line's end, so the slack is before them */
    return LZO_CHUNKS.bytes(room.read(at + aligned(packed) - packed, packed), unpacked);
}

const FLIPPED = 1 << 24;
/* in the material's high half: bits 32 to 63 */
const NO_PLAYER = 1 << (58 - 32);
/* a material's group and its masks are three words; two sections after each model say which of its shapes are near which */
export const FORMAT: RoomFormat = {
    groupBytes: 12,
    afterModel: 2,
    collision: { materialBytes: 8, hasExtraList: true, holds: (_, high) => (high & NO_PLAYER) === 0, isFlipped: low => (low & FLIPPED) !== 0 },
};

export interface Room extends RoomFile {
    readonly layers: number;
    /** the sections of each layer's script, and of what they make as they play */
    readonly script: number;
    readonly made: number;
}

export function openRoom(room: ByteRange): Room {
    const head = new Bytes(room.read(0, HEADER_BYTES));
    guard(head.readUInt32BE(0) === MREA_MAGIC, 'not a room (MREA)');
    const count = (at: number) => head.readUInt32BE(at);
    const sections = count(SECTIONS_AT);
    const blocks = count(BLOCKS_AT);
    const blocksAt = aligned(HEADER_BYTES + sections * 4);
    const c = new Cursor(new Bytes(room.read(HEADER_BYTES, blocksAt + blocks * BLOCK_BYTES - HEADER_BYTES)));
    const sizes = c.list(sections, () => c.u32());
    c.at = blocksAt - HEADER_BYTES;
    let at = aligned(blocksAt + blocks * BLOCK_BYTES);
    let from = 0;
    const table = c.list(blocks, (): Block => {
        /* the room the block needs to unpack in */
        c.skip(4);
        const [unpacked, packed, held] = [c.u32(), c.u32(), c.u32()];
        const block = { at, unpacked, packed, from, to: from + held };
        at += aligned(packed || unpacked);
        from += held;
        return block;
    });
    guard(from === sections, () => `a room of ${sections} sections has ${from} in its blocks`);
    /* where each section starts in its block: added up once, for a room has hundreds */
    const starts: number[] = [];
    for (const b of table) for (let i = b.from, start = 0; i < b.to; i++) {
        starts.push(start);
        start += sizes[i] ?? 0;
    }
    /* the last block asked for: a room's shapes are read one after another */
    let open: { readonly block: Block; readonly bytes: Uint8Array } | undefined;
    return {
        format: FORMAT,
        models: count(MODELS_AT),
        layers: count(LAYERS_AT),
        script: count(SCRIPT_AT),
        made: count(MADE_AT),
        collision: count(COLLISION_AT),
        lamps: count(LAMPS_AT),
        section(index) {
            if (!open || index < open.block.from || index >= open.block.to) {
                const block = table.find(b => index >= b.from && index < b.to);
                guard(block !== undefined, () => `a room of ${sections} sections has no ${index}`);
                open = { block, bytes: readBlock(room, block) };
            }
            const start = starts[index] ?? 0;
            return new Bytes(open.bytes.subarray(start, start + (sizes[index] ?? 0)));
        },
    };
}
