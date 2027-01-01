import { GameStateSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PIKMIN2_SYMBOLS as S, STATE } from './addresses.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { readPikmin2Raw } from './read.js';
import { keeper, pikmin2Source, pikmin2State } from './source.js';
import { AREAS, PIKMIN2_US_BUILD } from './stages.js';
import { GROUND_TREASURES } from './treasures.js';

function decode(f: FakePikmin2 = {}): GameState {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('no read');
    const state = pikmin2State(raw, 1);
    GameStateSchema.parse(state);
    return state;
}

const FULL: FakePikmin2 = {
    captains: [{ at: [1, 2, 3] }, { at: [4, 5, 6], health: 50 }],
    pokos: 1234,
    onions: 0b111,
    met: 0b11111,
    treasures: [['treasure', 47], ['kit', 11]],
    pod: [['treasure', 3]],
    areas: [{ open: true, visited: true, ground: 2, caves: [[1, 3], [2, 5], [0, 0]] }, { open: true, visited: true }, {}, {}],
    inside: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15]],
    alive: [1, 2, 3, 4, 5, 6],
    seeds: [10, 20, 30, 40, 50, 0],
    sprays: [{ count: 3, berries: 7 }, { count: 2, berries: 9 }],
    left: [{ course: 2, things: [{ kind: 'gate', at: [1, 2], come: 3 }] }, { course: 3, things: [{ kind: 'clog', at: [3, 4], come: 1 }] }],
    here: [{ kind: 'gate', at: [5, 6] }, { kind: 'bridge', at: [7, 8] }, { kind: 'bag', at: [9, 10] }, { kind: 'clog', at: [11, 12] }],
    best: { paid: { 0: [12, 30] }, all: { 0: [40] } },
    live: [{ kind: 2, at: [1, 2, 3] }, { kind: 101, at: [4, 5, 6] }, { kind: 9, noGauge: true }],
};

const on = (state: GameState, prefix: string): string[] => Object.keys(state.flags).filter(k => k.startsWith(prefix) && state.flags[k]).sort();

describe('phase and place', () => {
    it.each([
        ['before anything is made', { made: false }, 'title', 'menus'],
        ['the titles', { titles: true }, 'title', 'menus'],
        ['a battle or the challenge', { other: true }, 'title', 'menus'],
        ['choosing a file', { state: STATE.file }, 'title', 'menus'],
        ['choosing an area', { state: STATE.select }, 'menu', 'menus'],
        ['the day’s sums', { state: STATE.areaResult }, 'menu', 'menus'],
        ['a cave’s sums', { state: STATE.caveResult }, 'menu', 'menus'],
        ['the log', { state: STATE.log }, 'menu', 'menus'],
        ['loading, with the last area still in memory', { state: STATE.load }, 'loading', 'menus'],
        ['the area not made yet', { map: false }, 'loading', 'menus'],
        ['no captain yet', { captains: [] }, 'loading', 'awakening-wood'],
        ['the day ending', { state: STATE.dayEnd }, 'cutscene', 'menus'],
        ['play', {}, 'in_stage', 'awakening-wood'],
        ['a film over play', { film: true }, 'cutscene', 'awakening-wood'],
        ['the Valley of Repose', { course: 0 }, 'in_stage', 'valley-of-repose'],
        ['the Perplexing Pool', { course: 2 }, 'in_stage', 'perplexing-pool'],
        ['the Wistful Wild', { course: 3 }, 'in_stage', 'wistful-wild'],
        ['a cave', { cave: ['f_02', 2] }, 'in_stage', 'white-flower-garden'],
        ['a cave of another area than he is in', { cave: ['t_01', 0] }, 'loading', 'menus'],
    ] as const)('PIKTWO-01: %s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        expect(state.position !== null).toBe(AREAS.some(a => a.id === locationId) && phase !== 'loading');
    });

    it('PIKTWO-01: while an area loads, nothing the last one left behind is followed', () => {
        const touched = new Set<number>();
        readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ state: STATE.load }), at => (touched.add(at), false)));
        expect(touched.size).toBeGreaterThan(0);
        for (const left of [S.play, S.map, S.captains]) expect([...touched]).not.toContain(left);
    });

    it('PIKTWO-01: only the build whose memory was looked up is read', () => {
        expect([...pikmin2Source.supportedBuildIds.keys()]).toEqual([PIKMIN2_US_BUILD]);
    });

    it('PIKTWO-02: down a cave he is on no map, for its floors are put together anew each time; which floor he is on is told', () => {
        const state = decode({ cave: ['f_02', 2], pod: [['treasure', 1], ['kit', 2]] });
        expect(state).toMatchObject({ position: null, locationId: 'white-flower-garden', counters: { sublevel: 3, pod: 2 } });
        /* the day's clock stands still there */
        expect(state.counters).not.toHaveProperty('dayLeft');
        expect(state.npcs).toBeUndefined();
    });
});

describe('the captains', () => {
    const two = [{ at: [1, 2, 3], facing: Math.PI / 2, health: 100 }, { at: [4, 5, 6], facing: -Math.PI / 2, health: 50 }] as const;

    it('PIKTWO-03: the one the pad is on is him, turned the way he faces; the other is someone to find', () => {
        expect(decode({ captains: two })).toMatchObject({ position: { x: 1, y: 2, z: 3, headingDeg: expect.closeTo(90, 3) }, npcs: [{ label: 'Louie', x: 4, y: 5, z: 6 }] });
        expect(decode({ captains: two, played: 1 })).toMatchObject({ position: { x: 4, y: 5, z: 6, headingDeg: expect.closeTo(270, 3) }, npcs: [{ label: 'Olimar', x: 1, y: 2, z: 3 }] });
        /* the pad is on neither: the first, as the game's own screens begin */
        expect(decode({ captains: two, played: 5 })).toMatchObject({ position: { x: 1 } });
        expect(decode({ captains: two.slice(0, 1) }).npcs).toEqual([]);
    });

    it('PIKTWO-03: once the debt is paid the other one is the president', () => {
        expect(decode({ captains: two, debtPaid: true }).npcs).toMatchObject([{ label: 'The president' }]);
    });

    it('PIKTWO-04: each one’s health is a share of what he has when well', () => {
        expect(decode({ captains: two }).counters).toMatchObject({ health: 100, healthMax: 200, partner: 50 });
        expect(decode({ captains: two, played: 1 }).counters).toMatchObject({ health: 50, partner: 100 });
        expect(decode({ captains: [{ health: -3 }] }).counters).toMatchObject({ health: 0 });
    });
});

describe('the story', () => {
    it('PIKTWO-05: which day it is, and how long is left of it as it runs', () => {
        /* 1200 seconds make 24 hours, and it is six hours to the end */
        expect(decode({ day: 12, hour: 13 }).counters).toMatchObject({ day: 12, dayLeft: 300_000 });
        expect(decode({ hour: 20 }).counters).toMatchObject({ dayLeft: 0 });
    });

    it('PIKTWO-06: the Pikmin outside with those in the ground, and those in the Onions and the ship by how they are grown', () => {
        const { counters } = decode(FULL);
        expect(counters).toMatchObject({ 'field-blue': 11, 'field-red': 22, 'field-yellow': 33, 'field-purple': 44, 'field-white': 55, 'field-bulbmin': 6 });
        expect(counters).toMatchObject({ 'inside-red': 15, 'inside-red-leaf': 4, 'inside-red-bud': 5, 'inside-red-flower': 6, 'inside-white': 42 });
        expect(decode({}).counters).toMatchObject({ 'field-bulbmin': 0 });
    });

    it('PIKTWO-07: a colour he has not met is not named', () => {
        const state = decode({ met: 0b01010, inside: FULL.inside, alive: FULL.alive });
        expect(on(state, 'met-')).toEqual(['met-purple', 'met-red']);
        expect(state.flags['met-white']).toBe(false);
        expect(Object.keys(state.counters ?? {}).filter(k => /^(?:field|inside)-(?:blue|yellow|white)/.test(k))).toEqual([]);
    });

    it('PIKTWO-08: a treasure is his once the ship has it, not when it has only been seen; and each is known by its list and place', () => {
        const state = decode({ treasures: [['treasure', 47], ['kit', 11], ['treasure', 3]], seen: [['treasure', 157], ['treasure', 11]] });
        expect(state.counters).toMatchObject({ treasures: 3 });
        expect(on(state, 'got-')).toEqual(['got-kit-11', 'got-treasure-47']);
        expect(Object.keys(state.flags).filter(k => k.startsWith('got-'))).toHaveLength(GROUND_TREASURES.length);
    });

    it('PIKTWO-09: Pokos, and what is left of the debt until it is paid', () => {
        expect(decode({ pokos: 1234 }).counters).toMatchObject({ pokos: 1234, debt: 8766 });
        expect(decode({ pokos: 12_000 }).counters).toMatchObject({ debt: 0 });
        expect(decode({ pokos: 12_000, debtPaid: true }).counters).not.toHaveProperty('debt');
    });

    it('PIKTWO-10: which areas are open and visited, and the treasures found above ground and down each cave', () => {
        const state = decode({ ...FULL, areas: [{ open: true, visited: true, ground: 2, caves: [[1, 3], [2, 5]] }, { open: true, caves: [] }], spareCave: true });
        expect(on(state, 'open-')).toEqual(['open-awakening-wood', 'open-valley-of-repose']);
        expect(on(state, 'been-')).toEqual(['been-emergence-cave', 'been-subterranean-complex', 'been-valley-of-repose']);
        expect(state.flags['been-frontier-cavern']).toBe(false);
        expect(state.counters).toMatchObject({ 'ground-valley-of-repose': 2, 'cave-emergence-cave': 3, 'cave-subterranean-complex': 5, 'cave-frontier-cavern': 0 });
    });

    it('PIKTWO-11: a spray and its berries are told once the ship makes it', () => {
        const state = decode({ sprays: [{ count: 3, berries: 7 }, { made: false, count: 2, berries: 9 }] });
        expect(state.flags).toMatchObject({ 'makes-spicy': true, 'makes-bitter': false });
        expect(state.counters).toMatchObject({ 'spray-spicy': 3, 'berries-spicy': 7 });
        expect(Object.keys(state.counters ?? {}).filter(k => k.endsWith('bitter'))).toEqual([]);
    });

    it('PIKTWO-12: day, treasures and Pikmin stay known while an area is chosen; a battle and the challenge tell nothing of the story', () => {
        expect(decode({ ...FULL, state: STATE.select }).counters).toMatchObject({ day: 8, treasures: 2, 'inside-red': 15 });
        for (const f of [{ other: true }, { mode: 1 }]) expect(decode({ ...FULL, ...f })).toMatchObject({ flags: {} });
    });
});

describe('gates, bridges, paper bags and clogs', () => {
    const works = (state: GameState) => Object.fromEntries(Object.entries(state.flags).filter(([k]) => k.startsWith('done-')));
    const doneIn = (area: string, x: number, z: number): string => `done-${area}_${x}_${z}`;

    it.each([
        ['a gate', { kind: 'gate', come: 4 }, { kind: 'gate', come: 5 }],
        ['an electric gate', { kind: 'electricGate', come: 4 }, { kind: 'electricGate', come: 5 }],
        ['a bridge', { kind: 'bridge', come: 4 }, { kind: 'bridge', come: 5 }],
        ['a paper bag', { kind: 'bag' }, { kind: 'bag', come: 1 }],
        ['a clog', { kind: 'clog' }, { kind: 'clog', without: 'dead' }],
        ['one the area has yet to make', { kind: 'clog', without: 'unmade' }, { kind: 'gate', without: 'dead' }],
    ] as const)('PIKTWO-29: %s where he is, before and after', (_, before, after) => {
        const at = [-12.75, 30.5] as const;
        expect(works(decode({ here: [{ ...before, at }] }))).toEqual({ [doneIn('awakening-wood', -12, 30)]: false });
        expect(works(decode({ here: [{ ...after, at }] }))).toEqual({ [doneIn('awakening-wood', -12, 30)]: true });
    });

    it('PIKTWO-29: what goes up and down again, what is no work and what the game keeps nothing of say nothing', () => {
        const at = [1, 2] as const;
        expect(works(decode({ here: [{ kind: 'bag', seesaw: true, come: 1, at }, { kind: 'rock', at }, { kind: 'creature', at }, { kind: 'gate', come: 5, unkept: true, at }] }))).toEqual({});
        expect(works(decode({ store: false }))).toEqual({});
    });

    it('PIKTWO-29: each area he has left is told of too, each by its own name, down a cave and while an area is chosen', () => {
        const [left, here] = [{ [doneIn('perplexing-pool', 1, 2)]: true, [doneIn('wistful-wild', 3, 4)]: false }, [[5, 6], [7, 8], [9, 10], [11, 12]].map(([x = 0, z = 0]) => doneIn('awakening-wood', x, z))];
        expect(works(decode(FULL))).toEqual({ ...left, ...Object.fromEntries(here.map(k => [k, false])) });
        expect(works(decode({ ...FULL, state: STATE.select }))).toEqual(left);
        expect(works(decode({ ...FULL, course: 0, cave: ['t_01', 0] }))).toEqual(left);
    });

    it('PIKTWO-29: the reader Mabel runs tells them too, and an area half written drops the sample', () => {
        const left = [{ course: 2, things: [{ kind: 'gate' as const, at: [1, 2] as const, come: 3 }] }];
        const poll = (leftFrom: number) => pikmin2Source.createSession(fakePikmin2Memory(fakePikmin2Mem1({ left, leftFrom })))?.poll();
        expect(poll(0x9f00)?.flags).toMatchObject({ [doneIn('perplexing-pool', 1, 2)]: true });
        expect(poll(0x9ff0)).toBeNull();
    });

    it('PIKTWO-29: a day that changes what is kept is read, by the same reader', () => {
        const keep = keeper();
        const after = (come: number) => {
            const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ left: [{ course: 2, things: [{ kind: 'gate', at: [1, 2], come }] }] })));
            if (!raw) throw new Error('no read');
            return works(pikmin2State(raw, 1, keep));
        };
        expect([after(0), after(0), after(3)].map(w => Object.values(w))).toEqual([[false], [false], [true]]);
    });
});

describe('a read that fails', () => {
    it.each([['above ground', FULL], ['down a cave', { ...FULL, course: 0, cave: ['t_01', 0] }]] as const)('PIKTWO-13: any one of them drops the whole sample, %s', (_, f) => {
        const mem = fakePikmin2Mem1(f);
        const read = new Set<number>();
        readPikmin2Raw(fakePikmin2Memory(mem, at => (read.add(at), false)));
        expect(read.size).toBeGreaterThan(100);
        const survived = [...read].filter(bad => readPikmin2Raw(fakePikmin2Memory(mem, at => at === bad)) !== null);
        expect(survived).toEqual([]);
    });

    it('PIKTWO-13: a list of another length than the game’s own is no list', () => {
        expect(readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1({ listed: 187 })))).toBeNull();
    });
});
