import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { STATE } from './addresses.js';
import { LEVEL_SET, LEVELS } from './challenge.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { PINK_COUNTER } from './flags.js';
import { CHALLENGE_SECTION } from './guide/challenge-rows.js';
import { catalogue } from './pack.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2Source } from './source.js';

const sessionOn = (mem: Uint8Array) => pikmin2Source.createSession(fakePikmin2Memory(mem));
const stateOf = (f: FakePikmin2): GameState => {
    const state = sessionOn(fakePikmin2Mem1(f))?.poll();
    if (!state) throw new Error('no read');
    return state;
};
const holds = (c: Condition | undefined, s: GameState): boolean => c !== undefined && evaluate(c, s) === 'met';
const rowsOf = (s: GameState) => catalogue.missions.filter(m => m.section === CHALLENGE_SECTION && holds(m.when, s)).map(m => [m.title, holds(m.done, s)]);
const flowersOf = (s: GameState) => (catalogue.collectibles.find(c => c.id === 'pink-flowers')?.entries ?? []).filter(e => holds(e.when, s)).map(e => [e.name, holds(e.collectedBy, s)]);

const [OPEN, CLEARED, PINK] = [0b1, 0b11, 0b111];
/* what the game has already said of a level, which says nothing of the level itself */
const TOLD = 0b111000;

describe('Challenge Mode', () => {
    it('PIKTWO-72: each level the game has opened has its row, ticked once it is cleared, and its pink flower', () => {
        const s = stateOf({ levels: [PINK, CLEARED, OPEN | TOLD, OPEN, OPEN, OPEN, OPEN] });
        expect(rowsOf(s)).toEqual([['Explorer’s Cave', true], ['Novice Training', true], ['Lost Toy Box', false], ['Creator’s Garden', false], ['Green Hole', false], ['Hot House', false], ['Brawny Abyss', false]]);
        expect(flowersOf(s)).toEqual([['Explorer’s Cave', true], ['Novice Training', false], ['Lost Toy Box', false], ['Creator’s Garden', false], ['Green Hole', false], ['Hot House', false], ['Brawny Abyss', false]]);
    });

    it('PIKTWO-72: Inventory counts the pink flowers, and doesn’t before the card has the mode', () => {
        const pink = (f: FakePikmin2) => stateOf(f).counters?.[PINK_COUNTER];
        expect([pink({ levels: [PINK, CLEARED, PINK, OPEN] }), pink({ levels: [OPEN] }), pink({})]).toEqual([2, 0, undefined]);
    });

    it('PIKTWO-72: each level has its own marks, the last one too', () => {
        for (const level of LEVELS.keys()) {
            const s = stateOf({ levels: LEVELS.map((_, i) => (i === level ? PINK : 0)) });
            expect([rowsOf(s), flowersOf(s)]).toEqual([[[LEVELS[level], true]], [[LEVELS[level], true]]]);
        }
    });

    it('PIKTWO-72: none of it before the card has Challenge Mode, though the game keeps five levels open', () => {
        expect([rowsOf(stateOf({})), flowersOf(stateOf({}))]).toEqual([[], []]);
    });

    it('PIKTWO-72: a closed level is not named at any spoiler level: it waits like what he has not met', () => {
        const later = [...catalogue.missions.filter(m => m.section === CHALLENGE_SECTION), ...(catalogue.collectibles.find(c => c.id === 'pink-flowers')?.entries ?? [])];
        expect(later).toHaveLength(LEVELS.length * 2);
        for (const row of later) expect(holds(row.revealWhen, stateOf({ levels: [] }))).toBe(false);
    });

    it('PIKTWO-72: read with the best results, kept while he plays, and read again once an area is chosen', () => {
        const mem = fakePikmin2Mem1({ levels: [OPEN] });
        const session = sessionOn(mem);
        const first = () => session?.poll()?.flagSets?.[LEVEL_SET]?.[0];
        expect(first()).toBe(OPEN);
        mem.set(fakePikmin2Mem1({ levels: [PINK] }));
        expect(first()).toBe(OPEN);
        mem.set(fakePikmin2Mem1({ state: STATE.select, levels: [PINK] }));
        expect(first()).toBe(PINK);
        mem.set(fakePikmin2Mem1({ levels: [PINK] }));
        expect(first()).toBe(PINK);
    });

    it.each([['the titles', { titles: true }], ['Challenge Mode', { other: true }], ['the choice of files', { state: STATE.file }]] as const)('PIKTWO-72: read again when he comes back to a cave by way of %s, where he may have played a level', (_, away) => {
        const mem = fakePikmin2Mem1({ levels: [OPEN] });
        const session = sessionOn(mem);
        const first = () => session?.poll()?.flagSets?.[LEVEL_SET]?.[0];
        expect(first()).toBe(OPEN);
        mem.set(fakePikmin2Mem1(away));
        expect(first()).toBeUndefined();
        mem.set(fakePikmin2Mem1({ course: 0, cave: ['t_01', 0], levels: [PINK] }));
        expect(first()).toBe(PINK);
    });

    it('PIKTWO-13: a mode with another number of levels is not read', () => {
        expect(readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ levels: [OPEN], levelCount: 31 })))).toBeNull();
    });
});
