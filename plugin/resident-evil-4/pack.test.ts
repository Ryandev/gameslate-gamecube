import { checkCatalogue, spoilerProblems, themeProblems } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import live from '../live.js';
import { toldFromTheStart } from '../testing/told.js';
import { catalogue, re4Pack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { fakeRe4Mem1, fakeRe4Memory, type FakeRe4 } from './fixtures/fake-re4.js';
import { re4State, readRe4Raw } from './source.js';

describe('the pack', () => {
    it('is one the core takes, in a theme that reads', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue, { allowedNames: toldFromTheStart(catalogue) })).toEqual([]);
        expect(themeProblems(re4Pack.theme ?? {})).toEqual([]);
    });

    it('has a switch for every kind of pin the maps carry, and no other', () => {
        expect(catalogue.pinCategories?.map(c => c.id).sort()).toEqual(Object.values(PIN_CATEGORIES).sort());
    });

    it('REFOUR-38: Inventory opens with the chapter, by its number alone, and has no such line in the menus', () => {
        const line = (at: FakeRe4) => {
            const raw = readRe4Raw(fakeRe4Memory(fakeRe4Mem1(at)));
            if (!raw) throw new Error('no read');
            return re4Pack.ui?.statusStrip?.(re4State(raw, 1));
        };
        expect([0, 5, 17, 18, 19].map(chapter => line({ chapter }))).toEqual(['Chapter 1-1', 'Chapter 2-3', 'Chapter 5-4', 'Final chapter', 'Final chapter'].map(label => ({ label })));
        expect(re4Pack.ui?.statusStrip?.(re4State('no-game', 1))).toBeNull();
    });

    it('is offered, with its reader', () => {
        expect(live.packs).toContain(re4Pack);
        expect(live.sources.map(p => p.gameId)).toContain(re4Pack.id);
    });
});
