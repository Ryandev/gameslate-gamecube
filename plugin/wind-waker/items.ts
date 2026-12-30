/*! Derived from zeldaret/tww (CC0-1.0): item ids (d_item_data.h), inventory slots, and the menu's equipment choice (d_menu_collect.cpp) */
import type { CatalogueItem } from '@mabelguide/sdk';

/*
 * The Wind Waker's items, by the ids the save holds (zeldaret/tww's d_item_data.h, dItemNo_*_e)
 * and the slots it holds them in (d_com_inf_game.h, dInventorySlot_e). Labels are the items'
 * names; no game text.
 */

export interface TwwItem extends CatalogueItem {
    /** the dItemNo_*_e the save holds for it */
    readonly itemNo: number;
}

const item = (itemNo: number, id: string, label: string, short: string): TwwItem => ({
    itemNo,
    id,
    label,
    short,
    category: 'item',
});

/** The item slots' contents, by dItemNo. */
export const TWW_ITEMS: readonly TwwItem[] = [
    item(0x20, 'telescope', 'Telescope', 'Tel'),
    item(0x21, 'tingle-tuner', 'Tingle Tuner', 'TT'),
    item(0x22, 'wind-waker', 'Wind Waker', 'WW'),
    item(0x23, 'picto-box', 'Picto Box', 'Pic'),
    item(0x24, 'spoils-bag', 'Spoils Bag', 'Spl'),
    item(0x25, 'grappling-hook', 'Grappling Hook', 'Grp'),
    item(0x26, 'deluxe-picto-box', 'Deluxe Picto Box', 'DPic'),
    item(0x27, 'bow', "Hero's Bow", 'Bow'),
    item(0x29, 'iron-boots', 'Iron Boots', 'Iron'),
    item(0x2a, 'magic-armor', 'Magic Armor', 'Arm'),
    item(0x2c, 'bait-bag', 'Bait Bag', 'Bait'),
    item(0x2d, 'boomerang', 'Boomerang', 'Boo'),
    item(0x2f, 'hookshot', 'Hookshot', 'Hook'),
    item(0x30, 'delivery-bag', 'Delivery Bag', 'Dlv'),
    item(0x31, 'bombs', 'Bombs', 'Bmb'),
    item(0x33, 'skull-hammer', 'Skull Hammer', 'Ham'),
    item(0x34, 'deku-leaf', 'Deku Leaf', 'Leaf'),
    item(0x35, 'magic-arrows', 'Fire and Ice Arrows', 'F&I'),
    item(0x36, 'light-arrows', 'Light Arrows', 'Lgt'),
    item(0x50, 'empty-bottle', 'Empty Bottle', 'Btl'),
    item(0x51, 'red-potion', 'Red Potion', 'Red'),
    item(0x52, 'green-potion', 'Green Potion', 'Grn'),
    item(0x53, 'blue-potion', 'Blue Potion', 'Blu'),
    item(0x54, 'half-soup', "Elixir Soup (half)", 'Sp½'),
    item(0x55, 'soup', 'Elixir Soup', 'Soup'),
    item(0x56, 'water', 'Water', 'Wtr'),
    item(0x57, 'fairy', 'Fairy', 'Fry'),
    item(0x58, 'firefly', 'Firefly', 'Fly'),
    item(0x59, 'forest-water', 'Forest Water', 'FWtr'),
    item(0x78, 'sail', 'Sail', 'Sail'),
];

/* dInventorySlot_e: the 21 slots of the item screen, in order */
export const TWW_SLOT_COUNT = 21;
/** The slots that hold bottles (dInvSlot_BOTTLE0_e … BOTTLE3_e). */
export const TWW_BOTTLE_SLOTS: readonly number[] = [14, 15, 16, 17];
/* dItemNo_NONE_e: an empty slot */
export const TWW_ITEM_NONE = 0xff;

/** What each slot may hold: its own item, its upgrades, or (a bottle slot) a bottle's contents. */
const BOTTLE_CONTENTS = TWW_ITEMS.filter(i => i.itemNo >= 0x50 && i.itemNo <= 0x59).map(
    i => i.itemNo,
);
export const TWW_SLOT_HOLDS: readonly (readonly number[])[] = [
    [0x20] /* telescope */,
    [0x78] /* sail */,
    [0x22] /* wind waker */,
    [0x25] /* grappling hook */,
    [0x24] /* spoils bag */,
    [0x2d] /* boomerang */,
    [0x34] /* deku leaf */,
    [0x21] /* tingle tuner */,
    [0x23, 0x26] /* picto box, deluxe */,
    [0x29] /* iron boots */,
    [0x2a] /* magic armor */,
    [0x2c] /* bait bag */,
    [0x27, 0x35, 0x36] /* bow, with fire and ice, with light arrows */,
    [0x31] /* bombs */,
    BOTTLE_CONTENTS,
    BOTTLE_CONTENTS,
    BOTTLE_CONTENTS,
    BOTTLE_CONTENTS,
    [0x30] /* delivery bag */,
    [0x2f] /* hookshot */,
    [0x33] /* skull hammer */,
];

/** The set of slot items ever got: a byte a slot, bit n its nth item (dSv_player_get_item_c). */
export const ITEMS_GOT_SET = 'itemsGot';

const ITEM_BY_NO = new Map(TWW_ITEMS.map(i => [i.itemNo, i]));

/** The item a slot holds, if it's one the slot can hold (a hacked save can put any number there). */
export function findSlotItem(slot: number, itemNo: number): TwwItem | undefined {
    return TWW_SLOT_HOLDS[slot]?.includes(itemNo) ? ITEM_BY_NO.get(itemNo) : undefined;
}

/** The item a slot holds; throws on an id the slot can't hold (the table is wrong). */
export function getSlotItem(slot: number, itemNo: number): TwwItem {
    const found = findSlotItem(slot, itemNo);
    if (!found) throw new Error(`wind-waker: item slot ${slot} holds 0x${itemNo.toString(16)}, which it can't`);
    return found;
}

/** The bit the game sets as an item of the slots is handed over; undefined for anything else, and for
 * what a bottle holds (it comes and goes). */
export function findItemGotBit(id: string): { set: string; index: number; mask: number } | undefined {
    for (const [slot, holds] of TWW_SLOT_HOLDS.entries()) {
        if (holds === BOTTLE_CONTENTS) continue;
        const stage = holds.findIndex(no => ITEM_BY_NO.get(no)?.id === id);
        if (stage >= 0) return { set: ITEMS_GOT_SET, index: slot, mask: 1 << stage };
    }
    return undefined;
}

/** The Wind Waker's songs: bit i of mTact is item 0x6D + i. */
export const TWW_SONGS: readonly CatalogueItem[] = [
    { id: 'winds-requiem', label: "Wind's Requiem", short: 'WR', category: 'song' },
    { id: 'ballad-of-gales', label: 'Ballad of Gales', short: 'BG', category: 'song' },
    { id: 'command-melody', label: 'Command Melody', short: 'CM', category: 'song' },
    { id: 'earth-gods-lyric', label: "Earth God's Lyric", short: 'EGL', category: 'song' },
    { id: 'wind-gods-aria', label: "Wind God's Aria", short: 'WGA', category: 'song' },
    { id: 'song-of-passing', label: 'Song of Passing', short: 'SoP', category: 'song' },
];

/** The goddess pearls: bit 0 Nayru's, 1 Din's, 2 Farore's (mSymbol). */
export const TWW_PEARLS: readonly CatalogueItem[] = [
    { id: 'nayrus-pearl', label: "Nayru's Pearl", short: 'Nay', category: 'pearl' },
    { id: 'dins-pearl', label: "Din's Pearl", short: 'Din', category: 'pearl' },
    { id: 'farores-pearl', label: "Farore's Pearl", short: 'Far', category: 'pearl' },
];

/**
 * Equipment from mCollect: [byte index, the bits that show it, item]. The menu draws one sword
 * and one shield, the best held (d_menu_collect.cpp's itemSet): the Master Sword for any of
 * bits 1-3 (its three powers), else the Hero's Sword for bit 0; the Mirror Shield for bit 1, else
 * the Hero's Shield for bit 0. A sword or shield is held when one of its bits is set and no
 * later entry of the same byte is.
 */
export const TWW_EQUIPMENT: readonly (readonly [number, number, CatalogueItem])[] = [
    [0, 0x01, { id: 'heros-sword', label: "Hero's Sword", short: 'Swd', category: 'equipment' }],
    [0, 0x0e, { id: 'master-sword', label: 'Master Sword', short: 'MS', category: 'equipment' }],
    [1, 0x01, { id: 'heros-shield', label: "Hero's Shield", short: 'Shd', category: 'equipment' }],
    [1, 0x02, { id: 'mirror-shield', label: 'Mirror Shield', short: 'Mir', category: 'equipment' }],
    [2, 0x01, { id: 'power-bracelets', label: 'Power Bracelets', short: 'Brc', category: 'equipment' }],
    [3, 0x01, { id: 'pirates-charm', label: "Pirate's Charm", short: 'PC', category: 'equipment' }],
    [4, 0x01, { id: 'heros-charm', label: "Hero's Charm", short: 'HC', category: 'equipment' }],
];

/** The equipment the menu shows for the collect bytes: per byte, the last entry whose bits hold. */
export function equipmentHeld(collect: (index: number) => number): CatalogueItem[] {
    /* only the bits above draw an item: bit 1 of the charm bytes is a charm worn (d_menu_collect.cpp
     * sets it, d_meter.cpp reads it), and a bit the game never sets (a hacked save's) draws nothing */
    const best = new Map<number, CatalogueItem>();
    for (const [index, bits, item] of TWW_EQUIPMENT) if (collect(index) & bits) best.set(index, item);
    return [...best.values()];
}

/** The Triforce shards: bit i of mTriforce is shard i + 1. */
export const TWW_TRIFORCE_SHARDS = 8;

/** Shard n's item, and its picture's icon id (icons.ts): the grid and the checklist draw it alike. */
export const shardIcon = (no: number): string => `triforce-shard-${no}`;

/** A shard as Quest Status draws it, one picture a piece: bit i is `triforce-shard-<i + 1>`. */
export const TWW_SHARD_ITEMS: readonly CatalogueItem[] = Array.from({ length: TWW_TRIFORCE_SHARDS }, (_, i) => ({
    id: shardIcon(i + 1),
    label: `Triforce Shard ${i + 1}`,
    short: `T${i + 1}`,
    category: 'quest',
}));

/** What a bottle can hold, the empty bottle first. */
export const TWW_BOTTLE_CONTENTS: readonly TwwItem[] = TWW_ITEMS.filter(i => BOTTLE_CONTENTS.includes(i.itemNo));

/** The id of bottle slot `n` (1 to 4) itself: held while it holds a bottle. */
export const bottleSlotId = (n: number): string => `bottle-${n}`;
/** The id of bottle `n` holding `content` (an item id of TWW_BOTTLE_CONTENTS). */
export const bottleContentId = (n: number, content: string): string => `bottle-${n}-${content}`;

/** The capacities as upgrades, by the size the save holds: the base stage first. */
export const TWW_UPGRADES = {
    wallet: { sizes: [200, 1000, 5000], ids: ['wallet', 'wallet-1000', 'wallet-5000'], labels: ['Wallet', '1000 Rupee Wallet', '5000 Rupee Wallet'] },
    quiver: { sizes: [30, 60, 99], ids: ['quiver', 'quiver-60', 'quiver-99'], labels: ['Quiver', 'Quiver (60)', 'Quiver (99)'] },
    bombBag: { sizes: [30, 60, 99], ids: ['bomb-bag', 'bomb-bag-60', 'bomb-bag-99'], labels: ['Bomb Bag', 'Bomb Bag (60)', 'Bomb Bag (99)'] },
} as const;

/** The upgrade held for a capacity: none for 0 (no bow or bombs yet), unknown for a size no
 * upgrade gives (a hacked save's: the capacity still shows as the game holds it). */
export function findUpgradeHeld(kind: keyof typeof TWW_UPGRADES, size: number): { id: string } | 'none' | 'unknown' {
    if (size === 0 && kind !== 'wallet') return 'none';
    const u = TWW_UPGRADES[kind];
    const id = u.ids[u.sizes.findIndex(s => s === size)];
    return id === undefined ? 'unknown' : { id };
}
