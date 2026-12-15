import { checkCatalogue, createEvaluationContext, layoutSlotViews, type Catalogue, type CatalogueLayout, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS, TWW_TRACKED, type TwwEvidenceGroup } from './evidence.js';
import { TWW_BORROWED_ICONS, TWW_ICON_TEXTURES } from './icons.js';
import { twwItems, twwLayouts } from './inventory.js';
import { TWW_INVENTORY_READ_FLAG } from './items.js';
import { twwPack } from './pack.js';
import { TWW_MENUS } from './places.js';

/* as the decoder gives it: the inventory, and the flag saying it was read, only in play */
const state = (inventory: string[] | undefined, locationId = 'windfall-island', phase: GameState['phase'] = inventory ? 'in_stage' : 'menu'): GameState => ({
    phase,
    provenance: { source: 'ram', asOf: 1 },
    locationId,
    position: null,
    objectives: {},
    flags: { [TWW_INVENTORY_READ_FLAG]: inventory !== undefined },
    ...(inventory ? { inventory } : {}),
});

const catalogueFor = (tracked: ReadonlySet<TwwEvidenceGroup>): Catalogue => ({ ...twwPack.catalogue, inventoryLayouts: twwLayouts(tracked) });

function grid(layouts: readonly CatalogueLayout[], id: string) {
    const g = layouts.find(l => l.id === id);
    if (g?.kind !== 'slotGrid') throw new Error(`no grid ${id}`);
    return g;
}

/** The slots a grid draws for a state: id, and whether it's known to apply. */
function drawn(tracked: ReadonlySet<TwwEvidenceGroup>, id: string, s: GameState) {
    const cat = catalogueFor(tracked);
    return layoutSlotViews(grid(cat.inventoryLayouts, id), s, createEvaluationContext(cat, s)).map(v => (v.applies === 'yes' ? v.id : `${v.id}?`));
}

/* ww14's Items (gcsaves QL1, 2026-12-14): every slot full, the bottles two blue potions and two fairies */
const FULL = [
    'telescope', 'sail', 'wind-waker', 'grappling-hook', 'spoils-bag', 'boomerang', 'deku-leaf',
    'tingle-tuner', 'picto-box', 'deluxe-picto-box', 'iron-boots', 'magic-armor', 'bait-bag', 'bow', 'bombs',
    'bottle-1', 'bottle-1-blue-potion', 'bottle-2', 'bottle-2-blue-potion', 'bottle-3', 'bottle-3-fairy', 'bottle-4', 'bottle-4-fairy',
    'delivery-bag', 'hookshot', 'skull-hammer',
    'master-sword', 'mirror-shield', 'power-bracelets', 'pirates-charm', 'heros-charm',
];

describe('TWW-23: the pause menu as the Inventory tab', () => {
    it('shows each count once: no counter row over the grids, and Link without the vitals bar\'s hearts and magic', () => {
        expect(twwPack.catalogue.counterRow ?? []).toEqual([]);
        const vitals = new Set(twwPack.catalogue.counters.filter(c => c.role !== undefined).map(c => c.id));
        const cards = twwPack.catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []));
        expect(cards.filter(id => vitals.has(id))).toEqual([]);
        /* Link's card, then the Nintendo Gallery's (TWW-33) */
        expect(cards).toEqual(['heartPieces', 'rupees', 'arrows', 'bombs', 'figurines']);
    });

    it('lays Items out in the item screen\'s order, six to a row for 44 px touch areas on a phone, a chain one slot', () => {
        expect(drawn(TWW_TRACKED, 'items', state(FULL))).toEqual([
            'telescope', 'sail', 'wind-waker?', 'grappling-hook', 'spoils-bag', 'boomerang', 'deku-leaf',
            /* the bow held may be the Light Arrows, which the decoder leaves off: not tracked */
            'tingle-tuner', 'deluxe-picto-box', 'iron-boots', 'magic-armor', 'bait-bag', 'bow?', 'bombs',
            'bottle-1-blue-potion', 'bottle-2-blue-potion', 'bottle-3-fairy', 'bottle-4-fairy', 'delivery-bag', 'hookshot', 'skull-hammer',
        ]);
        expect(grid(twwPack.catalogue.inventoryLayouts, 'items').columns).toBe(6);
        expect(grid(twwPack.catalogue.inventoryLayouts, 'triforce').columns).toBe(4);
    });

    it('shows each chain at the stage held, its first while none is', () => {
        expect(drawn(TWW_TRACKED, 'items', state(['picto-box', 'bottle-1', 'bottle-1-empty-bottle']))).toEqual([
            'telescope', 'sail', 'wind-waker?', 'grappling-hook', 'spoils-bag', 'boomerang', 'deku-leaf',
            'tingle-tuner', 'picto-box', 'iron-boots', 'magic-armor', 'bait-bag', 'bow', 'bombs',
            'bottle-1-empty-bottle', 'bottle-2', 'bottle-3', 'bottle-4', 'delivery-bag', 'hookshot', 'skull-hammer',
        ]);
        expect(drawn(TWW_TRACKED, 'equipment', state(['heros-sword']))).toEqual(['heros-sword', 'heros-shield?', 'power-bracelets', 'pirates-charm', 'heros-charm']);
        expect(drawn(TWW_TRACKED, 'equipment', state(FULL))).toEqual(['master-sword', 'mirror-shield', 'power-bracelets', 'pirates-charm', 'heros-charm']);
    });

    it('shows a bottle holding a content no menu showed as itself, not tracked', () => {
        expect(drawn(TWW_TRACKED, 'items', state(['bottle-2'])).slice(14, 18)).toEqual(['bottle-1', 'bottle-2?', 'bottle-3', 'bottle-4']);
        expect(drawn(TWW_ALL_GROUPS, 'items', state(['bottle-2', 'bottle-2-red-potion'])).slice(14, 18)).toEqual(['bottle-1', 'bottle-2-red-potion', 'bottle-3', 'bottle-4']);
    });

    it.each([
        ['the title and the file select', state(undefined, TWW_MENUS.id)],
        ['a stage loading', state(undefined, 'windfall-island', 'loading')],
    ])('draws each chain as its first stage alone, not tracked, at %s', (_, unread) => {
        expect(drawn(TWW_TRACKED, 'equipment', unread)).toEqual(['heros-sword?', 'heros-shield?', 'power-bracelets', 'pirates-charm', 'heros-charm']);
        const items = drawn(TWW_ALL_GROUPS, 'items', unread);
        expect(items).toHaveLength(21);
        expect(items.slice(7, 19)).toEqual(['tingle-tuner', 'picto-box?', 'iron-boots', 'magic-armor', 'bait-bag', 'bow?', 'bombs', 'bottle-1?', 'bottle-2?', 'bottle-3?', 'bottle-4?', 'delivery-bag']);
    });

    it('shows the one stage held of a three-stage chain', () => {
        expect(drawn(TWW_ALL_GROUPS, 'items', state(['bow', 'magic-arrows', 'light-arrows'])).slice(7, 14)).toEqual(['tingle-tuner', 'picto-box', 'iron-boots', 'magic-armor', 'bait-bag', 'light-arrows', 'bombs']);
        expect(drawn(TWW_ALL_GROUPS, 'items', state(['bow', 'magic-arrows'])).slice(12, 13)).toEqual(['magic-arrows']);
        expect(drawn(TWW_ALL_GROUPS, 'upgrades', state(['wallet', 'wallet-1000', 'wallet-5000']))).toEqual(['wallet-5000', 'quiver', 'bomb-bag']);
    });

    it('draws the upgrades one slot each, not tracked, until the capacities ship; then the stage held', () => {
        expect(TWW_TRACKED.has('capacities')).toBe(false);
        expect(drawn(TWW_TRACKED, 'upgrades', state(['wallet-1000']))).toEqual(['wallet?', 'quiver?', 'bomb-bag?']);
        expect(drawn(TWW_ALL_GROUPS, 'upgrades', state(['wallet-1000', 'quiver']))).toEqual(['wallet-1000', 'quiver', 'bomb-bag']);
    });

    it('TWW-22: draws an item no menu confirmed not tracked, and tracked once `unseen` ships', () => {
        expect(drawn(TWW_TRACKED, 'items', state(['wind-waker']))).toContain('wind-waker?');
        expect(drawn(TWW_ALL_GROUPS, 'items', state(['wind-waker']))).toContain('wind-waker');
        /* the bow held, the arrows left off: the slot can't say which, so it's not tracked */
        expect(drawn(TWW_TRACKED, 'items', state(['bow'])).slice(12, 13)).toEqual(['bow?']);
        /* no bow: none of its stages, known */
        expect(drawn(TWW_TRACKED, 'items', state(['telescope'])).slice(12, 13)).toEqual(['bow']);
    });

    it('lays out Quest Status: the songs, the pearls and the eight shards', () => {
        const layouts = twwPack.catalogue.inventoryLayouts;
        expect(['equipment', 'songs', 'pearls', 'triforce'].map(id => grid(layouts, id).slots.length)).toEqual([2 + 2 + 3, 6, 3, 8]);
    });

    it('declares every id its grids name, under every set of groups', () => {
        for (const tracked of [TWW_TRACKED, TWW_ALL_GROUPS]) expect(checkCatalogue(catalogueFor(tracked))).toEqual([]);
    });
});

describe('TWW-24: the pictures the menus draw', () => {
    const items = twwItems();

    it('names only pictures the extractor builds', () => {
        for (const item of items) if (item.icon !== undefined) expect({ ...TWW_ICON_TEXTURES, ...TWW_BORROWED_ICONS }, item.id).toHaveProperty(item.icon);
    });

    it('draws every slot of the menu grids with a picture but the bottle slots, the starting upgrades with borrowed ones', () => {
        const noIcon = twwPack.catalogue.inventoryLayouts
            .flatMap(l => (l.kind === 'slotGrid' ? l.slots : []))
            .map(s => (typeof s === 'string' ? s : s.id))
            .filter(id => items.find(i => i.id === id)?.icon === undefined);
        expect(noIcon).toEqual(['bottle-1', 'bottle-2', 'bottle-3', 'bottle-4']);
        for (const id of ['wallet', 'quiver', 'bomb-bag']) expect(items.find(i => i.id === id)?.icon, id).toBe(id);
    });

    it('draws every song with the baton, a bottle with its content, and the counters with theirs', () => {
        expect(new Set(items.filter(i => i.category === 'song').map(i => i.icon))).toEqual(new Set(['wind-waker']));
        expect(items.find(i => i.id === 'bottle-3-fairy')?.icon).toBe('fairy');
        const counters = Object.fromEntries(twwPack.catalogue.counters.filter(c => c.icon).map(c => [c.id, c.icon]));
        expect(counters).toEqual({
            hearts: 'heart-container',
            heartsMax: 'heart-container',
            heartPieces: 'heart-container',
            arrows: 'bow',
            bombs: 'bombs',
        });
        for (const icon of Object.values(counters)) expect(TWW_ICON_TEXTURES).toHaveProperty(String(icon));
    });
});
