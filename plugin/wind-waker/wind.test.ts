import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { twwPack } from './pack.js';
import { readTwwRaw, twwState } from './source.js';

/* TWW-56: the wind, as the game itself uses it. The y part differs from the others, so a decode
 * that took the wrong axis shows. */
const blowing = (x: number, z: number, power = 0.6): FakeTww => ({ wind: { vec: [x, 0.37, z], power } });
const decode = (f: FakeTww, tracked = TWW_ALL_GROUPS) => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), tracked);
    if (!raw) throw new Error('unread');
    return twwState(raw, 1, tracked);
};
const label = (f: FakeTww) => {
    const way = decode(f).counters?.['wind'];
    return twwPack.catalogue.counters.find(c => c.id === 'wind')?.display?.[String(way)];
};

describe('TWW-56: the wind', () => {
    it.each([
        [1, 0, 'East'],
        [0.7, 0.7, 'South-east'],
        [0, 1, 'South'],
        [-0.7, 0.7, 'South-west'],
        [-1, 0, 'West'],
        [-1, -0.01, 'West'],
        [-0.7, -0.7, 'North-west'],
        [0, -1, 'North'],
        [0.7, -0.7, 'North-east'],
        [1, -0.01, 'East'],
    ])('blowing along (%d, %d) blows %s', (x, z, way) => {
        expect(label(blowing(x, z))).toBe(way);
    });

    it('is none where the game sets none', () => {
        expect(label(blowing(0, 1, 0))).toBe('No wind');
        /* easing in or out, it is there down to a twentieth */
        expect(label(blowing(0, 1, 0.06))).toBe('South');
        expect(label(blowing(0, 1, 0.04))).toBe('No wind');
        /* straight up */
        expect(label(blowing(0, 0, 0.6))).toBe('No wind');
    });

    it('is told to the AI in words', () => {
        expect(twwPack.describeState?.(decode(blowing(0, -1)))).toContain('The wind blows north');
        expect(twwPack.describeState?.(decode(blowing(0, -1, 0)))).toContain('No wind');
    });

    it('is left out while its group is off', () => {
        const off = new Set([...TWW_ALL_GROUPS].filter(g => g !== 'wind'));
        expect(decode(blowing(0, -1), off).counters).not.toHaveProperty('wind');
        expect(decode(blowing(0, -1)).counters).toHaveProperty('wind', 6);
    });
});
