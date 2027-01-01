import { GameStateSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { keeper } from './keeper.js';
import { PIKMIN_SYMBOLS as S, SCREEN, SECTION } from './addresses.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { fakeStore } from './fixtures/fake-store.js';
import { workFlag } from './flags.js';
import { notesOf } from './guide/part-notes.js';
import { canFetch } from './next.js';
import { PARTS } from './parts.js';
import { pikminSource, pikminState, readPikminRaw } from './source.js';
import { PIKMIN_US_BUILD } from './stages.js';
import { readKept } from './store.js';

function decode(f: FakePikmin = {}): GameState {
    const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
    if (!raw) throw new Error('no read');
    const state = pikminState(raw, 1);
    GameStateSchema.parse(state);
    return state;
}

const FULL: FakePikmin = {
    parts: ['ust5'],
    onions: 0b111,
    inside: [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
    outside: [[1, 0, 0, 0], [10, 20, 30, 40], [0, 0, 5, 0]],
    works: [{ kind: 'onion' }, { kind: 'wall', at: [-10.75, 20.5], stage: 3 }, { kind: 'bridge', at: [30.5, -40.25], built: 3 }, { kind: 'box', at: [1, 2], to: [-50.5, 60.5], inPlace: true }, { kind: 'ship', at: [0, 0] }],
    seen: ['uf08'],
    lying: [{ id: 'uf08', at: [500, 0, 0], from: [300, 0, 0] }, { id: 'un04', at: [9, 9, 9], in: 'creature' }, { id: 'uf06', at: [8, 8, 8], in: 'big' }],
    left: [{ stage: 0, things: [{ kind: 'wall', at: [-7, 8], stage: 3 }] }],
    creatures: [{ kind: 4, at: [10, 0, 10] }, { kind: 9, at: [20, 0, 20] }],
    big: [{ list: 1, at: [30, 0, 30] }],
};

const guardFail = (what: string): never => {
    throw new Error(`no ${what}`);
};

const on = (state: GameState, prefix: string): string[] => Object.keys(state.flags).filter(k => k.startsWith(prefix) && state.flags[k]).sort();

describe('phase and place', () => {
    it.each([
        ['the title', { section: SECTION.titles }, 'title', 'menus'],
        ['choosing a file', { screen: SCREEN.files }, 'title', 'menus'],
        ['the opening film', { screen: SCREEN.opening }, 'cutscene', 'menus'],
        ['choosing an area', { screen: SCREEN.areas }, 'menu', 'menus'],
        ['loading, with the last area still in memory', { loading: true }, 'loading', 'menus'],
        ['the level not made yet', { map: false }, 'loading', 'menus'],
        ['no captain yet', { at: null }, 'loading', 'forest-of-hope'],
        ['play', {}, 'in_stage', 'forest-of-hope'],
        ['a film over play', { film: true }, 'cutscene', 'forest-of-hope'],
        ['the day ending', { dayEnd: true }, 'cutscene', 'forest-of-hope'],
        ['the Impact Site', { stage: 0 }, 'in_stage', 'impact-site'],
        ['the Forest Navel', { stage: 2 }, 'in_stage', 'forest-navel'],
        ['the Distant Spring', { stage: 3 }, 'in_stage', 'distant-spring'],
        ['the Final Trial', { stage: 4 }, 'in_stage', 'final-trial'],
    ] as const)('PIKMIN-01: %s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        expect(state.position !== null).toBe(locationId !== 'menus' && phase !== 'loading');
    });

    it('PIKMIN-01: while a level loads, nothing the last one left behind is followed', () => {
        const mem = fakePikminMem1({ loading: true });
        const touched = new Set<number>();
        readPikminRaw(fakePikminMemory(mem, at => (touched.add(at), false)));
        for (const left of [S.player, S.map, S.captains, S.items, S.works]) expect([...touched]).not.toContain(left);
    });

    it('PIKMIN-01: only the build whose memory was looked up is read', () => {
        expect([...pikminSource.supportedBuildIds.keys()]).toEqual([PIKMIN_US_BUILD]);
    });
});

describe('the captain', () => {
    it('PIKMIN-02: stands where the game has him, turned the way he faces', () => {
        expect(decode({ at: [-1234.5, 80, 432], facing: Math.PI / 2 }).position).toMatchObject({ x: -1234.5, y: 80, z: 432, headingDeg: expect.closeTo(90, 3) });
        expect(decode({ facing: -Math.PI / 2 }).position?.headingDeg).toBeCloseTo(270, 3);
    });

    it('PIKMIN-03: his health, of what he has when well', () => {
        expect(decode({ health: 62.5 }).counters).toMatchObject({ health: 62.5, healthMax: 100 });
        expect(decode({ health: -4 }).counters).toMatchObject({ health: 0 });
    });
});

describe('the day', () => {
    it('PIKMIN-04: which day it is, and how long is left of it as it runs', () => {
        /* an hour of the game takes 60 seconds here, and the day ends at 19 */
        expect(decode({ day: 12, hour: 17.5 }).counters).toMatchObject({ day: 12, dayLeft: 90_000 });
        expect(decode({ hour: 19.2 }).counters).toMatchObject({ dayLeft: 0 });
    });

    it('PIKMIN-04: the first day stands still, so nothing is said to be left of it', () => {
        expect(decode({ stage: 0, day: 1, firstDay: true }).counters).not.toHaveProperty('dayLeft');
        /* the mark of the first day stays set until its end; only the Impact Site stands still by it */
        expect(decode({ stage: 1, firstDay: true }).counters).toHaveProperty('dayLeft');
    });
});

describe('the Pikmin', () => {
    it('PIKMIN-05: outside, every one counts, whatever it does', () => {
        expect(decode(FULL).counters).toMatchObject({ 'field-blue': 1, 'field-red': 100, 'field-yellow': 5 });
    });

    it('PIKMIN-06: in each Onion, and how they are grown', () => {
        expect(decode(FULL).counters).toMatchObject({
            'inside-blue': 6, 'inside-blue-leaf': 1, 'inside-blue-bud': 2, 'inside-blue-flower': 3,
            'inside-red': 15, 'inside-red-leaf': 4, 'inside-red-flower': 6,
            'inside-yellow': 24, 'inside-yellow-bud': 8,
        });
    });

    it('PIKMIN-07: a colour he has not found is not named', () => {
        const { counters, flags } = decode({ ...FULL, onions: 0b010_010, outside: [[0, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0]] });
        expect(Object.keys(counters ?? {}).filter(k => /blue|yellow/.test(k))).toEqual([]);
        /* said to be missing, not left out: the Map hides an Onion's own spot by it */
        expect(flags).toMatchObject({ 'onion-red': true, 'onion-blue': false, 'onion-yellow': false });
    });
});

describe('the ship and the level', () => {
    it('PIKMIN-08: every part is known by its own id, and counted', () => {
        for (const { id } of PARTS) {
            const state = decode({ parts: [id] });
            expect(on(state, 'part-')).toEqual([`part-${id}`]);
            expect(Object.keys(state.flags).filter(k => k.startsWith('part-'))).toHaveLength(30);
            expect(state.counters).toMatchObject({ parts: 1 });
        }
        expect(decode({ parts: PARTS.map(p => p.id) }).counters).toMatchObject({ parts: 30 });
    });

    it('PIKMIN-09: walls, bridges and boxes that are dealt with, by where they stand', () => {
        expect(on(decode(FULL), 'done-1')).toEqual([workFlag(1, -10.75, 20.5), workFlag(1, 30.5, -40.25), workFlag(1, -50.5, 60.5)].sort());
    });

    it('PIKMIN-09: one half done is not', () => {
        const works = [{ kind: 'wall', at: [1, 1], stage: 2 }, { kind: 'bridge', at: [2, 2], built: 2 }, { kind: 'box', at: [3, 3], to: [4, 4], inPlace: false }] as const;
        expect(decode({ works }).flags).toMatchObject({ [workFlag(1, 1, 1)]: false, [workFlag(1, 2, 2)]: false, [workFlag(1, 4, 4)]: false });
    });

    it('PIKMIN-10: the story goes on being told while an area is chosen', () => {
        /* the parts have no names in memory there: which is which is their order */
        const state = decode({ ...FULL, screen: SCREEN.areas, parts: ['ust5', 'uf01', 'un11'] });
        expect(state.counters).toMatchObject({ day: 8, parts: 3, 'inside-red': 15 });
        expect(state.counters).not.toHaveProperty('field-red');
        expect(state.flags).toMatchObject({ 'part-ust5': true, 'part-uf01': true, 'part-un11': true, 'part-un12': false });
    });

    it('PIKMIN-10: parts in another order than ours are not read as ours', () => {
        expect(readPikminRaw(fakePikminMemory(fakePikminMem1({ ...FULL, partNames: ['ust2', 'ust1'] })))).toBeNull();
    });

    it('PIKMIN-11: the challenge has no days, parts or Onions to find', () => {
        const { counters, flags, position } = decode({ ...FULL, challenge: true });
        expect(position).not.toBeNull();
        expect(counters).toMatchObject({ 'field-red': 100 });
        expect(Object.keys(counters ?? {}).filter(k => /^(day|parts|inside.*)$/.test(k))).toEqual([]);
        expect(Object.keys(flags).filter(k => /^(part|onion)-/.test(k))).toEqual([]);
    });
});

describe('the areas he has left', () => {
    const LEFT: FakePikmin = {
        stage: 1,
        left: [
            {
                stage: 2,
                things: [
                    { kind: 'creature' }, { kind: 'wall', at: [-10, 20], stage: 3 }, { kind: 'wall', at: [-11, 21], stage: 2 }, { kind: 'grass' },
                    { kind: 'bridge', at: [30, -40], shape: 0, work: [4, 4, 4, 4, 4, 4] }, { kind: 'bridge', at: [31, -41], shape: 4, work: [...Array<number>(14).fill(4), 3.5] }, { kind: 'pebbles' }, { kind: 'big' },
                    { kind: 'box', at: [1, 1], to: [-50.5, 60.5], state: 2 }, { kind: 'box', at: [2, 2], to: [51, 61], state: 1 }, { kind: 'pellet' },
                ],
                parts: [{ id: 'uf08', at: [100, 5, 0], from: [500, 5, 0] }, { id: 'un13', at: [100, 0, 0], from: [139, 0, 0] }],
            },
            { stage: 0, things: [{ kind: 'wall', at: [5, 6], stage: 3 }] },
        ],
    };

    it('PIKMIN-31: their walls, bridges and boxes are told as he left them', () => {
        const { flags } = decode(LEFT);
        expect(Object.fromEntries(Object.entries(flags).filter(([k]) => k.startsWith('done-')))).toEqual({
            [workFlag(2, -10, 20)]: true, [workFlag(2, -11, 21)]: false,
            [workFlag(2, 30, -40)]: true, [workFlag(2, 31, -41)]: false,
            [workFlag(2, -50.5, 60.5)]: true, [workFlag(2, 51, 61)]: false,
            [workFlag(0, 5, 6)]: true,
        });
        expect(on(decode({ ...LEFT, screen: SCREEN.areas }), 'done-')).toHaveLength(4);
    });

    it('PIKMIN-31: an area is one he has been to while he is in it, and once he has left it', () => {
        expect(on(decode(LEFT), 'been-')).toEqual(['been-forest-navel', 'been-forest-of-hope', 'been-impact-site']);
        expect(decode(LEFT).flags).toMatchObject({ 'been-final-trial': false });
    });

    it('PIKMIN-31: a day that changes what is kept is read, by the same reader', () => {
        const keep = keeper();
        const flagOf = (stage: number) => {
            const raw = readPikminRaw(fakePikminMemory(fakePikminMem1({ left: [{ stage: 0, things: [{ kind: 'wall', at: [5, 6], stage }] }] })));
            if (!raw) throw new Error('no read');
            return pikminState(raw, 1, keep).flags[workFlag(0, 5, 6)];
        };
        expect([flagOf(2), flagOf(2), flagOf(3)]).toEqual([false, false, true]);
    });

    it('PIKMIN-31: one that does not end where the game says fails loud, and one out of bounds is no sample', () => {
        const { data, sizes } = fakeStore({ stage: 0, things: [{ kind: 'wall', at: [1, 1], stage: 0 }] });
        expect(() => readKept(data, { ...sizes, bytes: [sizes.bytes[0], sizes.bytes[1] - 4, 4] })).toThrow(/things .* end at/);
        const mem = fakePikminMem1({ left: [{ stage: 0 }] });
        new DataView(mem.buffer).setUint32(0x51c000 + 0x1c, 0x6c01);
        expect(readPikminRaw(fakePikminMemory(mem))).toBeNull();
    });

    it('PIKMIN-32: a part put down on the way is told, near its first spot or on the ship it is not', () => {
        expect(on(decode(LEFT), 'moved-')).toEqual(['moved-uf08']);
        expect(on(decode({ ...LEFT, parts: ['uf08'] }), 'moved-')).toEqual([]);
    });

    it('PIKMIN-32: in the area itself it is shown where it lies, by its name once seen', () => {
        const lying = [{ id: 'uf08', at: [500, 7, 0], from: [300, 7, 0] }, { id: 'un13', at: [0, 0, 20], from: [0, 0, 0] }, { id: 'uf03', at: [900, 0, 0], in: 'big' }] as const;
        const npcs = (seen: readonly string[]) => decode({ lying, seen }).npcs;
        expect(npcs([])).toMatchObject([{ id: 'uf08', label: 'Ship part', x: 500, y: 7, z: 0 }]);
        expect(npcs([])).toHaveLength(1);
        expect(npcs(['uf08'])).toMatchObject([{ label: 'Libra' }]);
        expect(on(decode({ lying }), 'moved-')).toEqual(['moved-uf08']);
    });

    it('PIKMIN-32: one a creature held is somewhere else once it is dropped, though the game takes where it fell for its first spot', () => {
        const at = [500, 0, 0] as const;
        const held = ['ust1', 'uf02', 'uf03', 'uf06', 'uf09', 'un09', 'un11', 'un12'];
        for (const { id } of PARTS) {
            const flag = held.includes(id) ? [`moved-${id}`] : [];
            expect(on(decode({ lying: [{ id, at }] }), 'moved-')).toEqual(flag);
            expect(on(decode({ stage: 1, left: [{ stage: 0, parts: [{ id, at, from: at }] }] }), 'moved-')).toEqual(flag);
            expect(on(decode({ lying: [{ id, at, in: 'creature' }] }), 'moved-')).toEqual([]);
        }
        expect(decode({ lying: [{ id: 'uf06', at }], seen: ['uf06'] }).npcs).toMatchObject([{ label: 'Geiger Counter', x: 500 }]);
    });

    it('PIKMIN-32: one put down on an earlier day is still told as moved once its area is loaded, where the game has lost its first spot', () => {
        const [at, from] = [[500, 0, 0], [300, 0, 0]] as const;
        const after = (keep: ReturnType<typeof keeper>, f: FakePikmin) => {
            const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
            if (!raw) throw new Error('no read');
            const state = pikminState(raw, 1, keep);
            return [on(state, 'moved-'), (state.npcs ?? []).map(n => n.x)];
        };
        const keep = keeper();
        const choosing: FakePikmin = { screen: SCREEN.areas, left: [{ stage: 0, parts: [{ id: 'un08', at, from }] }] };
        const landed: FakePikmin = { lying: [{ id: 'un08', at }] };
        expect(after(keep, choosing)).toEqual([['moved-un08'], []]);
        expect(after(keep, landed)).toEqual([['moved-un08'], [500]]);
        /* the day after, the store has lost it too */
        expect(after(keep, { screen: SCREEN.areas, left: [{ stage: 0, parts: [{ id: 'un08', at, from: at }] }] })).toEqual([['moved-un08'], []]);
        /* another save, where it was never moved */
        after(keep, { screen: SCREEN.files });
        expect(after(keep, landed)).toEqual([[], []]);
    });

    it('PIKMIN-33: a part is seen once the game has told him of it, or it is on the ship', () => {
        for (const { id } of PARTS) expect(on(decode({ seen: [id], parts: ['ust5'] }), 'seen-')).toEqual([...new Set([`seen-${id}`, 'seen-ust5'])].sort());
    });
});

describe('what to do next', () => {
    /* in the Forest of Hope, with red ones only unless said */
    const next = (f: FakePikmin): string[] => on(decode({ stage: 1, onions: 0b111, works: [{ kind: 'ship', at: [0, 0] }], ...f }), 'next-');
    const red = (n: number) => [[0, 0, 0, 0], [n, 0, 0, 0], [0, 0, 0, 0]] as const;
    const lying = [{ id: 'ust4', at: [900, 0, 0] }, { id: 'un01', at: [0, 0, 700] }, { id: 'uf01', at: [10, 0, 0] }] as const;

    it('PIKMIN-36: the part nearest to the ship that he has the Pikmin for, and one thing at a time', () => {
        expect(next({ lying, outside: red(40) })).toEqual(['next-un01']);
        expect(next({ lying, outside: red(40), parts: ['un01'] })).toEqual(['next-ust4']);
        /* the nearest wants yellow ones on the way, whom one in the Onion is enough for */
        expect(next({ lying, outside: red(40), inside: [[0, 0, 0], [0, 0, 0], [1, 0, 0]] })).toEqual(['next-uf01']);
    });

    it.each(['creature', 'big'] as const)('PIKMIN-36: a part a %s one holds is as near as the one that holds it', holder => {
        expect(next({ lying: [{ id: 'un01', at: [0, 0, 700] }, { id: 'ust4', at: [100, 0, 0], in: holder }], outside: red(40) })).toEqual(['next-ust4']);
    });

    it('PIKMIN-37: an area counts as open once the game lets him choose it, before he has been there', () => {
        expect(on(decode({ stage: 0, open: 0b00011 }), 'open-')).toEqual(['open-forest-of-hope', 'open-impact-site']);
        expect(on(decode({ stage: 0, open: 0b00011 }), 'been-')).toEqual(['been-impact-site']);
    });

    it('PIKMIN-36: with too few for any that is left, more Pikmin, in words of its own on the choice of areas', () => {
        /* 15 more, a blue one among them, bring one home: no part here takes fewer */
        expect(next({ lying, outside: red(5) })).toEqual(['next-grow-blue']);
        expect(next({ outside: red(5), screen: SCREEN.areas })).toEqual(['next-grow-choosing']);
        expect(next({ outside: red(5), parts: PARTS.map(p => p.id) })).toEqual([]);
    });

    it('PIKMIN-36: the areas he may choose are the ones the game has opened', () => {
        const day2 = { stage: 0, parts: ['ust5'], onions: 0b010, outside: red(25) };
        expect(next({ ...day2, open: 0b00011 })).toEqual(['next-area-forest-of-hope']);
        expect(next({ ...day2, open: 0b00011, screen: SCREEN.areas })).toEqual(['next-landing-forest-of-hope']);
        /* what is left here takes colours he hasn't found: no Onion of his would help */
        expect(next({ ...day2, open: 0b00001 })).toEqual(['next-grow']);
        expect(next({ ...day2, open: 0b00101 })).toEqual(['next-area-forest-navel']);
        expect(next({ ...day2, stage: 1, open: 0b00011 })).toEqual(['next-onion-yellow']);
    });

    it('PIKMIN-36: carriers of one colour are counted alone', () => {
        const has = (blue: number, red: number, yellow: number) => ({ blue, red, yellow });
        const part = (id: string) => notesOf(id) ?? guardFail(id);
        expect([canFetch(part('ust3'), has(39, 100, 100)), canFetch(part('ust3'), has(40, 0, 0))]).toEqual([false, true]);
        expect([canFetch(part('uf09'), has(100, 29, 0)), canFetch(part('uf09'), has(0, 30, 0))]).toEqual([false, true]);
        expect([canFetch(part('un11'), has(39, 10, 0)), canFetch(part('un11'), has(29, 10, 1))]).toEqual([false, true]);
    });
});

describe('the creatures nobody expects', () => {
    const met = (f: FakePikmin) => on(decode(f), 'met-');
    it('PIKMIN-38: one is met once his log has a page for it, today or for good', () => {
        const pages = { snagret: 38, breadbug: 45, puffstool: 32, 'long-legs': 36, emperor: 39, goolix: 40, mamuta: 41, 'smoky-progg': 30 };
        expect(met({})).toEqual([]);
        for (const [id, page] of Object.entries(pages)) for (const state of [1, 2] as const) expect(met({ pages: { [page]: state } })).toEqual([`met-${id}`]);
    });

    it('PIKMIN-38: or once he stands by one that holds a part, and it stays met until he leaves for the titles', () => {
        const by = (x: number, more: FakePikmin = {}): FakePikmin => ({ at: [0, 0, 0], lying: [{ id: 'uf09', at: [x, 0, 0], in: 'big' }], ...more });
        expect(met(by(299))).toEqual(['met-puffstool']);
        expect(met(by(301))).toEqual([]);
        expect(met({ at: [0, 0, 0], lying: [{ id: 'uf09', at: [0, 0, 0] }] })).toEqual([]);
        const keep = keeper();
        const after = (f: FakePikmin) => {
            const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
            if (!raw) throw new Error('no read');
            return on(pikminState(raw, 1, keep), 'met-');
        };
        expect([after(by(10)), after(by(900)), after({ loading: true }), after({ screen: SCREEN.areas }), after({ screen: SCREEN.files }), after(by(900))]).toEqual([['met-puffstool'], ['met-puffstool'], [], ['met-puffstool'], [], []]);
    });

    it('PIKMIN-38: or once he has seen the part it holds, or has it: Ref, the mark and the one that walks all go by this', () => {
        const at = [0, 0, 0] as const;
        for (const more of [{ parts: ['uf06'] }, { seen: ['uf06'] }] satisfies FakePikmin[]) {
            expect(met(more)).toEqual(['met-snagret']);
            expect(decode({ ...more, big: [{ list: 1, at }] }).enemies?.map(e => e.label)).toEqual(['Burrowing Snagret']);
        }
    });

    it('PIKMIN-38: the reader the daemon runs keeps them too', () => {
        let mem = fakePikminMem1({ at: [0, 0, 0], lying: [{ id: 'uf03', at: [9, 0, 0], in: 'big' }] });
        const session = pikminSource.createSession({ ...fakePikminMemory(mem), read: (at, bytes) => fakePikminMemory(mem).read(at, bytes) });
        session?.poll();
        mem = fakePikminMem1({ at: [0, 0, 0] });
        expect(session?.poll()?.flags['met-long-legs']).toBe(true);
    });
});

describe('the creatures of the area', () => {
    const live = (f: FakePikmin) => (decode(f).enemies ?? []).map(({ label, x, y, z, health, notes, boss }) => ({ label, at: [x, y, z], health, notes, boss }));

    it('PIKMIN-44: each stands where the game has it, with what is left of it and what it has when well', () => {
        expect(live({ creatures: [{ kind: 4, at: [10, 20, -30], left: 61.4 }, { kind: 15, at: [1, 2, 3] }] })).toEqual([
            { label: 'Spotty Bulborb', at: [10, 20, -30], health: { left: 61, full: 104 }, notes: 'spotty_bulborb' },
            { label: 'Fiery Blowhog', at: [1, 2, 3], health: { left: 115, full: 115 }, notes: 'fiery_blowhog' },
        ]);
    });

    it('PIKMIN-44: two that share a page go by their own names', () => {
        expect(live({ creatures: [0, 33, 18, 19].map(kind => ({ kind, at: [0, 0, 0] })) }).map(e => [e.label, e.notes])).toEqual([
            ['Yellow Wollywog', 'yellow_wollywog'], ['Wollywog', 'wollywog'], ['Female Sheargrub', 'female_sheargrub'], ['Male Sheargrub', 'male_sheargrub'],
        ]);
    });

    it('PIKMIN-44: one that is gone, one still in the ground and what is no creature are left out', () => {
        const at = [0, 0, 0] as const;
        /* a pellet flower, a jet of fire, a clamclamp's pearl, the great egg */
        const others = [7, 23, 13, 21].map(kind => ({ kind, at }));
        expect(live({ creatures: [...others, { kind: 4, at, gone: true }, { kind: 20, at, buried: true }] })).toEqual([]);
        expect(live({ big: [{ list: 5, at }, { list: 11, at }, { list: 4, at, hidden: true }, { list: 1, at, dead: true }] })).toEqual([]);
    });

    it('PIKMIN-44: a snagret is left out while it is under the ground, for the game says it is alive and there all the same', () => {
        const at = [0, 0, 0] as const;
        expect(live({ big: [{ list: 1, at, under: true }, { list: 9, at, under: true }] })).toEqual([]);
        expect(live({ big: [{ list: 1, at }, { list: 9, at }, { list: 2, at }, { list: 3, at }] })).toHaveLength(4);
    });

    it('PIKMIN-44: a list with more room than the game makes is a bad read, not an area without creatures', () => {
        expect(readPikminRaw(fakePikminMemory(fakePikminMem1({ room: 81 })))).toBeNull();
        expect(readPikminRaw(fakePikminMemory(fakePikminMem1({ room: 80 })))).not.toBeNull();
    });

    it('PIKMIN-44: one with no life gauge in the game has no health here', () => {
        expect(live({ creatures: [{ kind: 10, at: [0, 0, 0], noGauge: true }], big: [{ list: 4, at: [0, 0, 0], left: 50000, full: 50000 }] }).map(e => [e.label, e.health])).toEqual([['Pearly Clamclamp', undefined], ['Iridescent Flint Beetle', undefined]]);
    });

    it('PIKMIN-45: a surprise is "?" until he has met it, and a boss from then on', () => {
        const big: FakePikmin = { creatures: [{ kind: 9, at: [900, 0, 900] }], big: [{ list: 1, at: [5, 6, 7], left: 120, full: 480 }] };
        expect(live(big).map(e => [e.label, e.notes, e.boss])).toEqual([['?', undefined, true], ['?', undefined, true]]);
        expect(live({ ...big, pages: { 38: 1 } })).toEqual([
            { label: '?', at: [900, 0, 900], health: { left: 109, full: 109 }, boss: true },
            { label: 'Burrowing Snagret', at: [5, 6, 7], health: { left: 120, full: 480 }, notes: 'burrowing_snagret', boss: true },
        ]);
    });

    it('PIKMIN-44: read in a few large reads where the core can, for the game moves on while he reads', () => {
        const mem = fakePikminMem1({ creatures: Array.from({ length: 40 }, (_, i) => ({ kind: i % 5 === 0 ? 4 : 3, at: [i, 0, 0] })) });
        const single = fakePikminMemory(mem);
        const count = (many: boolean) => {
            let reads = 0;
            const read = (at: bigint, n: number) => (reads++, single.read(at, n));
            const raw = readPikminRaw({ ...single, read, ...(many ? { readMany: (ats: readonly bigint[], n: number) => (reads++, ats.map(at => single.read(at, n))) } : {}) });
            expect(raw?.area?.creatures).toHaveLength(40);
            return reads;
        };
        expect(count(false) - count(true)).toBeGreaterThan(35);
    });
});

describe('a read that fails', () => {
    it('PIKMIN-12: drops the whole sample, whichever it is', () => {
        const mem = fakePikminMem1(FULL);
        const read = new Set<number>();
        readPikminRaw(fakePikminMemory(mem, at => (read.add(at), false)));
        expect(read.size).toBeGreaterThan(60);
        const kept = [...read].filter(one => readPikminRaw(fakePikminMemory(mem, at => at === one)) !== null);
        expect(kept).toEqual([]);
    });

    it('PIKMIN-12: so does a ship with another number of parts, or a list that never ends', () => {
        expect(readPikminRaw(fakePikminMemory(fakePikminMem1({ partCount: 29 })))).toBeNull();
        const mem = fakePikminMem1(FULL);
        /* the first link leads back to itself */
        const v = new DataView(mem.buffer);
        const first = v.getUint32(0x511038);
        v.setUint32(first - 0x80000000 + 0xc, first);
        expect(readPikminRaw(fakePikminMemory(mem))).toBeNull();
    });
});
