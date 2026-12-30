/*! Derived from zeldaret/tww (CC0-1.0): the bags' slots and counts (d_save.h's dSv_player_bag_item_c and dSv_player_bag_item_record_c, d_save.cpp's setBeastItem, setBaitItem and setReserveItem, d_menu_item.cpp's equipBeastItem, d_com_inf_game.h's dBeastIdx), item ids (d_item_data.h) and their menu pictures (d_item_data.cpp's item_resource) */
import { guard, type Bytes, type CatalogueItem, type CatalogueLayout, type Condition, type ReferenceEntry } from '@mabelguide/sdk';
import { TWW_OFFSETS as O } from './addresses.js';
import { spoilGot } from './events.js';
import { BAGS, type BagItemGuide } from './guide/bags.js';
import { item } from './guide/item-guide.js';

/*
 * The Spoils, Bait and Delivery Bags. Each has eight slots of dItemNo (0xFF empty), filled in the
 * order things are first picked up, so the pack shows each bag as a grid of every kind it can
 * hold, held or not, with its count:
 *
 * - a spoil's count is mBeastNum at its dBeastIdx (the menu reads it so: equipBeastItem), and the
 *   spoil keeps its slot at 0;
 * - bait is three to a slot (setBaitItem), so All-Purpose Bait counts mBaitNum over its slots; a
 *   Hyoi Pear is one a slot;
 * - a delivery is one a slot.
 */

const SLOTS = 8;

export type TwwBag = 'spoils-bag' | 'bait-bag' | 'delivery-bag';

export interface TwwBagItem {
    readonly itemNo: number;
    readonly id: string;
    readonly label: string;
    readonly short: string;
    readonly bag: TwwBag;
    /** the menu's picture of it in res/Msg/itemicon.arc */
    readonly texture: string;
    /** the guide row that says what it is for (a decoration shares one) */
    readonly guide: string;
}

const spoil = (itemNo: number, id: string, label: string, short: string, n: number): TwwBagItem => ({
    itemNo, id, label, short, bag: 'spoils-bag', texture: `beast_0${n}.bti`, guide: id,
});
const deliveryNo = (n: number) => `delivery_${String(n).padStart(2, '0')}.bti`;
const decoration = (itemNo: number, id: string, label: string, short: string, n: number): TwwBagItem => ({
    itemNo, id, label, short, bag: 'delivery-bag', texture: deliveryNo(n), guide: 'decorations',
});
const letter = (itemNo: number, id: string, label: string, short: string, n: number): TwwBagItem => ({
    itemNo, id, label, short, bag: 'delivery-bag', texture: deliveryNo(n), guide: id,
});

/** Every kind the bags hold, in each bag's own order (dBeastIdx for the spoils, item number for the rest). */
export const TWW_BAG_ITEMS: readonly TwwBagItem[] = [
    /* dBeastIdx order: the count's index */
    spoil(0x45, 'skull-necklace', 'Skull Necklace', 'Skl', 1),
    spoil(0x46, 'boko-baba-seed', 'Boko Baba Seed', 'Seed', 2),
    spoil(0x47, 'golden-feather', 'Golden Feather', 'Fthr', 3),
    spoil(0x48, 'knights-crest', "Knight's Crest", 'Crst', 4),
    spoil(0x49, 'red-chu-jelly', 'Red Chu Jelly', 'RJly', 5),
    spoil(0x4a, 'green-chu-jelly', 'Green Chu Jelly', 'GJly', 6),
    spoil(0x4b, 'blue-chu-jelly', 'Blue Chu Jelly', 'BJly', 7),
    spoil(0x1f, 'joy-pendant', 'Joy Pendant', 'Joy', 8),
    { itemNo: 0x82, id: 'all-purpose-bait', label: 'All-Purpose Bait', short: 'Bait', bag: 'bait-bag', texture: 'bait_01.bti', guide: 'all-purpose-bait' },
    { itemNo: 0x83, id: 'hyoi-pear', label: 'Hyoi Pear', short: 'Pear', bag: 'bait-bag', texture: 'bait_02.bti', guide: 'hyoi-pear' },
    decoration(0x8c, 'town-flower', 'Town Flower', 'TFlw', 1),
    decoration(0x8d, 'sea-flower', 'Sea Flower', 'SFlw', 2),
    decoration(0x8e, 'exotic-flower', 'Exotic Flower', 'EFlw', 3),
    decoration(0x8f, 'heros-flag', "Hero's Flag", 'HFlg', 4),
    decoration(0x90, 'big-catch-flag', 'Big Catch Flag', 'CFlg', 5),
    decoration(0x91, 'big-sale-flag', 'Big Sale Flag', 'SFlg', 6),
    decoration(0x92, 'pinwheel', 'Pinwheel', 'Pin', 7),
    decoration(0x93, 'sickle-moon-flag', 'Sickle Moon Flag', 'MFlg', 8),
    decoration(0x94, 'skull-tower-idol', 'Skull Tower Idol', 'SIdl', 9),
    decoration(0x95, 'fountain-idol', 'Fountain Idol', 'FIdl', 10),
    decoration(0x96, 'postman-statue', 'Postman Statue', 'PSta', 11),
    decoration(0x97, 'shop-guru-statue', 'Shop Guru Statue', 'GSta', 12),
    letter(0x98, 'fathers-letter', "Father's Letter", 'FLtr', 13),
    letter(0x99, 'note-to-mom', 'Note to Mom', 'Note', 14),
    letter(0x9a, 'maggies-letter', "Maggie's Letter", 'MLtr', 15),
    letter(0x9b, 'moblins-letter', "Moblin's Letter", 'BLtr', 16),
    letter(0x9c, 'cabana-deed', 'Cabana Deed', 'Deed', 17),
    letter(0x9d, 'complimentary-id', 'Complimentary ID', 'ID', 18),
    letter(0x9e, 'fill-up-coupon', 'Fill-Up Coupon', 'Cpn', 19),
];

const bagItems = (bag: TwwBag) => TWW_BAG_ITEMS.filter(i => i.bag === bag);
const SPOILS = bagItems('spoils-bag');
const BY_NO = new Map(TWW_BAG_ITEMS.map(i => [i.itemNo, i]));

/** The counter of a bag item's count. */
export const bagCountId = (id: string): string => `bag:${id}`;

/* an item number the bag can't hold (a hacked save's) is no item of its grid, so its slot adds
 * nothing and the rest of the bags still read (fail-loud.md, "The game's own value") */
function findBagItem(bag: TwwBag, itemNo: number): TwwBagItem | undefined {
    const found = BY_NO.get(itemNo);
    return found?.bag === bag ? found : undefined;
}

/* another bag's item in this bag's slot: the game holds it there, which no grid of ours draws */
function findStrayBagItem(bag: TwwBag, itemNo: number): TwwBagItem | undefined {
    const found = BY_NO.get(itemNo);
    return found && found.bag !== bag ? found : undefined;
}

/** Whether a spoil was ever got, though the last of them has left the bag. */
export function spoilGotBy(id: string): Condition {
    const no = SPOILS.findIndex(s => s.id === id);
    guard(no >= 0, `wind-waker: no spoil ${id}`);
    return spoilGot(no);
}

export interface BagRead {
    /** the bag items held */
    readonly held: string[];
    /** each held item's count */
    readonly counts: Record<string, number>;
    /** bag items found in another bag's slot (a hacked save's) and in none of their own: not
     * tracked, never not held. A number no bag item has names nothing, so it adds nothing. */
    readonly unread: string[];
}

/** What the three bags hold, from dSv_player_c's bytes, each count as the game holds it. */
export function readBags(p: Bytes): BagRead {
    const counts: Record<string, number> = {};
    const add = (it: TwwBagItem, n: number) => (counts[bagCountId(it.id)] = (counts[bagCountId(it.id)] ?? 0) + n);
    const strays = new Set<string>();
    for (let i = 0; i < SLOTS; i++) {
        for (const [bag, at] of [['spoils-bag', O.beast], ['bait-bag', O.bait], ['delivery-bag', O.reserve]] as const) {
            const stray = findStrayBagItem(bag, p.readUInt8(O.bagItem + at + i));
            if (stray) strays.add(stray.id);
        }
        const beast = findBagItem('spoils-bag', p.readUInt8(O.bagItem + O.beast + i));
        if (beast) counts[bagCountId(beast.id)] = p.readUInt8(O.bagItemRecord + O.beastNum + SPOILS.indexOf(beast));
        const bait = findBagItem('bait-bag', p.readUInt8(O.bagItem + O.bait + i));
        if (bait) add(bait, bait.id === 'hyoi-pear' ? 1 : p.readUInt8(O.bagItemRecord + O.baitNum + i));
        const reserve = findBagItem('delivery-bag', p.readUInt8(O.bagItem + O.reserve + i));
        if (reserve) add(reserve, 1);
    }
    const held = TWW_BAG_ITEMS.filter(it => counts[bagCountId(it.id)] !== undefined).map(it => it.id);
    return { held, counts, unread: [...strays].filter(id => !held.includes(id)) };
}

/** The bag items, each with its count and picture. */
export const bagCatalogueItems = (): CatalogueItem[] =>
    TWW_BAG_ITEMS.map(it => ({ id: it.id, label: it.label, short: it.short, category: it.bag, icon: it.id, count: bagCountId(it.id) }));

/** Each bag's count as a counter (no max: a spoil holds 99, a bag's other kinds share eight slots). */
export const bagCounters = () => TWW_BAG_ITEMS.map(it => ({ id: bagCountId(it.id), label: it.label, icon: it.id }));

/** The pictures, by icon id. */
export const BAG_ICON_TEXTURES: Readonly<Record<string, string>> = Object.fromEntries(TWW_BAG_ITEMS.map(it => [it.id, it.texture]));

const BAG_TITLES: Readonly<Record<TwwBag, string>> = { 'spoils-bag': 'Spoils Bag', 'bait-bag': 'Bait Bag', 'delivery-bag': 'Delivery Bag' };
const BAG_COLUMNS = 6;

export const bagLayouts = (): CatalogueLayout[] =>
    (['spoils-bag', 'bait-bag', 'delivery-bag'] as const).map(bag => ({
        kind: 'slotGrid',
        id: bag,
        title: BAG_TITLES[bag],
        columns: BAG_COLUMNS,
        slots: bagItems(bag).map(i => i.id),
    }));

const GUIDE_ROWS: ReadonlyMap<string, BagItemGuide> = new Map(BAGS.flatMap(b => b.items).map(g => [g.id, g]));

function getGuideRow(id: string): BagItemGuide {
    const row = GUIDE_ROWS.get(id);
    if (!row) throw new Error(`wind-waker: the bag guide has no ${id}`);
    return row;
}

/** A tapped bag slot's entry: what it is for, and where it comes from. */
export const bagItemGuide = (): ReferenceEntry[] =>
    TWW_BAG_ITEMS.map(it => {
        const g = getGuideRow(it.guide);
        const route = g.from && g.to ? ` From ${g.from}, to ${g.to}.` : '';
        /* the bag itself is the slot's own grid: the needs are what getting the thing takes */
        const needs = g.needItems.filter(id => id !== it.bag);
        return item(it.id, it.label, `${g.usedFor}${route}`, g.foundAt, {
            ...(needs.length > 0 ? { needs } : {}),
            ...(g.needsText ? { needsText: g.needsText } : {}),
            ...(g.reward ? { reward: g.reward } : {}),
        });
    });
