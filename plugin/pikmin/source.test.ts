import { GameStateSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PIKMIN_SYMBOLS as S, SCREEN, SECTION } from './addresses.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { workFlag } from './flags.js';
import { PARTS } from './parts.js';
import { pikminSource, pikminState, readPikminRaw } from './source.js';
import { PIKMIN_US_BUILD } from './stages.js';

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
    works: [{ kind: 'onion' }, { kind: 'wall', at: [-10.75, 20.5], stage: 3 }, { kind: 'bridge', at: [30.5, -40.25], built: 3 }, { kind: 'box', at: [1, 2], to: [-50.5, 60.5], inPlace: true }],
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
        expect(on(decode(FULL), 'done-')).toEqual([workFlag(1, -10.75, 20.5), workFlag(1, 30.5, -40.25), workFlag(1, -50.5, 60.5)].sort());
    });

    it('PIKMIN-09: one half done is not', () => {
        const works = [{ kind: 'wall', at: [1, 1], stage: 2 }, { kind: 'bridge', at: [2, 2], built: 2 }, { kind: 'box', at: [3, 3], to: [4, 4], inPlace: false }] as const;
        expect(decode({ works }).flags).toMatchObject({ [workFlag(1, 1, 1)]: false, [workFlag(1, 2, 2)]: false, [workFlag(1, 4, 4)]: false });
    });

    it('PIKMIN-10: the story goes on being told while an area is chosen', () => {
        const state = decode({ ...FULL, screen: SCREEN.areas });
        expect(state.counters).toMatchObject({ day: 8, parts: 1, 'inside-red': 15 });
        expect(state.counters).not.toHaveProperty('field-red');
        expect(state.flags).toMatchObject({ 'part-ust5': true });
    });

    it('PIKMIN-11: the challenge has no days, parts or Onions to find', () => {
        const { counters, flags, position } = decode({ ...FULL, challenge: true });
        expect(position).not.toBeNull();
        expect(counters).toMatchObject({ 'field-red': 100 });
        expect(Object.keys(counters ?? {}).filter(k => /^(day|parts|inside.*)$/.test(k))).toEqual([]);
        expect(Object.keys(flags).filter(k => /^(part|onion)-/.test(k))).toEqual([]);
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
