import { checkCatalogue, evaluate, findNextStep, getCounterView, spoilerProblems, themeProblems, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { STATE } from './addresses.js';
import { kitHeld } from './kit.js';
import { catalogue, pikmin2Pack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import { AREAS } from './stages.js';
import { GROUND_TREASURES, TREASURE_COUNT } from './treasures.js';

const stateOf = (f: FakePikmin2) => {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('no read');
    return pikmin2State(raw, 1);
};
const told = (f: FakePikmin2): string[] => pikmin2Pack.describeState?.(stateOf(f)) ?? [];
const EVERYTHING: FakePikmin2 = { met: 0b11111, levels: [1], captains: [{}, {}], alive: [0, 0, 0, 0, 0, 1], sprays: [{ count: 0, berries: 0 }, { count: 0, berries: 0 }] };

describe('the pack', () => {
    it('is one the core takes, in a theme that reads', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue)).toEqual([]);
        expect(themeProblems(pikmin2Pack.theme ?? {})).toEqual([]);
    });

    it('PIKTWO-14: every number read has its counter, and Inventory shows each once', () => {
        const read = [...new Set([...Object.keys(stateOf(EVERYTHING).counters ?? {}), ...Object.keys(stateOf({ ...EVERYTHING, course: 0, cave: ['t_01', 0] }).counters ?? {})])].sort();
        expect(read).toEqual(catalogue.counters.map(c => c.id).sort());
        const shown = catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []));
        /* the line at the top says the day and the sublevel (PIKTWO-77) */
        expect([...shown, 'day', 'sublevel', 'health', 'healthMax'].sort()).toEqual(read);
    });

    it('PIKTWO-14: a colour, a spray, an area and a cave show only once he knows of them', () => {
        const hides = (id: string): unknown => catalogue.counters.find(c => c.id === id)?.revealWhen;
        expect([hides('field-white'), hides('spray-bitter'), hides('ground-wistful-wild'), hides('cave-dream-den')]).toEqual([{ flag: 'met-white' }, { flag: 'makes-bitter' }, { flag: 'been-wistful-wild' }, { flag: 'been-dream-den' }]);
    });

    it('has a switch for every kind of pin the maps carry, and no other', () => {
        expect(catalogue.pinCategories?.map(c => c.id).sort()).toEqual(Object.values(PIN_CATEGORIES).sort());
    });

    it('PIKTWO-15: the treasures above ground and down the caves are all there are', () => {
        const down = AREAS.flatMap(a => a.caves).reduce((sum, c) => sum + c.treasures, 0);
        const above = AREAS.reduce((sum, a) => sum + a.ground, 0);
        expect([above, above + down]).toEqual([GROUND_TREASURES.length, TREASURE_COUNT]);
        expect(new Set(GROUND_TREASURES.map(t => t.id)).size).toBe(GROUND_TREASURES.length);
    });

    it('PIKTWO-16: the chat is told where he is and what he has', () => {
        expect(told({ titles: true })).toEqual(['In the menus']);
        expect(told({ map: true, captains: [], course: 2 })).toEqual(['Loading Perplexing Pool']);
        expect(told({ day: 3, pokos: 50, treasures: [['treasure', 1]], alive: [0, 12], inside: [[0, 0, 0], [1, 2, 3]] })).toEqual(['In Awakening Wood', 'Day 3; treasures: 1 of 201, Pokos: 50', 'Red Pikmin: 12 outside, 6 in the Onion']);
        expect(told({ course: 0, cave: ['t_02', 4], met: 0b01000, alive: [0, 0, 0, 7], inside: [] })).toEqual(['In Subterranean Complex, sublevel 5', 'Day 8; treasures: 0 of 201, Pokos: 0', 'Purple Pikmin: 7 outside, 0 in the ship']);
    });

    it('PIKTWO-61: the treasures left are those above ground, by place, an area a list, in the areas he has been to', () => {
        const s = stateOf({ course: 0, areas: [{ open: true, visited: true, ground: 1 }, { open: true }, {}, {}], treasures: [['treasure', 47]] });
        const lists = catalogue.collectibles.filter(c => c.id.startsWith('treasures-'));
        const entries = lists.flatMap(l => l.entries ?? []);
        const holds = (c: Condition | undefined): boolean => c !== undefined && evaluate(c, s) === 'met';
        const listed = entries.filter(e => holds(e.when));
        expect(lists.map(l => l.entries?.filter(e => e.where).length)).toEqual(AREAS.map(a => a.ground));
        expect(new Set(listed.map(e => e.locationId))).toEqual(new Set(['valley-of-repose']));
        /* one row each: by its name once the ship has it, by its place before */
        expect(listed).toHaveLength(AREAS[0]?.ground ?? 0);
        expect(listed.filter(e => holds(e.collectedBy)).map(e => [e.name, e.pinId])).toEqual([['Fossilized Ursidae', 'treasure-47']]);
        const names = GROUND_TREASURES.map(t => t.name);
        for (const e of listed.filter(e => !holds(e.collectedBy))) {
            expect(e.name).toMatch(/^A treasure [a-z]/);
            /* without it the app says only "Not seen yet" */
            expect(holds(e.revealWhen)).toBe(true);
            expect(names.filter(n => e.name.includes(n))).toEqual([]);
            expect(e.pinId).toMatch(/-unknown$/);
            expect(e.needs?.flat()).toHaveLength(1);
        }
    });

    it('PIKTWO-07, PIKTWO-61: of every treasure left there is one row, which names no purple or white Pikmin to him who has met neither', () => {
        const areas = AREAS.map(() => ({ open: true, visited: true }));
        const saidTo = (met: number): string[] => catalogue.collectibles.filter(c => c.id.startsWith('treasures-')).flatMap(l => l.entries ?? []).filter(e => e.when && evaluate(e.when, stateOf({ areas, met })) === 'met').map(e => `${e.name}: ${e.needs?.flat().join()}`);
        for (const met of [0b00111, 0b01111, 0b10111, 0b11111]) expect(saidTo(met)).toHaveLength(GROUND_TREASURES.length);
        expect(saidTo(0b00111).filter(row => /purple|white/i.test(row))).toEqual([]);
        expect(saidTo(0b00111).filter(row => row.includes('haven’t met yet')).length).toBeGreaterThan(0);
        expect(saidTo(0b01111).filter(row => /white/i.test(row))).toEqual([]);
        expect(saidTo(0b10111).filter(row => /purple/i.test(row))).toEqual([]);
        expect(saidTo(0b11111).filter(row => row.includes('haven’t met yet'))).toEqual([]);
    });

    it('PIKTWO-61, PIKTWO-72: each list opens from a counter of its own in Inventory: the app draws no other', () => {
        const shown = catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []));
        const opens = catalogue.collectibles.map(c => c.counter);
        expect(opens).toHaveLength(AREAS.length + AREAS.flatMap(a => a.caves).length + 1);
        expect(new Set(opens).size).toBe(opens.length);
        for (const id of opens) expect(shown).toContain(id);
    });

    it('PIKTWO-61: the chat has questions of its own above ground, another down a cave, and none in the menus', () => {
        const offered = (f: FakePikmin2): string[] => catalogue.chips.filter(c => !c.when || evaluate(c.when, stateOf(f)) === 'met').map(c => c.id);
        expect(offered({ course: 0 })).toEqual(['what-now', 'whom-to-bring', 'beat-it', 'grow']);
        expect(offered({ course: 0, cave: ['t_02', 4] })).toEqual(['this-floor']);
        expect(offered({ titles: true })).toEqual([]);
    });

    it('PIKTWO-73: with a question go where he is, his health, all he has on him and at home, and the step that is next', () => {
        const numbers = (s: GameState) => Object.fromEntries(catalogue.counters.flatMap(c => { const view = getCounterView(c, s); return view ? [[c.label, view.text]] : []; }));
        const s = stateOf({ course: 1, day: 9, met: 0b01010, onions: 0b010, captains: [{ health: 25 }, {}], alive: [0, 31, 0, 4], inside: [[0, 0, 0], [5, 6, 7], [0, 0, 0], [0, 0, 2]], sprays: [{ count: 3, berries: 4 }, { made: false, count: 0, berries: 0 }], treasures: [['treasure', 47], ['kit', 11]], areas: [{ open: true, visited: true }, { open: true, visited: true }, {}, {}] });
        expect(s).toMatchObject({ locationId: 'awakening-wood', inventory: kitHeld(new Set(['treasure-47', 'kit-11'])) });
        expect(s.inventory).toHaveLength(1);
        expect(pikmin2Pack.describeState?.(s)).toEqual(['In Awakening Wood', 'Day 9; treasures: 2 of 201, Pokos: 0', 'Red Pikmin: 31 outside, 18 in the Onion', 'Purple Pikmin: 4 outside, 2 in the ship']);
        expect(numbers(s)).toMatchObject({ Health: '13%', 'Ultra-spicy spray': '3', 'Berries for spicy spray': '4/10', 'Red flowers': '7', 'Purple flowers': '2' });
        expect(Object.keys(numbers(s)).filter(label => /^(Blue|White) (outside|in|leaves|buds|flowers)|bitter/.test(label))).toEqual([]);
        expect(catalogue.walkthrough && findNextStep(catalogue.walkthrough, s, {})?.step.title).toBeTruthy();
    });

    it('PIKTWO-61: it is told which creatures are about, by the names the Map gives them', () => {
        const s = { ...stateOf({ course: 0 }), enemies: [{ label: 'Dwarf Bulborb' }, { label: 'Dwarf Bulborb' }, { label: '?' }].map((e, i) => ({ id: `e${i}`, x: 0, y: 0, z: 0, ...e })) };
        const line = (pikmin2Pack.describeState?.(s) ?? []).find(l => l.includes('Bulborb'));
        expect(line).toBe('Creatures in this area: Dwarf Bulborb (2)');
    });

    it('PIKTWO-77: Inventory opens with the day, and the sublevel down a cave, and has no such line in the menus', () => {
        const line = (f: FakePikmin2) => pikmin2Pack.ui?.statusStrip?.(stateOf(f));
        expect(line({ day: 12 })).toEqual({ label: 'Day 12', icon: 'day' });
        expect(line({ day: 12, cave: ['f_02', 2] })).toMatchObject({ label: 'Day 12, sublevel 3' });
        expect(line({ state: STATE.file })).toBeNull();
    });
});
