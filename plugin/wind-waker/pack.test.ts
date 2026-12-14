import { checkCatalogue } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_TRACKED } from './evidence.js';
import { twwPack } from './pack.js';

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
    it('names the place, hearts and arrows', () =>
        expect(twwPack.describeState?.(state({ hearts: 2.75, heartsMax: 3, arrows: 39 }))).toEqual([
            'At Windfall Island',
            '2.75/3 hearts',
            '39 arrows',
        ]));
    it('leaves out hearts without their maximum', () =>
        expect(twwPack.describeState?.(state({ hearts: 3 }))).toEqual(['At Windfall Island']));
});
