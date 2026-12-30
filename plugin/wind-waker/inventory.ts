import type { CatalogueItem, CatalogueLayout, CatalogueSlot } from '@mabelguide/sdk';
import { bagCatalogueItems, bagLayouts } from './bags.js';
import { TWW_BORROWED_ICONS, TWW_ICON_TEXTURES } from './icons.js';
import {
    bottleContentId,
    bottleSlotId,
    TWW_BOTTLE_CONTENTS,
    TWW_BOTTLE_SLOTS,
    TWW_EQUIPMENT,
    TWW_ITEMS,
    TWW_PEARLS,
    TWW_SHARD_ITEMS,
    TWW_SONGS,
    TWW_UPGRADES,
} from './items.js';
import { BATON_HELD, DINS_PEARL_TOLD, TRIFORCE_QUEST_STARTED } from './guide/conditions.js';

/*
 * The Inventory tab as the pause menu lays it out (TWW-23): Items, the 21 slots of the item
 * screen in its order (six to a row, for 44 px touch areas on a phone), and Quest Status's equipment, songs, pearls and shards; then
 * the capacities as upgrades. An upgrade chain (the Picto Box, the bow's arrows, the sword, the
 * shield, a bottle's contents, the wallet, quiver and bomb bag) takes one slot, showing the
 * stage held, as the menu draws one picture in its place. What the decoder doesn't read it lists
 * in the state's `inventoryUnread` (source.ts), so those slots read not tracked (ITEMS-24, 25).
 */

/* a bottle: what it holds, else the bottle itself (an inventory lists both, so the content is the
 * later stage) */
const bottleChain = (n: number): CatalogueSlot => ({
    chain: [bottleSlotId(n), ...TWW_BOTTLE_CONTENTS.map(c => bottleContentId(n, c.id))],
});

function getAt<T>(list: readonly T[], i: number): T {
    const v = list[i];
    if (v === undefined) throw new Error(`wind-waker: upgrade stage ${i} of ${list.length}`);
    return v;
}

const iconOf = (id: string): { icon?: string } => (id in TWW_ICON_TEXTURES || id in TWW_BORROWED_ICONS ? { icon: id } : {});

const bottleItems = (n: number): CatalogueItem[] => [
    { id: bottleSlotId(n), label: `Bottle ${n}`, short: 'Btl', category: 'bottle', icon: 'empty-bottle' },
    ...TWW_BOTTLE_CONTENTS.map(c => ({ id: bottleContentId(n, c.id), label: c.label, short: c.short, category: 'bottle', icon: c.id })),
];

const upgradeItems = (): CatalogueItem[] =>
    Object.values(TWW_UPGRADES).flatMap(u =>
        u.ids.map((id, i) => ({ id, label: getAt(u.labels, i), short: String(getAt(u.sizes, i)), category: 'upgrade', ...iconOf(id) })),
    );

/** The catalogue's items: what the menus draw, each with its picture when the disc has one. */
export function twwItems(): CatalogueItem[] {
    const withIcon = (item: CatalogueItem): CatalogueItem => ({ ...item, ...iconOf(item.id) });
    return [
        /* a bottle's content stays an item of its own too: the inventory lists it beside its bottle */
        ...TWW_ITEMS.map(({ itemNo: _, ...item }) => withIcon(item)),
        ...TWW_BOTTLE_SLOTS.flatMap((_, i) => bottleItems(i + 1)),
        ...TWW_EQUIPMENT.map(([, , item]) => withIcon(item)),
        /* every song is drawn with the baton, as Quest Status draws them */
        ...TWW_SONGS.map(s => ({ ...s, icon: 'wind-waker' })),
        ...TWW_PEARLS.map(withIcon),
        ...TWW_SHARD_ITEMS.map(withIcon),
        ...upgradeItems(),
        ...bagCatalogueItems(),
    ];
}

/** The layouts: a chain is one slot, its stage the state's. */
export function twwLayouts(): CatalogueLayout[] {
    const items: CatalogueSlot[] = [
        'telescope', 'sail', 'wind-waker', 'grappling-hook', 'spoils-bag', 'boomerang', 'deku-leaf',
        'tingle-tuner',
        { chain: ['picto-box', 'deluxe-picto-box'] },
        'iron-boots', 'magic-armor', 'bait-bag',
        { chain: ['bow', 'magic-arrows', 'light-arrows'] },
        'bombs',
        ...TWW_BOTTLE_SLOTS.map((_, i) => bottleChain(i + 1)),
        'delivery-bag', 'hookshot', 'skull-hammer',
    ];
    const equipment: CatalogueSlot[] = [
        { chain: ['heros-sword', 'master-sword'] },
        { chain: ['heros-shield', 'mirror-shield'] },
        'power-bracelets', 'pirates-charm', 'heros-charm',
    ];
    const upgrades = Object.values(TWW_UPGRADES).map((u): CatalogueSlot => ({ chain: [...u.ids] }));
    return [
        { kind: 'counters', id: 'link', title: 'Link', counters: ['heartPieces', 'rupees', 'arrows', 'bombs', 'wind'] },
        { kind: 'slotGrid', id: 'items', title: 'Items', columns: 6, slots: items },
        { kind: 'slotGrid', id: 'equipment', title: 'Equipment', columns: 5, slots: equipment },
        /* a grid naming a hunt the story hasn't set is one "?" until it is, or until one is held (TWW-49) */
        { kind: 'slotGrid', id: 'songs', title: 'Songs', columns: 6, slots: TWW_SONGS.map(s => s.id), revealWhen: BATON_HELD },
        { kind: 'slotGrid', id: 'pearls', title: 'Pearls', columns: 3, slots: TWW_PEARLS.map(p => p.id), revealWhen: DINS_PEARL_TOLD },
        { kind: 'slotGrid', id: 'triforce', title: 'Triforce', columns: 4, slots: TWW_SHARD_ITEMS.map(s => s.id), revealWhen: TRIFORCE_QUEST_STARTED },
        { kind: 'slotGrid', id: 'upgrades', title: 'Upgrades', columns: 3, slots: upgrades },
        /* each bag as a grid of what it can hold, with counts (bags.ts) */
        ...bagLayouts(),
        /* each card opens its checklists, counted or not */
        { kind: 'counters', id: 'gallery', title: 'Nintendo Gallery', counters: ['figurines'] },
        { kind: 'counters', id: 'charts', title: 'Charts', counters: ['treasureCharts', 'chartTreasure', 'triforceCharts', 'chartsDeciphered'] },
        { kind: 'counters', id: 'tingle-statues', title: 'Tingle Statues', counters: ['tingleStatues'] },
        { kind: 'counters', id: 'great-fairies', title: 'Great Fairies', counters: ['greatFairies'] },
    ];
}
