import { checkCatalogue, createEvaluationContext, findInventoryContradiction, GameStateSchema, layoutSlotViews, slotItemIds, type CatalogueLayout, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { bagCountId, TWW_BAG_ITEMS } from './bags.js';
import { TWW_ALL_GROUPS, TWW_TRACKED, type TwwEvidenceGroup } from './evidence.js';
import { FIGURINES_ICON } from './figurines.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { TWW_BORROWED_ICONS, TWW_ICON_TEXTURES } from './icons.js';
import { twwItems } from './inventory.js';
import { twwPack } from './pack.js';
import { readTwwRaw, twwState } from './source.js';

/* a state as the decoder gives it, for the groups it ships or for every group */
function decode(f: FakeTww, tracked: ReadonlySet<TwwEvidenceGroup> = TWW_TRACKED): GameState {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), tracked);
    if (!raw) throw new Error('no read');
    const state = GameStateSchema.parse(twwState(raw, 1, tracked));
    expect(findInventoryContradiction(state)).toBeUndefined();
    return state;
}

function grid(layouts: readonly CatalogueLayout[], id: string) {
    const g = layouts.find(l => l.id === id);
    if (g?.kind !== 'slotGrid') throw new Error(`no grid ${id}`);
    return g;
}

/** The slots a grid draws for a state: the id drawn, `?` not tracked, `-` greyed as missing. */
function drawn(id: string, s: GameState) {
    const cat = twwPack.catalogue;
    return layoutSlotViews(grid(cat.inventoryLayouts, id), s, createEvaluationContext(cat, s)).map(v =>
        v.status === 'untracked' ? `${v.id}?` : v.status === 'missing' ? `-${v.id}` : v.id,
    );
}

/** A grid's count as the panel takes it: held, of the slots known, and those not tracked. */
function counted(id: string, s: GameState) {
    const cat = twwPack.catalogue;
    const views = layoutSlotViews(grid(cat.inventoryLayouts, id), s, createEvaluationContext(cat, s));
    return { held: views.filter(v => v.held === 'met').length, unknown: views.filter(v => v.held === 'unknown').length };
}

/* ww14's Items and Quest Status (gcsaves QL1, 2026-12-14): every slot full, the bow's arrows
 * unrecorded, the bottles two blue potions and two fairies, the Master Sword and Mirror Shield */
const FULL: FakeTww = {
    items: {
        0: 0x20, 1: 0x78, 2: 0x22, 3: 0x25, 4: 0x24, 5: 0x2d, 6: 0x34, 7: 0x21, 8: 0x26, 9: 0x29, 10: 0x2a,
        11: 0x2c, 12: 0x27, 13: 0x31, 14: 0x53, 15: 0x53, 16: 0x57, 17: 0x57, 18: 0x30, 19: 0x2f, 20: 0x33,
    },
    collect: [0x0f, 0x03, 0x01, 0x01, 0x01],
};
/* nothing in a slot or a bit: a new file */
const EMPTY: FakeTww = {};

describe('TWW-23: the pause menu as the Inventory tab', () => {
    it('shows each count once: no counter row over the grids, and Link without the vitals bar\'s hearts and magic', () => {
        expect(twwPack.catalogue.counterRow ?? []).toEqual([]);
        const vitals = new Set(twwPack.catalogue.counters.filter(c => c.role !== undefined).map(c => c.id));
        const cards = twwPack.catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []));
        expect(cards.filter(id => vitals.has(id))).toEqual([]);
        /* Link's card, then the Nintendo Gallery's (TWW-33), the Charts', Tingle Statues' and Great Fairies' */
        expect(cards).toEqual([
            'heartPieces',
            'rupees',
            'arrows',
            'bombs',
            'figurines',
            'treasureCharts',
            'chartTreasure',
            'triforceCharts',
            'chartsDeciphered',
            'tingleStatues',
            'greatFairies',
        ]);
    });

    it('lays Items out in the item screen\'s order, six to a row for 44 px touch areas on a phone, a chain one slot', () => {
        expect(drawn('items', decode(FULL))).toEqual([
            'telescope', 'sail', 'wind-waker?', 'grappling-hook', 'spoils-bag', 'boomerang', 'deku-leaf',
            /* the bow held may be the Light Arrows, which the decoder leaves off: not tracked */
            'tingle-tuner', 'deluxe-picto-box', 'iron-boots', 'magic-armor', 'bait-bag', 'bow?', 'bombs',
            'bottle-1-blue-potion', 'bottle-2-blue-potion', 'bottle-3-fairy', 'bottle-4-fairy', 'delivery-bag', 'hookshot', 'skull-hammer',
        ]);
        expect(grid(twwPack.catalogue.inventoryLayouts, 'items').columns).toBe(6);
        expect(grid(twwPack.catalogue.inventoryLayouts, 'triforce').columns).toBe(4);
    });

    it('shows each chain at the stage held, its first greyed while none is', () => {
        expect(drawn('items', decode({ items: { 8: 0x23, 14: 0x50 } }))).toEqual([
            '-telescope', '-sail', 'wind-waker?', '-grappling-hook', '-spoils-bag', '-boomerang', '-deku-leaf',
            '-tingle-tuner', 'picto-box', '-iron-boots', '-magic-armor', '-bait-bag', '-bow', '-bombs',
            'bottle-1-empty-bottle', '-bottle-2', '-bottle-3', '-bottle-4', '-delivery-bag', '-hookshot', '-skull-hammer',
        ]);
        expect(drawn('equipment', decode({ collect: [0x01] }))).toEqual(['heros-sword', '-heros-shield', '-power-bracelets', '-pirates-charm', '-heros-charm']);
        expect(drawn('equipment', decode({ collect: [0x01, 0x01] }))).toEqual(['heros-sword', 'heros-shield', '-power-bracelets', '-pirates-charm', '-heros-charm']);
        expect(drawn('equipment', decode(FULL))).toEqual(['master-sword', 'mirror-shield', 'power-bracelets', 'pirates-charm', 'heros-charm']);
    });

    it('ITEMS-24: counts a chain known to hold some stage as held, and one with none known held outside the count', () => {
        /* the Wind Waker and the bow not tracked; the bow is held all the same */
        expect(counted('items', decode(FULL))).toEqual({ held: 20, unknown: 1 });
        /* the Wind Waker, no later stage held: not tracked, outside the count */
        expect(counted('items', decode({ items: { 8: 0x23 } }))).toEqual({ held: 1, unknown: 1 });
    });

    it('shows a bottle holding a content no menu showed as itself, not tracked, and a bottle not held greyed', () => {
        expect(drawn('items', decode({ items: { 15: 0x51 } })).slice(14, 18)).toEqual(['-bottle-1', 'bottle-2?', '-bottle-3', '-bottle-4']);
        expect(drawn('items', decode({ items: { 15: 0x51 } }, TWW_ALL_GROUPS)).slice(14, 18)).toEqual(['-bottle-1', 'bottle-2-red-potion', '-bottle-3', '-bottle-4']);
    });

    it.each<[string, FakeTww]>([
        ['the title', { stage: 'sea_T', linkPtr: 0 }],
        ['the file select', { stage: 'Name', linkPtr: 0 }],
        ['a stage loading', { stage: 'M_NewD2', linkPtr: 0 }],
    ])('draws each chain as its first stage alone, not tracked, at %s', (_, f) => {
        const unread = decode({ ...FULL, ...f }, TWW_ALL_GROUPS);
        expect(drawn('equipment', unread)).toEqual(['heros-sword?', 'heros-shield?', 'power-bracelets?', 'pirates-charm?', 'heros-charm?']);
        const items = drawn('items', unread);
        expect(items).toHaveLength(21);
        expect(items.slice(7, 19)).toEqual(['tingle-tuner?', 'picto-box?', 'iron-boots?', 'magic-armor?', 'bait-bag?', 'bow?', 'bombs?', 'bottle-1?', 'bottle-2?', 'bottle-3?', 'bottle-4?', 'delivery-bag?']);
        expect(drawn('upgrades', unread)).toEqual(['wallet?', 'quiver?', 'bomb-bag?']);
    });

    it('shows the one stage held of a three-stage chain', () => {
        expect(drawn('items', decode({ items: { 12: 0x36 } }, TWW_ALL_GROUPS)).slice(12, 13)).toEqual(['light-arrows']);
        expect(drawn('items', decode({ items: { 12: 0x35 } }, TWW_ALL_GROUPS)).slice(12, 13)).toEqual(['magic-arrows']);
        expect(drawn('upgrades', decode({ walletSize: 2 }, TWW_ALL_GROUPS))).toEqual(['wallet-5000', '-quiver', '-bomb-bag']);
    });

    it('TWW-46: draws the upgrades one slot each, the stage held, now the capacities ship; not tracked without them', () => {
        expect(TWW_TRACKED.has('capacities')).toBe(true);
        expect(drawn('upgrades', decode({ walletSize: 1, arrowsMax: 30 }))).toEqual(['wallet-1000', 'quiver', '-bomb-bag']);
        const without = new Set([...TWW_TRACKED].filter(g => g !== 'capacities'));
        expect(drawn('upgrades', decode({ walletSize: 1, arrowsMax: 30 }, without))).toEqual(['wallet?', 'quiver?', 'bomb-bag?']);
    });

    it('TWW-22, ITEMS-25: draws an item no menu confirmed not tracked, and tracked once `unseen` ships', () => {
        expect(drawn('items', decode(EMPTY))[2]).toBe('wind-waker?');
        expect(drawn('items', decode({ items: { 2: 0x22 } }, TWW_ALL_GROUPS))[2]).toBe('wind-waker');
        expect(drawn('items', decode(EMPTY, TWW_ALL_GROUPS))[2]).toBe('-wind-waker');
        /* the bow held, the arrows left off: the slot can't say which, so it's not tracked */
        expect(drawn('items', decode({ items: { 12: 0x36 } }))[12]).toBe('bow?');
        /* no bow: none of its stages, known */
        expect(drawn('items', decode(EMPTY))[12]).toBe('-bow');
    });

    it('lays out Quest Status: the songs, the pearls and the eight shards', () => {
        const layouts = twwPack.catalogue.inventoryLayouts;
        expect(['equipment', 'songs', 'pearls', 'triforce'].map(id => grid(layouts, id).slots.length)).toEqual([5, 6, 3, 8]);
    });

    it('declares every id its grids name', () => expect(checkCatalogue(twwPack.catalogue)).toEqual([]));
});

describe('TWW-24: the pictures the menus draw', () => {
    const items = twwItems();

    it('names only pictures the extractor builds', () => {
        for (const item of items) if (item.icon !== undefined) expect({ ...TWW_ICON_TEXTURES, ...TWW_BORROWED_ICONS }, item.id).toHaveProperty(item.icon);
    });

    it('draws every slot of the menu grids with a picture, a bottle slot with the empty bottle, the starting upgrades with borrowed ones', () => {
        const noIcon = twwPack.catalogue.inventoryLayouts
            .flatMap(l => (l.kind === 'slotGrid' ? l.slots : []))
            .flatMap(slotItemIds)
            .filter(id => items.find(i => i.id === id)?.icon === undefined);
        /* never the short label ("Btl"): a bottle not yet found is the empty bottle, dimmed */
        expect(noIcon).toEqual([]);
        for (const n of [1, 2, 3, 4]) expect(items.find(i => i.id === `bottle-${n}`)?.icon).toBe('empty-bottle');
        for (const id of ['wallet', 'quiver', 'bomb-bag']) expect(items.find(i => i.id === id)?.icon, id).toBe(id);
    });

    it('draws every song with the baton, a bottle with its content, and the counters with theirs', () => {
        expect(new Set(items.filter(i => i.category === 'song').map(i => i.icon))).toEqual(new Set(['wind-waker']));
        expect(items.find(i => i.id === 'bottle-3-fairy')?.icon).toBe('fairy');
        const counters = Object.fromEntries(twwPack.catalogue.counters.filter(c => c.icon).map(c => [c.id, c.icon]));
        expect(counters).toEqual({
            hearts: 'heart-container',
            heartsMax: 'heart-container',
            heartPieces: 'heart-piece',
            arrows: 'bow',
            bombs: 'bombs',
            treasureCharts: 'chart-treasure',
            triforceCharts: 'chart-triforce',
            chartsDeciphered: 'chart-triforce',
            chartTreasure: 'chart-treasure',
            tingleStatues: 'tingle-statue',
            greatFairies: 'fairy',
            figurines: FIGURINES_ICON,
            /* each bag item's count, with its own picture (TWW-43) */
            ...Object.fromEntries(TWW_BAG_ITEMS.map(i => [bagCountId(i.id), i.id])),
        });
        for (const icon of Object.values(counters)) if (icon !== FIGURINES_ICON) expect(TWW_ICON_TEXTURES).toHaveProperty(String(icon));
    });
});
