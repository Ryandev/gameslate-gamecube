import { describe, expect, it } from 'vitest';
import { packYz2, type PackStep } from '../fixtures/pack-yz2.js';
import { withRoomModule } from '../../testing/wasm.js';
import { findYz2Header, unpackYz2 } from './yz2.js';

withRoomModule();

const bytes = (...list: number[]): PackStep[] => list.map(byte => ({ byte }));

describe('unpackYz2', () => {
    it('REFOUR-01: bytes as they are, however often they come', () => {
        /* long enough for the shares to be dealt again and again, and the total to fill */
        const want = Array.from({ length: 40_000 }, (_, i) => (i * i + (i >> 5)) & 0xff);
        expect([...unpackYz2(packYz2(bytes(...want), want.length))]).toEqual(want);
    });

    it('REFOUR-01: a run that followed the same byte, newest last, and one that overlaps itself', () => {
        /* under 1 the runs known are "2" (0) and, after the second 1, "3" (1): each entered when the next byte came */
        const steps: PackStep[] = [...bytes(1, 2, 3, 1), { run: 511, length: 4 }];
        expect([...unpackYz2(packYz2(steps, 8))]).toEqual([1, 2, 3, 1, 2, 3, 1, 2]);
    });

    it('REFOUR-01: a run longer than a byte counts', () => {
        const steps: PackStep[] = [...bytes(7, 7, 7), { run: 511, length: 700 }];
        expect([...unpackYz2(packYz2(steps, 703))]).toEqual(Array.from({ length: 703 }, () => 7));
    });

    it('REFOUR-01: a run known by its length', () => {
        const steps: PackStep[] = [...bytes(1, 2, 3, 1), { run: 511, length: 2 }, ...bytes(9, 1), { run: 511 }];
        expect([...unpackYz2(packYz2(steps, 10))]).toEqual([1, 2, 3, 1, 2, 3, 9, 1, 2, 3]);
    });

    it('refuses a run of nothing, an early end and a size past any archive', () => {
        expect(() => unpackYz2(packYz2([...bytes(1), { run: 3, length: 4 }], 5))).toThrow(/a run of nothing/);
        expect(() => unpackYz2(packYz2(bytes(1, 2), 2).subarray(0, 0x21))).toThrow(/end early/);
        expect(() => unpackYz2(packYz2(bytes(1), 0x7fffffff))).toThrow(/bytes unpacked/);
    });
});

it('knows a packed file by its text header', () => {
    expect(findYz2Header(packYz2([{ byte: 1 }], 0x1234))).toEqual({ unpacked: 0x1234, start: 0x20 });
    expect(findYz2Header(new Uint8Array(64))).toBeUndefined();
});
