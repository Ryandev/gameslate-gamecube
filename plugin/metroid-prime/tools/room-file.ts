/*! Derived from PrimeDecomp/prime (CC0-1.0): a room's sections as its CGameArea reads them (SMREAHeader, PostConstructArea), and its collision's bits (EMaterialTypes) */
import { Bytes, guard } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import type { RoomFile, RoomFormat } from '../../metroid/rooms/room-file.js';

/*
 * A room (MREA): a header, its sections' sizes, then the sections from the next 32-byte line, none
 * of them packed. A room is megabytes, so a section is read only when it is asked for.
 */
const MREA_MAGIC = 0xdeadbeef;
const ALIGN = 32;
/* the magic, the version and the room's transform come first */
const MODELS_AT = 56;
const SECTIONS_AT = 60;
const SHAPES_AT = 64;
const SCRIPT_AT = 68;
const COLLISION_AT = 72;
const LAMPS_AT = 80;
const SIZES_AT = 96;

const SOLID = 1 << 19;
const FLIPPED = 1 << 25;
export const FORMAT: RoomFormat = {
    groupBytes: 4,
    afterModel: 0,
    collision: { materialBytes: 4, hasExtraList: false, holds: low => (low & SOLID) !== 0, isFlipped: low => (low & FLIPPED) !== 0 },
};

export interface Room extends RoomFile {
    /** its script's section */
    readonly script: number;
}

export function openRoom(room: ByteRange): Room {
    const head = new Bytes(room.read(0, SIZES_AT));
    guard(head.readUInt32BE(0) === MREA_MAGIC, 'not a room (MREA)');
    guard(head.readUInt32BE(SHAPES_AT) === 0, 'a room whose shapes aren’t its first section');
    const count = head.readUInt32BE(SECTIONS_AT);
    const sizes = new Bytes(room.read(SIZES_AT, count * 4));
    const starts = [Math.ceil((SIZES_AT + count * 4) / ALIGN) * ALIGN];
    for (let i = 0; i < count; i++) starts.push((starts[i] ?? 0) + sizes.readUInt32BE(i * 4));
    return {
        format: FORMAT,
        models: head.readUInt32BE(MODELS_AT),
        script: head.readUInt32BE(SCRIPT_AT),
        collision: head.readUInt32BE(COLLISION_AT),
        lamps: head.readUInt32BE(LAMPS_AT),
        section(index) {
            guard(index < count, () => `a room of ${count} sections has no ${index}`);
            const start = starts[index] ?? 0;
            return new Bytes(room.read(start, (starts[index + 1] ?? start) - start));
        },
    };
}
