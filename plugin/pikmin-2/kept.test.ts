import { describe, expect, it } from 'vitest';
import { fakeKept, type FakeThing } from './fixtures/fake-kept.js';
import { keptSpot, readKept } from './kept.js';

const read = (things: readonly FakeThing[]) => {
    const { data, sizes } = fakeKept(things);
    return readKept(data, sizes);
};

describe('what the game keeps of an area he has left', () => {
    it.each([
        ['a gate', { kind: 'gate', at: [1, -2], come: 2 }, { kind: 'gate', at: [1, -2], come: 3 }],
        ['an electric gate', { kind: 'electric', at: [1, -2], come: 2 }, { kind: 'electric', at: [1, -2], come: 3 }],
        ['a bridge', { kind: 'bridge', at: [1, -2], work: 40 }, { kind: 'bridge', at: [1, -2] }],
        ['a paper bag', { kind: 'bag', at: [1, -2], come: 0 }, { kind: 'bag', at: [1, -2], come: 1 }],
        ['a clog', { kind: 'clog', at: [1, -2], come: 1 }, { kind: 'clog', at: [1, -2], come: 0 }],
        ['a clog, long gone', { kind: 'clog', at: [1, -2], come: 1 }, { kind: 'gone clog', at: [1, -2] }],
    ] as const)('PIKTWO-28: %s, before and after', (_, before, after) => {
        expect(read([before])).toEqual([{ spot: [1, -2], done: false }]);
        expect(read([after])).toEqual([{ spot: [1, -2], done: true }]);
    });

    it('PIKTWO-28: among all else the game keeps, each is still found', () => {
        const others: readonly FakeThing[] = [{ kind: 'rock' }, { kind: 'plant' }, { kind: 'treasure' }, { kind: 'seesaw', at: [8, 8], come: 0 }, ...[[0, 3], [16, 8], [19, 12], [22, 4], [5, 0]].map(([which = 0, more = 0]): FakeThing => ({ kind: 'creature', which, more }))];
        const all = others.flatMap((other, i): FakeThing[] => [other, { kind: 'gate', at: [i, 5], come: i % 2 ? 3 : 0 }]);
        expect(read(all)).toEqual(others.map((_, i) => ({ spot: [i, 5], done: i % 2 === 1 })));
        expect(read([])).toEqual([]);
    });

    it('PIKTWO-28: a walk that doesn’t end where the game says it does is no reading', () => {
        const { data, sizes } = fakeKept([{ kind: 'gate', at: [1, 2], come: 3 }]);
        expect(() => readKept(data, { ...sizes, bytes: [sizes.bytes[0] + 1, sizes.bytes[1] - 1] })).toThrow('the placers');
        expect(() => readKept(data, { ...sizes, bytes: [sizes.bytes[0], sizes.bytes[1] + 1] })).toThrow('the things');
        const strange = data.slice();
        strange[25] = 0x7a;
        expect(() => readKept(strange, sizes)).toThrow('keeps no');
    });

    it('PIKTWO-28: a place is told in whole units, each half cut on its own', () => {
        expect([keptSpot(10.7, 0), keptSpot(-10.7, 0), keptSpot(10.7, 0.6), keptSpot(-3.5, 1.25)]).toEqual([10, -10, 10, -1]);
    });
});
