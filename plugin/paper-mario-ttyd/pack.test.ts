import { checkCatalogue, spoilerProblems, themeProblems } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { SHOWN_BY_THEN } from './guide/people.js';
import { catalogue, ttydPack } from './pack.js';
import { PIN_CATEGORIES } from './pin-categories.js';

describe('the pack', () => {
    it('is one the core takes, in a theme that reads', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        /* a text may name one of the cast the story has shown by then: guide/people.test.ts holds each to that */
        expect(spoilerProblems(catalogue, { allowedNames: SHOWN_BY_THEN })).toEqual([]);
        expect(themeProblems(ttydPack.theme ?? {})).toEqual([]);
        expect(catalogue.items.every(i => i.label.length > 0 && /^[\w:.-]+$/.test(i.id))).toBe(true);
    });

    it('has a switch for every kind of pin the maps carry, and no other', () => {
        expect(catalogue.pinCategories?.map(c => c.id).sort()).toEqual(Object.values(PIN_CATEGORIES).sort());
    });
});
