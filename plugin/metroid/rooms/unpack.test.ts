import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { constants, deflateSync } from 'node:zlib';
import { withMetroidModule } from '../../testing/wasm.js';
import { INFLATE, LZO_CHUNKS } from './unpack.js';

withMetroidModule();

/* streams written by hand, an instruction at a time */
const text = (s: string): number[] => [...s].map(c => c.charCodeAt(0));
const END = [17, 0, 0];
const chunk = (stream: readonly number[]): number[] => [stream.length >> 8, stream.length & 0xff, ...stream];
const unpack = (stream: readonly number[], size: number): string => String.fromCharCode(...LZO_CHUNKS.bytes(new Uint8Array(chunk(stream)), size));
const FIRST = [17 + 5, ...text('abcde')];

describe('an LZO stream', () => {
    it.each([
        ['plain bytes at the start', FIRST, 'abcde'],
        ['a near copy and the plain byte after it', [...FIRST, 0x51, 0, ...text('X')], 'abcdeabcX'],
        ['two bytes back after a plain byte', [...FIRST, 0x51, 0, ...text('X'), 4, 0], 'abcdeabcXcX'],
        ['a run where none came before', [...FIRST, 0x50, 0, 1, ...text('wxyz')], 'abcdeabcwxyz'],
        ['a copy that runs into itself', [...FIRST, 33, 0, 0], 'abcdeeee'],
        ['a first run too short to be one', [17 + 2, ...text('ab'), 4, 0], 'abab'],
    ])('unpacks %s', (_, stream, expected) => {
        expect(unpack([...stream, ...END], expected.length)).toBe(expected);
    });

    /* 1 byte, then a copy of it so long its length takes more bytes: 31 + 255 × zeros + the last + 2 */
    const long = (zeros: number, last: number) => ({ stream: [17 + 5, ...text('abcde'), 32, ...Array.from({ length: zeros }, () => 0), last, 0, 0], size: 5 + 31 + 255 * zeros + last + 2 });

    it('follows a length past its bits', () => {
        const { stream, size } = long(2, 7);
        expect(unpack([...stream, ...END], size)).toBe(`abcde${'e'.repeat(size - 5)}`);
    });

    it('copies from 2,049 back right after a run', () => {
        const { stream, size } = long(8, 100);
        /* a run of four, then three bytes from where the stream began */
        const near = size + 4 - 2049;
        expect(unpack([...stream, 1, ...text('wxyz'), (near & 3) << 2, near >> 2, ...END], size + 7).slice(-7)).toBe('wxyzabc');
    });

    it('copies from past 16,384 back', () => {
        const { stream, size } = long(65, 1);
        const back = size;
        const pair = (back - 0x4000) << 2;
        expect(unpack([...stream, 17, pair & 0xff, pair >> 8, ...END], size + 3).slice(-3)).toBe('abc');
    });

    it.each([
        ['ends early', FIRST.slice(0, 3), 5, /ends early/],
        ['has no end', FIRST, 6, /ends early/],
        ['copies from before its start', [...FIRST, 0x5c, 9, ...END], 8, /before its stream/],
        ['is longer than its size', [...FIRST, ...END], 4, /past its size/],
    ])('refuses one that %s', (_, stream, size, message) => {
        expect(() => unpack(stream, size)).toThrow(message);
    });
});

describe('a packed resource', () => {
    it('is chunks, some of them plain, and a copy never reaches into the chunk before', () => {
        const plain = [0xff, 0xfd, ...text('xyz')];
        const packed = new Uint8Array([...plain, ...chunk([...FIRST, ...END])]);
        expect(String.fromCharCode(...LZO_CHUNKS.bytes(packed, 8))).toBe('xyzabcde');
        const reaching = new Uint8Array([...plain, ...chunk([17 + 5, ...text('abcde'), 0x54, 0, ...END])]);
        expect(() => LZO_CHUNKS.bytes(reaching, 11)).toThrow(/before its stream/);
    });

    it('refuses a chunk cut short, and one of nothing', () => {
        expect(() => LZO_CHUNKS.bytes(new Uint8Array([0, 9, 1, 2]), 5)).toThrow(/runs off/);
        expect(() => LZO_CHUNKS.bytes(new Uint8Array([0, 0, 1, 2]), 5)).toThrow(/runs off/);
    });
});

describe('a DEFLATE stream', () => {
    /* made-up bytes: text that packs well, and a run that a stored block keeps as it is */
    const TEXT = new TextEncoder().encode('a packed stream, then the next one '.repeat(40));
    const NOISE = Uint8Array.from({ length: 300 }, (_, i) => (i * 167 + 13) & 0xff);
    const LONG = Uint8Array.from({ length: 200_000 }, (_, i) => (i * i) >>> 7);

    /* the kind of a stream's first block, in its bits 1 and 2 after zlib's header */
    const kindOf = (packed: Uint8Array): number => ((packed[2] ?? 0) >> 1) & 3;
    it.each([
        ['stored', 0, NOISE, { level: 0 }],
        ['fixed', 1, TEXT, { strategy: constants.Z_FIXED }],
        ['named by itself', 2, LONG, { level: 9 }],
    ])('unpacks blocks whose code is %s', (_, kind, data, options) => {
        const packed = deflateSync(data, options);
        expect(kindOf(packed)).toBe(kind);
        expect(INFLATE.bytes(packed, data.length)).toEqual(new Uint8Array(data));
    });

    it('refuses one cut short, and one of another size than it says', () => {
        const packed = deflateSync(LONG);
        expect(() => INFLATE.bytes(packed.subarray(0, packed.length >> 1), LONG.length)).toThrow(/ends early/);
        expect(() => INFLATE.bytes(packed, LONG.length - 1)).toThrow(/past its size/);
        expect(() => INFLATE.bytes(packed, LONG.length + 1)).toThrow(/ends early/);
    });

    it.each([
        ['a block of no kind', [0x78, 0x9c, 0x07], /code that can’t be/],
        ['a plain block whose size and its check differ', [0x78, 0x9c, 0x01, 1, 0, 1, 0, 65], /bad plain block/],
        /* fixed codes: length 3 (0000001), then distance 1 (00000), with nothing unpacked yet */
        ['a copy from before its start', [0x78, 0x9c, 0x03, 0x02, 0x00, 0x00], /before its stream/],
    ])('refuses %s', (_, packed, message) => {
        expect(() => INFLATE.bytes(new Uint8Array(packed), 8)).toThrow(message);
    });

    /* zlib's licence: an altered puff.c is marked as altered, and its notice goes with every copy */
    it('carries the notice for puff.c', () => {
        const root = path.resolve(import.meta.dirname, '../../..');
        expect(fs.readFileSync(path.join(root, 'tools/wasm/metroid-rooms.as'), 'utf8')).toMatch(/\/\*! Derived from puff\.c .*Mark Adler\), altered; see THIRD_PARTY_NOTICES\.md \*\//);
        const notices = fs.readFileSync(path.join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8');
        expect(notices).toContain('`tools/wasm/metroid-rooms.as`');
        expect(notices).toContain('Copyright (C) 2002-2013 Mark Adler');
        expect(notices).toContain('3. This notice may not be removed or altered from any source distribution.');
    });
});
