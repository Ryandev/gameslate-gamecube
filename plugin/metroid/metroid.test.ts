import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { areaBit, wordBytes } from './area-bits.js';
import { positionOf } from './axes.js';
import { fakeMemory } from './fixtures/fake-memory.js';
import { openPak } from './pak.js';
import { MEM1_START } from '../gamecube/mem1.js';
import { Reader, sampleWhole } from './reader.js';
import { parseRoomMap, SHOWN } from './room-map.js';

/* what both Metroid Primes share, on bytes made up here */
const words = (...values: number[]): Uint8Array => {
    const v = new DataView(new ArrayBuffer(values.length * 4));
    values.forEach((n, i) => v.setUint32(i * 4, n));
    return new Uint8Array(v.buffer);
};
const floats = (...values: number[]): number[] => {
    const v = new DataView(new ArrayBuffer(4));
    return values.map(n => {
        v.setFloat32(0, n);
        return v.getUint32(0);
    });
};

describe('a room map', () => {
    /* one door, three points, one surface of one triangle with its outline */
    const mapOf = (lift: readonly number[]) => {
        const triangle = [1, 0x90, 3, 0x00010200];
        const outline = [1, 3, 0x00010200];
        const shapes = 0x50 + 3 * 12 + 0x20;
        return words(
            0xdeadd00d, 3, 1, SHOWN.byStation, ...floats(0, 0, 0, 1, 1, 1), ...floats(...lift), 1, 3, 1,
            5, 0, 0, 0, ...floats(1, 0, 0, 7, 0, 1, 0, 8, 0, 0, 1, 9), 0, 0, 0, 0,
            ...floats(0, 0, 0, 4, 0, 0, 0, 4, 0),
            ...floats(0, 0, 1, 0, 0, 0), shapes, shapes + triangle.length * 4,
            ...triangle, ...outline,
        );
    };

    it.each([
        ["the first game's", [], false, [0, 0, 0]],
        ["the second game's, with its lift", [0, 0, 200], true, [0, 0, 200]],
    ])('reads %s', (_, lift, lifted, expected) => {
        const map = parseRoomMap(new Bytes(mapOf(lift)), lifted);
        expect(map).toMatchObject({ flags: 1, visibility: SHOWN.byStation, lift: expected, objects: [{ type: 5, at: [7, 8, 9] }] });
        expect(map.surfaces).toEqual([{ normal: [0, 0, 1], triangles: [[[0, 0, 0], [4, 0, 0], [0, 4, 0]]], outlines: [[[0, 0, 0], [4, 0, 0], [0, 4, 0]]] }]);
    });
});

describe('an archive', () => {
    const STRG = 0x53545247;
    const file = words(0x00030005, 0, 0, 2, 1, STRG, 7, 8, 64, 0, STRG, 8, 4, 72, 0, 0, 2, 0xaabbccdd, 0x01020304);
    const range = { size: file.length, read: (at: number, n: number) => file.slice(at, at + n) };

    it('unpacks what is packed, with the size it names, and nothing else', () => {
        const pak = openPak(range, { bytes: (packed, size) => packed.subarray(0, size), inModule: () => expect.unreachable('it is read out of the module') });
        expect(pak.ids('STRG')).toEqual([7, 8]);
        expect(pak.read('STRG', 7).readUInt16BE(0)).toBe(0xaabb);
        expect(pak.read('STRG', 7).length).toBe(2);
        expect(pak.read('STRG', 8).readUInt32BE(0)).toBe(0x01020304);
        expect(() => pak.open('STRG', 7)).toThrow(/packed/);
        expect(() => pak.read('STRG', 9)).toThrow(/no STRG 0x9/);
    });

    it('PRIME-23, ECHOES-23: gives a file by the name the game asks for it by, and refuses a name it hasn’t', () => {
        const named = words(0x00030005, 0, 2, STRG, 7, 4, 0x50616765, STRG, 8, 4, 0x53697a65, 0);
        const pak = openPak({ size: named.length, read: (at, n) => named.slice(at, at + n) }, { bytes: packed => packed, inModule: () => 0 });
        expect([pak.named('STRG', 'Page'), pak.named('STRG', 'Size')]).toEqual([7, 8]);
        expect(() => pak.named('CMDL', 'Page')).toThrow(/names no CMDL Page/);
    });

    it('refuses an unpacker that comes back short', () => {
        expect(() => openPak(range, { bytes: () => new Uint8Array(1), inModule: () => 0 }).read('STRG', 7)).toThrow(/unpacked to 1 bytes, not 2/);
    });
});

describe('the game in memory', () => {
    const memoryOf = (bytes: Uint8Array) => fakeMemory('TEST01.00', bytes);

    it('reads a list of bits as its words, and none of an empty one', () => {
        /* 33 bits, whose words start 20 bytes in */
        const r = new Reader(memoryOf(words(33, 0, 2, 2, MEM1_START + 20, 0x80000001, 1)), 'test');
        expect(r.bits(MEM1_START)).toEqual([0x80000001, 1]);
        expect(new Reader(memoryOf(words(0, 0, 0, 0, 0)), 'test').bits(MEM1_START)).toEqual([]);
        expect(() => new Reader(memoryOf(words(257, 0, 0, 0, 0)), 'test').bits(MEM1_START)).toThrow(/257 bits/);
    });

    it('drops a sample whose part cannot be read, and lets any other fault through', () => {
        const r = new Reader(memoryOf(words(1)), 'test');
        expect(sampleWhole(() => 1, () => r.u32(MEM1_START))).toBe(1);
        expect(sampleWhole(() => 1, () => r.u32(MEM1_START + 4))).toBeNull();
        expect(sampleWhole(() => 1, () => r.u32(0))).toBeNull();
        expect(() =>
            sampleWhole(() => 1, () => {
                throw new Error('a bug');
            }),
        ).toThrow('a bug');
    });

    it("puts room 9's bit where a flag set of bytes has it", () => {
        const { index, mask } = areaBit(9);
        expect({ index, mask }).toEqual({ index: 1, mask: 2 });
        expect(wordBytes([1 << 9])).toEqual([0, 2, 0, 0]);
    });

    it.each([
        ['the game’s north', [0, 1], 180],
        ['its east', [1, 0], 90],
        ['its south', [0, -1], 0],
        ['its west', [-1, 0], 270],
    ])('faces %s', (_, [fx = 0, fy = 0], headingDeg) => {
        const transform = new Bytes(words(...floats(0, fx, 0, 10, 0, fy, 0, 20, 0, 0, 1, 30)));
        const at = positionOf(transform, 4);
        expect(at).toMatchObject({ x: 10, y: 30, z: -20, roomId: 4 });
        expect(at.headingDeg).toBeCloseTo(headingDeg);
    });
});
