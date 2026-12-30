import { Bytes, guard } from '@mabelguide/sdk';
import type { Point3 } from './collision.js';

/*
 * The places in a room where something happens (`AEV`; its items are in a list of the same shape,
 * `ITA`), and the furniture put down in it (`ETS`: doors, ladders, crates, medallions). The
 * meaning of each field: the README's sources.
 */

const HEADER_BYTES = 0x10;
const AREA_BYTES = 0x9c;
const FURNITURE_BYTES = 0x28;
const SHAPE_FOUR_SIDED = 1;

/* the kinds a map has a use for */
const DOOR = 1;
const ITEM = 3;
const TYPEWRITER = 8;
const LADDER = 0x10;

interface Place {
    /** its number in the list, by which scripts and saves know it */
    readonly no: number;
    /** the middle of the area on its own floor */
    readonly at: Point3;
}

export interface DoorArea extends Place {
    readonly kind: 'door';
    /** the room it leads to: the stage's number, then the room's */
    readonly to: number;
    /** where the player stands on the other side, in that room */
    readonly arrives: Point3;
    /** the numbers of its lock: how it is locked, and the key's flag */
    readonly lock: number;
    readonly keyFlag: number;
}

export interface ItemArea extends Place {
    readonly kind: 'item';
    readonly stands: Point3;
    readonly item: number;
    readonly count: number;
    /** its bit among the game's taken items; 0 when it has none */
    readonly takenFlag: number;
    /** its bit among the room's own, for an item without one in the game's; 0 when it has neither */
    readonly roomFlag: number;
    readonly shotDown: boolean;
}

export interface OtherArea extends Place {
    readonly kind: 'typewriter' | 'ladder';
}

export type RoomArea = DoorArea | ItemArea | OtherArea;

const SHOT_DOWN = 0x10;

function middleOf(b: Bytes, at: number): Point3 {
    const floor = b.readFloatBE(at + 8);
    if (b.readUInt8(at + 5) !== SHAPE_FOUR_SIDED) return [b.readFloatBE(at + 0x14), floor, b.readFloatBE(at + 0x18)];
    const mean = (from: number): number => [0, 8, 16, 24].reduce((sum, k) => sum + b.readFloatBE(at + from + k), 0) / 4;
    return [mean(0x14), floor, mean(0x18)];
}

/** The areas of a list a map can use; its others trigger scripts, messages and cameras. */
export function readAreas(data: Uint8Array): RoomArea[] {
    const b = new Bytes(data);
    const magic = b.toString('latin1', 0, 3);
    guard(magic === 'AEV' || magic === 'ITA', () => `a list of areas starting ${magic}`);
    const count = b.readUInt16BE(6);
    guard(HEADER_BYTES + count * AREA_BYTES <= data.length, () => `${count} areas in ${data.length} bytes`);
    return Array.from({ length: count }, (_, i) => HEADER_BYTES + i * AREA_BYTES).flatMap((at): RoomArea[] => {
        const three = (p: number): Point3 => [b.readFloatBE(at + p), b.readFloatBE(at + p + 4), b.readFloatBE(at + p + 8)];
        const place = { no: b.readUInt8(at + 0x36), at: middleOf(b, at) };
        switch (b.readUInt8(at + 0x35)) {
            case DOOR:
                return [{ kind: 'door', ...place, to: b.readUInt16BE(at + 0x6c), arrives: three(0x5c), lock: b.readUInt8(at + 0x6e), keyFlag: b.readUInt8(at + 0x6f) }];
            case ITEM:
                return [
                    {
                        kind: 'item',
                        ...place,
                        stands: three(0x5c),
                        item: b.readUInt16BE(at + 0x78),
                        takenFlag: b.readUInt16BE(at + 0x7a),
                        roomFlag: b.readUInt16BE(at + 0x7e),
                        count: b.readUInt16BE(at + 0x7c),
                        shotDown: (b.readUInt8(at + 0x84) & SHOT_DOWN) !== 0,
                    },
                ];
            case TYPEWRITER:
                return [{ kind: 'typewriter', ...place }];
            case LADDER:
                return [{ kind: 'ladder', ...place }];
            default:
                return [];
        }
    });
}

export interface Furniture {
    readonly model: number;
    readonly no: number;
    readonly turn: Point3;
    readonly at: Point3;
}

export function readFurniture(data: Uint8Array): Furniture[] {
    const b = new Bytes(data);
    const count = b.readUInt16BE(0);
    guard(HEADER_BYTES + count * FURNITURE_BYTES <= data.length, () => `${count} pieces of furniture in ${data.length} bytes`);
    return Array.from({ length: count }, (_, i) => {
        const at = HEADER_BYTES + i * FURNITURE_BYTES;
        const three = (p: number): Point3 => [b.readFloatBE(at + p), b.readFloatBE(at + p + 4), b.readFloatBE(at + p + 8)];
        return { model: b.readUInt16BE(at), no: b.readUInt16BE(at + 2), turn: three(0x10), at: three(0x1c) };
    });
}
