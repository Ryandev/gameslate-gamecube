import { packViewsFor, PackViewsSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { STATE } from './addresses.js';
import { BEST_SET } from './best.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { pikmin2Pack } from './pack.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2Source } from './source.js';

const listsOf = (f: FakePikmin2) => {
    const state = pikmin2Source.createSession(fakePikmin2Memory(fakePikmin2Mem1(f)))?.poll();
    if (!state) throw new Error('no read');
    return PackViewsSchema.parse(packViewsFor(pikmin2Pack, state)).timelines;
};
const rowsOf = (f: FakePikmin2) => listsOf(f).flatMap(list => list.entries.map(e => [e.title, e.when]));

/* each result has numbers of its own, so one shown in another's place is seen */
const EACH = Object.fromEntries(Array.from({ length: 16 }, (_, kind) => [kind, [100 + kind]]));

describe('the best results', () => {
    it('PIKTWO-69: one list under Main Quests, in the order of the game’s own High Scores screen, each result its own', () => {
        const [list, ...more] = listsOf({ best: { paid: EACH } });
        expect(more).toEqual([]);
        expect(list).toMatchObject({ title: 'Best results', group: 'main' });
        expect(rowsOf({ best: { paid: EACH } })).toEqual([
            ['Days spent', 'Debt paid: 100'],
            ['Pikmin lost', 'Debt paid: 108'],
            ['Lost in battle', 'Debt paid: 101'],
            ['Left behind', 'Debt paid: 102'],
            ['Lost to fire', 'Debt paid: 103'],
            ['Lost to water', 'Debt paid: 104'],
            ['Lost to electricity', 'Debt paid: 105'],
            ['Lost to explosions', 'Debt paid: 106'],
            ['Lost to poison', 'Debt paid: 107'],
            ['Pikmin born', 'Debt paid: 114'],
            ['Red Pikmin born', 'Debt paid: 110'],
            ['Yellow Pikmin born', 'Debt paid: 111'],
            ['Blue Pikmin born', 'Debt paid: 109'],
            ['White Pikmin born', 'Debt paid: 113'],
            ['Purple Pikmin born', 'Debt paid: 112'],
            ['Time played', 'Debt paid: 1:55'],
        ]);
    });

    it.each([
        ['one result', { paid: { 0: [16] } }, 'Debt paid: 16'],
        ['three, and none is a number too', { paid: { 0: [0, 45, 70000] } }, 'Debt paid: 0, 45, 70000'],
        ['every treasure found too', { paid: { 0: [16, 45] }, all: { 0: [79] } }, 'Debt paid: 16, 45 · All treasures: 79'],
        ['every treasure found only', { all: { 0: [79] } }, 'All treasures: 79'],
        ['minutes under ten', { paid: { 15: [600, 725] } }, 'Debt paid: 10:00, 12:05'],
    ])('PIKTWO-69: %s', (_, best, when) => {
        expect(rowsOf({ best }).map(([, said]) => said)).toEqual([when]);
    });

    it('PIKTWO-70: nothing of it until the debt has been paid in one of the card’s saves, nor before there is a result', () => {
        expect(listsOf({})).toEqual([]);
        expect(listsOf({ best: {} })).toEqual([]);
        expect(listsOf({ best: { paid: EACH, all: EACH, unpaid: true } })).toEqual([]);
    });

    it('PIKTWO-71: read once, and again while an area is chosen; in play it costs no more reads', () => {
        const touched = (f: FakePikmin2, withBest: boolean): number => {
            let reads = 0;
            readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f), () => (reads++, false)), withBest);
            return reads;
        };
        const [without, after] = [{}, { best: { paid: EACH } }];
        expect(touched(after, true)).toBeGreaterThan(touched(after, false));
        expect(touched(after, false)).toBe(touched(without, false));
        expect(readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(after)), false)?.best).toBeUndefined();
        expect(readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ ...after, state: STATE.select })), false)?.best).toHaveLength(384);
    });

    it('PIKTWO-71: what was read stays while he plays, and a new result is there after an area was chosen', () => {
        const mem = fakePikmin2Mem1({ best: { paid: { 0: [30] } } });
        const session = pikmin2Source.createSession(fakePikmin2Memory(mem));
        const days = () => session?.poll()?.flagSets?.[BEST_SET]?.slice(0, 4);
        expect(days()).toEqual([0, 0, 0, 30]);
        mem.set(fakePikmin2Mem1({ best: { paid: { 0: [20] } } }));
        expect(days()).toEqual([0, 0, 0, 30]);
        mem.set(fakePikmin2Mem1({ state: STATE.select, best: { paid: { 0: [20] } } }));
        expect(days()).toEqual([0, 0, 0, 20]);
        mem.set(fakePikmin2Mem1({ best: { paid: { 0: [20] } } }));
        expect(days()).toEqual([0, 0, 0, 20]);
    });

    it('PIKTWO-13: a result with another number of ranks is no result', () => {
        expect(readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ best: { paid: EACH }, ranks: 4 })))).toBeNull();
    });
});
