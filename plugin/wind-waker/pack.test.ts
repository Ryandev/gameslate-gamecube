import { checkCatalogue, getCollectibleStatus, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_TRACKED, TWW_UNSEEN_ITEMS, TWW_VERIFIED_FIGURINES } from './evidence.js';
import { figurineId, TWW_FIGURINE_COUNT, TWW_FIGURINES } from './figurines.js';
import { has } from './guide/conditions.js';
import { FIGURINE_NOTES } from './guide/figurines.js';
import { figurineChecklist, twwPack } from './pack.js';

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

describe('the Nintendo Gallery checklist', () => {
    const entry = (set: ReturnType<typeof figurineChecklist>, no: number) => {
        const e = set.entries?.find(x => x.id === figurineId(no));
        if (!e) throw new Error(`no figurine ${no}`);
        return e;
    };
    const withSet = (figurines: number[]): GameState => ({
        phase: 'in_stage',
        provenance: { source: 'ram', asOf: 1 },
        locationId: 'menus',
        position: null,
        objectives: {},
        flags: {},
        flagSets: { figurines },
    });
    const made = withSet(new Array<number>(17).fill(0xff));
    const none = withSet(new Array<number>(17).fill(0));

    it('TWW-33: lists all 134 figurines, each under its hall, and opens from the Figurines card', () => {
        const set = figurineChecklist(new Set());
        expect(set.entries).toHaveLength(TWW_FIGURINE_COUNT);
        expect(set.counter).toBe('figurines');
        expect(entry(set, 0x00)).toMatchObject({ name: 'Aryll', locationName: 'Outset Island hall' });
        expect(entry(set, 0x85)).toMatchObject({ name: 'Ganondorf', locationName: 'Bosses hall' });
        expect(twwPack.catalogue.inventoryLayouts.some(l => l.kind === 'counters' && l.counters.includes('figurines'))).toBe(true);
    });

    it('TWW-34: a figurine no run verified reads not tracked, made or not; a verified one reads its bit', () => {
        const set = figurineChecklist(new Set([0x29]));
        for (const s of [made, none]) expect(getCollectibleStatus(entry(set, 0x2a), s)).toBe('untracked');
        expect(getCollectibleStatus(entry(set, 0x29), made)).toBe('collected');
        expect(getCollectibleStatus(entry(set, 0x29), none)).toBe('missing');
        /* the group off (the shipped default until it's tracked): no set, so not tracked, never missing */
        expect(getCollectibleStatus(entry(set, 0x29), { ...none, flagSets: {} })).toBe('untracked');
    });

    it('TWW-34: tracks the figurines group once any figurine is verified, or none reads its bit', () =>
        expect(TWW_VERIFIED_FIGURINES.size === 0 || TWW_TRACKED.has('figurines')).toBe(true));

    it('TWW-34: refuses a verified number that is no figurine', () =>
        expect(() => figurineChecklist(new Set([0x29, TWW_FIGURINE_COUNT]))).toThrow(/134 aren't figurines/));

    it('TWW-34: ships only the figurines TWW_VERIFIED_FIGURINES names with a condition', () => {
        const shipped = twwPack.catalogue.collectibles.find(c => c.id === 'figurines');
        expect(shipped).toEqual(figurineChecklist(TWW_VERIFIED_FIGURINES));
        expect(shipped?.entries?.filter(e => e.collectedBy).map(e => e.id)).toEqual(
            [...TWW_VERIFIED_FIGURINES].sort((a, b) => a - b).map(figurineId),
        );
    });

    it('TWW-35: carries each written note as the figurine’s needs, and none where none is written', () => {
        const set = figurineChecklist(new Set());
        for (const f of TWW_FIGURINES) {
            const notes = FIGURINE_NOTES.get(f.no);
            expect(entry(set, f.no).needs).toEqual(notes ? [[...notes]] : undefined);
        }
        for (const no of FIGURINE_NOTES.keys()) expect(no).toBeLessThan(TWW_FIGURINE_COUNT);
    });

    it('TWW-35: warns on the figurines the notes name as missable, and only those', () => {
        const missable = TWW_FIGURINES.filter(f => FIGURINE_NOTES.get(f.no)?.some(n => n.startsWith('missable'))).map(f => f.name);
        expect(missable).toEqual([
            'Tetra', 'Knuckle', 'Link & the King of Red Lions', 'Kogoli', 'Zephos & Cyclos',
            'Phantom Ganon', 'Wind Temple Wizzrobe', 'Big Octo', 'Helmaroc King', 'Puppet Ganon',
        ]);
    });
});
