import fs from 'node:fs';
import { checkCatalogue, getCollectibleStatus, progressCountProblems, spoilerProblems, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_TRACKED, TWW_VERIFIED_FIGURINES } from './evidence.js';
import { TWW_FIGURINES_NOT_DRAWN } from './figurine-models.js';
import { figurineId, FIGURINES_ICON, TWW_FIGURINE_COUNT, TWW_FIGURINES } from './figurines.js';
import { FIGURINE_GUIDE } from './guide/figurines.js';
import { TWW_BORROWED_ICONS, TWW_ICON_TEXTURES } from './icons.js';
import { figurineChecklist, twwPack } from './pack.js';

/* the scale pack.ts sets without a measurement: positions turn into metres with it */
const UNMEASURED_UNITS_PER_METER = 1;

describe('the Wind Waker pack', () => {
    it('names only what its catalogue declares', () =>
        expect(checkCatalogue(twwPack.catalogue)).toEqual([]));

    /* always-drawn text (a chip, a title) names nothing the pack gates with revealWhen: the core's
     * spoiler level would hold the gated thing back and the text would give it away (TWW-49) */
    it('TWW-49: gives no gated name away in always-drawn text', () =>
        expect(spoilerProblems(twwPack.catalogue)).toEqual([]));

    /* a count toward a whole opens what's left, a quantity held says so (design rule 12, sdk 0.8.0) */
    it('ITEMS-42: leaves no count toward a whole that opens nothing', () =>
        expect(progressCountProblems(twwPack.catalogue)).toEqual([]));

    it('TWW-44: opens the sea with its islands in sight: the spots there are hundreds of wait for their toggle', () => {
        const shown = new Map(twwPack.catalogue.pinCategories?.map(c => [c.id, c.shownByDefault]));
        expect(['treasure-charts', 'triforce-charts', 'sunken-treasure', 'platforms'].map(id => shown.get(id))).toEqual([false, false, false, false]);
        expect(['great-fairies', 'heart-pieces', 'submarines'].map(id => shown.get(id))).toEqual([true, true, true]);
    });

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

    it('TWW-39: gives each figurine its own picture, the icon the extractor builds, but those left out', () => {
        const set = figurineChecklist(new Set());
        for (const f of TWW_FIGURINES) expect(entry(set, f.no).icon, f.name).toBe(TWW_FIGURINES_NOT_DRAWN.has(f.no) ? undefined : figurineId(f.no));
        /* the item icons share icons/: none may take a figurine's name */
        expect([...Object.keys(TWW_ICON_TEXTURES), ...Object.keys(TWW_BORROWED_ICONS)].filter(id => id.startsWith('figurine-'))).toEqual([]);
    });

    it('gives the gallery card and its checklist a figurine’s picture: one the extractor draws (design rule 1)', () => {
        const set = figurineChecklist(new Set());
        expect(set.icon).toBe(FIGURINES_ICON);
        expect(twwPack.catalogue.counters.find(c => c.id === 'figurines')?.icon).toBe(FIGURINES_ICON);
        expect(set.entries?.some(e => e.icon === FIGURINES_ICON)).toBe(true);
    });

    it('TWW-34: refuses a verified number that is no figurine', () =>
        expect(() => figurineChecklist(new Set([0x29, TWW_FIGURINE_COUNT]))).toThrow(/134 aren't figurines/));

    it('TWW-34: ships only the figurines TWW_VERIFIED_FIGURINES names with a condition', () => {
        const shipped = twwPack.catalogue.collectibles.find(c => c.id === 'figurines');
        expect(shipped).toEqual(figurineChecklist(TWW_VERIFIED_FIGURINES));
        expect(shipped?.entries?.filter(e => e.collectedBy).map(e => e.id)).toEqual(
            [...TWW_VERIFIED_FIGURINES].sort((a, b) => a - b).map(figurineId),
        );
    });

    it("TWW-34: verifies as many figurines as the README's feature table says", () => {
        const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');
        const said = /(\d+) of 134 read made or not/.exec(readme)?.[1];
        expect(said).toBeDefined();
        expect(TWW_VERIFIED_FIGURINES.size).toBe(Number(said));
    });

    it('TWW-35: says where to photograph every figurine, and lists the items it takes, the Deluxe Picto Box first', () => {
        const set = figurineChecklist(new Set());
        for (const f of TWW_FIGURINES) {
            const guide = FIGURINE_GUIDE.get(f.no);
            expect(guide, f.name).toBeDefined();
            expect(entry(set, f.no)).toMatchObject({ where: guide?.where, needItems: guide?.needItems });
            expect(entry(set, f.no).where?.trim(), f.name).toBeTruthy();
            expect(entry(set, f.no).needItems?.[0]).toBe('deluxe-picto-box');
            expect(entry(set, f.no).needs).toBeUndefined();
        }
        expect([...FIGURINE_GUIDE.keys()].sort((a, b) => a - b)).toEqual(TWW_FIGURINES.map(f => f.no));
    });

    it('TWW-35: a figurine with no guide entry fails the build, never a bare row', () => {
        const without = new Map([...FIGURINE_GUIDE].filter(([no]) => no !== 0x05));
        expect(() => figurineChecklist(new Set(), without)).toThrow(/figurine 5 has no guide entry/);
    });

    it('TWW-35: warns on the figurines the guide names as missable, and only those', () => {
        const missable = TWW_FIGURINES.filter(f => FIGURINE_GUIDE.get(f.no)?.where.includes('Missable:')).map(f => f.name);
        expect(missable).toEqual([
            'Tetra', 'Knuckle', 'Link & the King of Red Lions', 'Kogoli', 'Zephos & Cyclos',
            'Phantom Ganon', 'Wind Temple Wizzrobe', 'Big Octo', 'Helmaroc King', 'Puppet Ganon',
        ]);
    });
});
