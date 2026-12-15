import { checkCatalogue } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_TRACKED, TWW_UNSEEN_ITEMS } from './evidence.js';
import { has } from './guide/conditions.js';
import { twwPack } from './pack.js';

/* every `{ has }` anywhere in a value, but those the guide's `has` guards (an `any` beside the
 * condition that reads not tracked while the decoder leaves the item off) */
function bareHasRefs(value: unknown): string[] {
    if (Array.isArray(value)) return value.flatMap(bareHasRefs);
    if (typeof value !== 'object' || value === null) return [];
    const first: unknown = 'any' in value && Array.isArray(value.any) ? value.any[0] : undefined;
    const id = typeof first === 'object' && first !== null && 'has' in first && typeof first.has === 'string' ? first.has : undefined;
    if (id !== undefined && JSON.stringify(value) === JSON.stringify(has(id))) return [];
    return Object.entries(value).flatMap(([k, v]) => (k === 'has' && typeof v === 'string' ? [v] : bareHasRefs(v)));
}

/* the scale pack.ts sets without a measurement: positions turn into metres with it */
const UNMEASURED_UNITS_PER_METER = 1;

describe('the Wind Waker pack', () => {
    it('names only what its catalogue declares', () =>
        expect(checkCatalogue(twwPack.catalogue)).toEqual([]));

    it('ships no position while the world scale is unmeasured', () => {
        if (twwPack.world.unitsPerMeter === UNMEASURED_UNITS_PER_METER)
            expect(TWW_TRACKED.has('position')).toBe(false);
    });
});

describe('TWW-22: items no menu confirmed', () => {
    /* the grids guard theirs with TWW_UNREAD (inventory.test.ts), the guide through its `has`
     * (guide.test.ts); a bare `has` anywhere else would read a left-off item as not held */
    it('names none of them in a bare condition outside the grids', () => {
        const { inventoryLayouts: _, ...rest } = twwPack.catalogue;
        expect(bareHasRefs(rest).filter(id => TWW_UNSEEN_ITEMS.has(id))).toEqual([]);
        /* and the guide does name them, so the guard is what passes this */
        expect(JSON.stringify(rest)).toContain(JSON.stringify(has('light-arrows')));
    });
});

describe('describeState', () => {
    const state = (counters: Record<string, number>) => ({
        phase: 'in_stage' as const,
        provenance: { source: 'ram' as const, asOf: 1 },
        locationId: 'windfall-island',
        position: null,
        objectives: {},
        flags: {},
        counters,
    });
    it('TWW-13: names the place, hearts, rupees and arrows', () =>
        expect(twwPack.describeState?.(state({ hearts: 2.75, heartsMax: 3, rupees: 5, arrows: 39 }))).toEqual([
            'At Windfall Island',
            '2.75/3 hearts',
            '5 rupees',
            '39 arrows',
        ]));
    it('leaves out hearts without their maximum', () =>
        expect(twwPack.describeState?.(state({ hearts: 3 }))).toEqual(['At Windfall Island']));
});
