import { collectibleRowStatus, createEvaluationContext, evaluate, getMissionStatus, namesMatcher, unseenNames, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { fakeRe4Mem1, fakeRe4Memory, type FakeRe4 } from '../fixtures/fake-re4.js';
import { FOES } from '../foes.js';
import { RE4_SETS, RE4_TREASURES } from '../items.js';
import { catalogue } from '../pack.js';
import { ROOMS } from '../rooms.js';
import { re4State, readRe4Raw } from '../source.js';
import { enemyFacts } from './enemies.js';
import { TREASURE_LISTS } from './treasures.js';

/* the game has a record of every room from the start */
const stateOf = (f: FakeRe4): GameState => {
    const rooms = ROOMS.map(({ no }) => f.rooms?.find(r => r.room === no) ?? { room: no, entered: 0 });
    const raw = readRe4Raw(fakeRe4Memory(fakeRe4Mem1({ ...f, rooms })));
    if (!raw) throw new Error('no read');
    return re4State(raw, 1);
};
const entered = (...rooms: number[]) => rooms.map(room => ({ room, entered: 0x80 }));
const holding = (...nos: number[]) => nos.map(no => ({ no, count: 1 }));
const holdsFor = (state: GameState) => (c: Parameters<typeof evaluate>[0] | undefined) => c === undefined || evaluate(c, state, createEvaluationContext(catalogue, state)) === 'met';

describe('REFOUR-22: the Inventory', () => {
    const slots = (grid: string, state: GameState): string[] => catalogue.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' && l.id === grid ? l.slots.flatMap(s => (typeof s === 'object' && 'when' in s && holdsFor(state)(s.when) ? [s.id] : [])) : []));

    it('draws what is held and nothing of what isn’t', () => {
        const state = stateOf({ held: holding(0x2c, 0x3b, 0x5e) });
        expect([slots('weapons', state), slots('keys', state), slots('treasures', state)]).toEqual([['shotgun'], ['insignia-key'], ['beerstein']]);
        expect(slots('keys', stateOf({}))).toEqual([]);
    });

    it('tells of every slot’s use', () => {
        const told = new Map((catalogue.itemGuide ?? []).map(e => [e.item, e.summary]));
        for (const { id } of catalogue.items) expect(told.get(id) ?? `nothing of ${id}`).toMatch(/\.$/);
    });

    it('says what a stone fits, and that a whole treasure is to be sold', () => {
        const about = (id: string) => catalogue.itemGuide?.find(e => e.item === id)?.summary;
        expect(about('green-catseye')).toContain('Beerstein');
        expect(about('beerstein-w-g-r-y')).toContain('sell it');
        expect(about('salazar-family-crown')).toContain('sell it');
        expect(about('beerstein-w-g')).toContain('still takes the Red Catseye and the Yellow Catseye.');
        expect(about('elegant-mask-w-g-r')).toContain('still takes the Purple Gem.');
        expect(about('golden-lynx')).toContain('the Green Stone of Judgment, the Red Stone of Faith and the Blue Stone of Treason.');
        expect(about('crown-with-jewels')).toContain('still takes the Royal Insignia.');
        expect(about('crown-with-an-insignia')).toContain('still takes the Crown Jewel.');
        expect(about('spinel')).toContain('sell every one');
    });

    it('has the numbers of each made treasure’s stages in the game’s order: singles, pairs, whole', () => {
        for (const { fitted } of RE4_SETS.filter(s => s.stones.length === 3)) expect(fitted.map(([, name]) => name.replace(/[^,]/g, '').length)).toEqual([0, 0, 0, 1, 1, 1, 2]);
        expect(new Set(RE4_TREASURES.flatMap(t => t.nos)).size).toBe(RE4_TREASURES.length);
    });
});

describe('REFOUR-22: the lists', () => {
    const entries = catalogue.collectibles.flatMap(s => (s.entries ?? []).map(e => ({ set: s.id, ...e })));

    it('count what the page’s counts do, by the same marks', () => {
        const state = stateOf({ taken: Array(32).fill(255), rooms: [0x103, 0x108].map(room => ({ room, furniture: Array(64).fill(255) })) });
        for (const set of catalogue.collectibles) {
            expect(set.entries?.filter(e => collectibleRowStatus(e, state) === 'collected')).toHaveLength(set.entries?.length ?? -1);
            expect(state.counters?.[set.counter ?? '']).toBe(set.entries?.length);
            expect(catalogue.counters.find(c => c.id === set.counter)?.max).toBe(set.entries?.length);
        }
    });

    it('have each mark once', () => {
        const flags = TREASURE_LISTS.flatMap(l => l.treasures.map(t => t.flag));
        expect(new Set(flags).size).toBe(flags.length);
        expect(new Set(entries.map(e => e.id)).size).toBe(entries.length);
    });

    it('say where a treasure is in a line, and wait for its room', () => {
        for (const e of entries.filter(x => x.set !== 'medallions')) {
            expect(e.where).toMatch(/\.$/);
            expect(e.revealWhen).toBeDefined();
        }
    });
});

describe('REFOUR-24: what can be left undone', () => {
    const status = (id: string, f: FakeRe4) => {
        const state = stateOf(f);
        const mission = catalogue.missions.find(m => m.id === id);
        if (!mission) throw new Error(`no ${id}`);
        const holds = holdsFor(state);
        return { shown: holds(mission.when) && holds(mission.revealWhen), status: getMissionStatus(mission, state, createEvaluationContext(catalogue, state)) };
    };
    const beaten = (list: number, entry: number): number[] => Array.from({ length: 256 }, (_, i) => (i === list * 32 + (entry >> 3) ? 0x80 >> (entry & 7) : 0));
    const every = [0x103, 0x108].map(room => ({ room, entered: 0x80, furniture: Array(64).fill(255) }));

    it.each([
        ['medallions', 'before the farm', {}, false],
        ['medallions', 'at the farm', { rooms: entered(0x103) }, true],
        ['medallions', 'once the village is shut', { rooms: entered(0x103, 0x200) }, false],
        ['medallions', 'done, and the village shut', { rooms: [...every, ...entered(0x200)] }, true],
        ['graveyard-dial', 'at the church by night', { rooms: entered(0x118) }, true],
        ['both-paths', 'on one of them', { rooms: entered(0x11d) }, true],
        ['both-paths', 'one taken, its last door open', { rooms: entered(0x11d, 0x10f), doors: [0, 0b0000_0001] }, true],
        ['both-paths', 'one taken, in the castle', { rooms: entered(0x11d, 0x200) }, false],
        ['beat-path-gigante', 'on the other path', { rooms: entered(0x11d) }, false],
        ['beat-path-gigante', 'on its path', { rooms: entered(0x11e) }, true],
        ['beat-path-gigante', 'left alone, in the castle', { rooms: entered(0x11e, 0x200) }, false],
        ['beat-bella-sisters', 'on their path', { rooms: entered(0x11d) }, true],
        ['beat-verdugo', 'in the drains', { chapter: 10, rooms: entered(0x221) }, true],
        ['beat-verdugo', 'left behind', { chapter: 11, rooms: entered(0x221) }, false],
        ['beat-verdugo', 'beaten, chapters on', { chapter: 15, rooms: entered(0x221), beaten: beaten(5, 140) }, true],
        ['locked-house', 'before Ashley is back', { chapter: 9, rooms: entered(0x20a) }, false],
        ['locked-house', 'in chapter 4-1', { chapter: 10, rooms: entered(0x20a) }, true],
        ['locked-house', 'past the way back', { chapter: 10, rooms: entered(0x20a, 0x214) }, false],
    ] as const)('%s, %s', (id, _, f, shown) => {
        expect(status(id, f).shown).toBe(shown);
    });

    it('a fight is named by its place, not by who waits there', () => {
        const said = catalogue.missions.filter(m => m.id.startsWith('beat-')).map(m => `${m.title} ${m.detail}`);
        expect(said).toHaveLength(3);
        for (const { name } of FOES) for (const text of said) expect(text).not.toContain(name);
    });

    it('is done by the game’s own marks', () => {
        expect(status('medallions', { rooms: every }).status).toBe('done');
        expect(status('graveyard-dial', { rooms: entered(0x108), taken: [0b0100_0000] }).status).toBe('done');
        expect(status('graveyard-dial', { rooms: entered(0x108) }).status).not.toBe('done');
        expect(status('both-paths', { rooms: entered(0x11d, 0x11e) }).status).toBe('done');
        expect(status('beat-verdugo', { rooms: entered(0x221), beaten: beaten(5, 140) }).status).toBe('done');
        expect(status('beat-verdugo', { rooms: entered(0x221), beaten: beaten(5, 141) }).status).not.toBe('done');
        expect(status('locked-house', { chapter: 10, taken: [0, 0, 0, 0, 0, 0b0010_0000] }).status).toBe('done');
    });

    it.each([
        ['the village', { rooms: entered(0x103, 0x113) }, ['medallions', 'treasures-village', 'treasures-castle', 'treasures-island']],
        ['the castle', { rooms: entered(0x103, 0x200) }, ['treasures-castle', 'treasures-island']],
        ['the island', { rooms: entered(0x103, 0x200, 0x214, 0x300) }, ['treasures-island']],
    ] as const)('in %s, a checklist has nothing left where no way leads back', (_, f, open) => {
        const holds = holdsFor(stateOf(f));
        expect(catalogue.collectibles.flatMap(s => ((s.entries ?? []).some(e => holds(e.when)) ? [s.id] : []))).toEqual(open);
    });

    it('keeps on the checklist what was found there', () => {
        const state = stateOf({ rooms: [...every, ...entered(0x200, 0x214, 0x300)], taken: [0b0100_0000] });
        const kept = (id: string) => catalogue.collectibles.find(s => s.id === id)?.entries?.filter(e => holdsFor(state)(e.when)).length;
        expect([kept('medallions'), kept('treasures-village'), kept('treasures-castle')]).toEqual([15, 1, 0]);
    });

    it('drops the locked house’s treasure with the house', () => {
        const row = (f: FakeRe4) => holdsFor(stateOf(f))(catalogue.collectibles.flatMap(s => s.entries ?? []).find(e => e.id === 'treasure-42')?.when);
        expect([row({ rooms: entered(0x20a) }), row({ rooms: entered(0x20a, 0x214) })]).toEqual([true, false]);
    });
});

describe('the questions offered', () => {
    const isOffered = (id: string, f: FakeRe4) => holdsFor(stateOf(f))(catalogue.chips.find(c => c.id === id)?.when);

    it.each([
        ['a handgun and few bullets', { held: [{ no: 0x23, count: 1, loaded: 4 }] }, true],
        ['a handgun and plenty', { held: [{ no: 0x23, count: 1, loaded: 4 }, { no: 0x04, count: 30 }] }, false],
        ['no handgun', { held: holding(0x2c) }, false],
        ['Ashley, who has none, though Leon’s is in the case', { character: 1, held: holding(0x23) }, false],
    ])('REFOUR-12: short of bullets: %s', (_, f, offered) => {
        expect(isOffered('short-of-bullets', f)).toBe(offered);
    });

    it.each([
        ['money, and the merchant met', { pesetas: 10_000, rooms: entered(0x104) }, true],
        ['too little to spend', { pesetas: 9_999, rooms: entered(0x104) }, false],
        ['no merchant yet', { pesetas: 10_000 }, false],
    ])('REFOUR-32: what to buy next: %s', (_, f, offered) => {
        expect(isOffered('what-to-buy', f)).toBe(offered);
    });
});

describe('REFOUR-25: Ref', () => {
    const shownIn = (section: string, f: FakeRe4): string[] => {
        const holds = holdsFor(stateOf(f));
        if (section === 'enemies') return Object.values(enemyFacts()).flatMap(e => (e.name !== undefined && holds(e.seenWhen) ? [e.name] : []));
        return catalogue.reference.flatMap(s => (s.id === section ? s.entries.flatMap(e => (holds(e.revealWhen) ? [e.title] : [])) : []));
    };

    it('names no enemy before it is met', () => {
        expect(shownIn('enemies', {})).toEqual([]);
        expect(shownIn('enemies', { rooms: entered(0x101) })).toEqual(['Village Ganado']);
        expect(shownIn('enemies', { rooms: entered(0x101, 0x208) })).toEqual(['Village Ganado', 'Garrador']);
    });

    it.each([
        ['Bitores Mendez', 'the eye used on its gate', { doors: [0, 0b1000_0000] }],
        ['Jack Krauser', 'his piece set in the door', { rooms: [{ room: 0x31c, flags: [0b0000_1000] }] }],
    ])('still names %s with %s', (name, _, f) => {
        expect(shownIn('enemies', f)).toContain(name);
    });

    it('names a gun once it is held or for sale', () => {
        expect(shownIn('weapons', {})).toEqual(['Handgun', 'Shotgun', 'Rifle', 'TMP']);
        expect(shownIn('weapons', { chapter: 3 })).toContain('Red9');
        expect(shownIn('weapons', { chapter: 18 })).not.toContain('Handcannon');
        expect(shownIn('weapons', { held: holding(0x37) })).toContain('Handcannon');
    });

    it('says what fits a treasure once it, or a stone of it, has been found', () => {
        expect(shownIn('treasure-sets', {})).toEqual([]);
        expect(shownIn('treasure-sets', { held: holding(0x5f) })).toEqual(['Beerstein']);
    });

    it('is held back by nothing else: each entry told says no name the app still hides', () => {
        const f = { chapter: 8, held: holding(0xca), rooms: entered(0x101, 0x205) };
        const state = stateOf(f);
        const ctx = createEvaluationContext(catalogue, state);
        const names = namesMatcher(unseenNames({ catalogue, state, ctx, level: 'left', isRevealed: () => false, unvisitedAreas: [] }));
        for (const section of ['weapons', 'enemies', 'treasure-sets']) {
            const shown = shownIn(section, f);
            expect(shown.length).toBeGreaterThan(0);
            expect(shown.filter(names)).toEqual([]);
        }
    });
});

describe('REFOUR-39: the moves', () => {
    it('each show their buttons, and their words don’t say them again', () => {
        const moves = catalogue.reference.find(r => r.id === 'moves')?.entries ?? [];
        expect(moves.length).toBeGreaterThan(5);
        expect(moves.filter(m => !(m.sequence ?? []).some(step => /button|Control Stick/i.test(step))).map(m => m.title)).toEqual([]);
        expect(moves.filter(m => /Button|Stick|press/i.test(m.summary ?? '')).map(m => m.title)).toEqual([]);
    });
});
