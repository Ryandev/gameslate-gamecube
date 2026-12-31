import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MEM1_START } from '../../gamecube/mem1.js';
import { RSTL } from '../reader.js';

/*
 * Hand-made GameCube memory for the tests of both Metroid Primes: a MEM1 a test writes only what
 * its pack reads into, and the memory a source reads it through.
 */
const MEM1_BYTES = 24 * 1024 * 1024;
const FIRST_FREE = 0x80900000;
const LINE = 32;

export class FakeMem1 {
    readonly mem = new Uint8Array(MEM1_BYTES);
    readonly view = new DataView(this.mem.buffer);
    private free = FIRST_FREE;

    u8(at: number, value: number): void {
        this.view.setUint8(at - MEM1_START, value);
    }
    u32(at: number, value: number): void {
        this.view.setUint32(at - MEM1_START, value);
    }
    f32(at: number, value: number): void {
        this.view.setFloat32(at - MEM1_START, value);
    }
    /** Room for an object, all zero. */
    alloc(bytes: number): number {
        const at = this.free;
        this.free += Math.ceil(bytes / LINE) * LINE + LINE;
        return at;
    }
    /** A list's count and items; the items are the caller's to write. */
    vector(at: number, count: number, itemBytes: number): number {
        const items = this.alloc(count * itemBytes);
        this.u32(at + RSTL.vec_count, count);
        this.u32(at + RSTL.vec_items, items);
        return items;
    }
    bits(at: number, count: number, set: readonly number[]): void {
        const words = this.vector(at + RSTL.bits_words, Math.ceil(count / 32), 4);
        this.u32(at + RSTL.bits_count, count);
        for (const i of set) {
            const word = words + (i >> 5) * 4;
            this.u32(word, this.view.getUint32(word - MEM1_START) | (1 << (i & 31)));
        }
    }
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export function fakeMemory(buildId: string, mem: Uint8Array, fails: (address: number, reads: number) => boolean = () => false): GameMemory {
    let reads = 0;
    const read = (address: bigint, length: number): Bytes | null => {
        const at = Number(address) - MEM1_START;
        reads++;
        if (at < 0 || at + length > mem.length || fails(Number(address), reads)) return null;
        return new Bytes(mem.slice(at, at + length));
    };
    return {
        buildId,
        commandLine: [],
        moduleBase: 0n,
        read,
        isValidRange: (address, length) => read(address, length) !== null,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
}
