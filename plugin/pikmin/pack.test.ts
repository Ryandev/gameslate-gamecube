import { checkCatalogue, spoilerProblems, themeProblems } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { SCREEN } from './addresses.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { catalogue, pikminPack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { pikminState, readPikminRaw } from './source.js';

const stateOf = (f: FakePikmin) => {
    const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
    if (!raw) throw new Error('no read');
    return pikminState(raw, 1);
};
const told = (f: FakePikmin): string[] => pikminPack.describeState?.(stateOf(f)) ?? [];

describe('the pack', () => {
    it('is one the core takes, in a theme that reads', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue)).toEqual([]);
        expect(themeProblems(pikminPack.theme ?? {})).toEqual([]);
    });

    it('PIKMIN-26: every number read has its counter, and Inventory shows each once', () => {
        const read = Object.keys(stateOf({ onions: 0b111 }).counters ?? {}).sort();
        expect(read).toEqual(catalogue.counters.map(c => c.id).sort());
        const row = (catalogue.counterRow ?? []).flatMap(c => (c.kind === 'count' ? [c.counter] : []));
        const shown = [...row, ...catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []))];
        expect(shown.filter((id, i) => shown.indexOf(id) !== i)).toEqual([]);
        expect([...shown, 'health', 'healthMax'].sort()).toEqual(read);
    });

    it('has a switch for every kind of pin the maps carry, and no other', () => {
        expect(catalogue.pinCategories?.map(c => c.id).sort()).toEqual(Object.values(PIN_CATEGORIES).sort());
    });

    it('PIKMIN-27: tells the AI the area, the day, the parts and the Pikmin', () => {
        expect(told({ day: 3, parts: ['ust5', 'uf01'], inside: [[0, 0, 0], [5, 0, 1], [0, 0, 0]], outside: [[0, 0, 0, 0], [10, 2, 0, 0]] })).toEqual([
            'In The Forest of Hope',
            'Day 3 of 30, with 2 of 30 ship parts',
            'Red Pikmin: 12 outside, 6 in the Onion',
        ]);
        expect(told({ challenge: true })[1]).toBe('Red Pikmin: 0 outside');
        expect(told({ at: null })).toEqual(['Loading The Forest of Hope']);
        expect(told({ screen: SCREEN.files })).toEqual(['In the menus']);
    });
});
