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
/* as read, whatever the space */
const read = (text: string) => text.replaceAll('\u00a0', ' ');
const rowsOf = (f: FakePikmin2) => listsOf(f).flatMap(list => list.entries.map(e => [e.title, read(e.when)]));

/* every colour met */
const MET = 0b11111;

/* each result has numbers of its own, so one shown in another's place is seen */
const EACH = Object.fromEntries(Array.from({ length: 16 }, (_, kind) => [kind, [100 + kind]]));

describe('the best results', () => {
    it('PIKTWO-69: one list under Main Quests, in the order of the game’s own High Scores screen, each result its own', () => {
        const [list, ...more] = listsOf({ met: MET, best: { paid: EACH } });
        expect(more).toEqual([]);
        expect(list).toMatchObject({ title: 'Best results', subtitle: 'Every save on this memory card, the fewest first', group: 'main' });
        expect(rowsOf({ met: MET, best: { paid: EACH } })).toEqual([
            ['Days spent', 'To pay the debt: 100'],
            ['Pikmin lost', 'To pay the debt: 108'],
            ['Lost in battle', 'To pay the debt: 101'],
            ['Left behind', 'To pay the debt: 102'],
            ['Lost to fire', 'To pay the debt: 103'],
            ['Lost to water', 'To pay the debt: 104'],
            ['Lost to electricity', 'To pay the debt: 105'],
            ['Lost to explosions', 'To pay the debt: 106'],
            ['Lost to poison', 'To pay the debt: 107'],
            ['Pikmin born', 'To pay the debt: 114'],
            ['Red Pikmin born', 'To pay the debt: 110'],
            ['Yellow Pikmin born', 'To pay the debt: 111'],
            ['Blue Pikmin born', 'To pay the debt: 109'],
            ['White Pikmin born', 'To pay the debt: 113'],
            ['Purple Pikmin born', 'To pay the debt: 112'],
            ['Time played', 'To pay the debt: 1:55'],
        ]);
    });

    it.each([
        ['one result', { paid: { 0: [16] } }, 'To pay the debt: 16'],
        ['three, and none is a number too', { paid: { 0: [0, 45, 70000] } }, 'To pay the debt: 0, 45, 70000'],
        ['every treasure found too', { paid: { 0: [16, 45] }, all: { 0: [79] } }, 'To pay the debt: 16, 45 · To find every treasure: 79'],
        ['every treasure found only', { all: { 0: [79] } }, 'To find every treasure: 79'],
        ['minutes under ten', { paid: { 15: [600, 725] } }, 'To pay the debt: 10:00, 12:05'],
    ])('PIKTWO-69: %s', (_, best, when) => {
        expect(rowsOf({ best }).map(([, said]) => said)).toEqual([when]);
    });

    it('PIKTWO-69: a result is a value only: no row says that anything is done', () => {
        const rows = listsOf({ met: MET, best: { paid: EACH, all: EACH } }).flatMap(list => list.entries);
        expect(rows).toHaveLength(16);
        expect(rows.filter(row => row.status !== undefined)).toEqual([]);
    });

    it.each([
        ['neither', 0b1, ['Red', 'Yellow', 'Blue']],
        ['purple only', 0b1001, ['Red', 'Yellow', 'Blue', 'Purple']],
        ['white only', 0b10001, ['Red', 'Yellow', 'Blue', 'White']],
        ['both', MET, ['', 'Red', 'Yellow', 'Blue', 'White', 'Purple']],
    ])('PIKTWO-07, PIKTWO-69: on a card with another save’s results, a save that has met %s of purple and white is told of no other, nor of a sum that gives it away', (_, met, colours) => {
        const titles = rowsOf({ met, best: { paid: EACH, all: EACH } }).map(([title]) => title);
        expect(titles.filter(title => title?.endsWith('Pikmin born'))).toEqual(colours.map(c => `${c} Pikmin born`.trim()));
        expect(titles).toHaveLength(10 + colours.length);
    });

    it('PIKTWO-69: a narrow page breaks the line between the two lists, and keeps each list with its numbers', () => {
        const [row] = listsOf({ best: { paid: { 8: [133, 719] }, all: { 8: [1208] } } }).flatMap(list => list.entries);
        expect(row?.when.split(' ').map(read)).toEqual(['To pay the debt: 133, 719', '·', 'To find every treasure: 1208']);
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
