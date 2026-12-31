import type { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';

/** The GameCube's main memory (MEM1), as the guest addresses it. */
export const MEM1_START = 0x80000000;
export const MEM1_END = 0x81800000;

/** A read that couldn't be made: the whole sample is dropped, and the next poll reads again. */
export class Unread extends Error {}

/** Reads a running game's MEM1; a pointer that leads out of it, or memory that can't be read, is `Unread`. */
export class Mem1Reader {
    constructor(
        private readonly memory: GameMemory,
        /** the game's id, for the message */
        protected readonly gameId: string,
    ) {}

    bytes(at: number, length: number): Bytes {
        const read = at >= MEM1_START && at + length <= MEM1_END ? this.memory.read(BigInt(at), length) : null;
        if (!read) throw new Unread(`${this.gameId}: 0x${at.toString(16)} can't be read`);
        return read;
    }

    /** One read for each address, all in one go where the core can: many small reads take longer than a frame. */
    many(ats: readonly number[], length: number): Bytes[] {
        const inside = ats.every(at => at >= MEM1_START && at + length <= MEM1_END);
        const read = inside && ats.length > 0 ? this.memory.readMany?.(ats.map(BigInt), length) : undefined;
        return ats.map((at, i) => read?.[i] ?? this.bytes(at, length));
    }

    u32 = (at: number): number => this.bytes(at, 4).readUInt32BE(0);
    u16 = (at: number): number => this.bytes(at, 2).readUInt16BE(0);
    u8 = (at: number): number => this.bytes(at, 1).readUInt8(0);
}
