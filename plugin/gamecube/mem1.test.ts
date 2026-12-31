import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { expect, it } from 'vitest';
import { Mem1Reader, MEM1_END, MEM1_START, Unread } from './mem1.js';

const asked: bigint[] = [];
const read = (at: bigint, length: number): Bytes | null => {
    asked.push(at);
    return at === BigInt(MEM1_START + 8) ? null : new Bytes(Uint8Array.from({ length }, (_, i) => i + 1));
};
const memory: GameMemory = { buildId: 'a-build', commandLine: [], moduleBase: 0n, read, isValidRange: () => true, resolveSymbol: () => null, refreshMappings: () => undefined };
const reader = new Mem1Reader(memory, 'a-game');

it('reads big-endian numbers, at both ends of the memory too', () => {
    expect([reader.u32(MEM1_START), reader.u16(MEM1_START), reader.u8(MEM1_START)]).toEqual([0x01020304, 0x0102, 1]);
    expect(reader.u32(MEM1_END - 4)).toBe(0x01020304);
});

it('drops the sample at a pointer out of the memory, without asking for it, and at a read that fails', () => {
    asked.length = 0;
    for (const at of [0, MEM1_START - 1, MEM1_END - 3]) expect(() => reader.u32(at)).toThrow(Unread);
    expect(asked).toEqual([]);
    expect(() => reader.u32(MEM1_START + 8)).toThrow("a-game: 0x80000008 can't be read");
});
