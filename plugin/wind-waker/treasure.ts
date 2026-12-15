/*! Derived from zeldaret/tww (CC0-1.0): item numbers (d_item_data.h's dItemNo) */

/*
 * What a chest or a sunken treasure holds, by the game's item number (dItemNo), as the map's pins
 * name it. Item numbers are ids; the names are the items' own. A number this table lacks is still
 * a chest ("Chest"), never a guess at what's in it.
 */

const RUPEE_NAMES: ReadonlyArray<[number, string]> = [
    [0x01, 'Green Rupee'],
    [0x02, 'Blue Rupee'],
    [0x03, 'Yellow Rupee'],
    [0x04, 'Red Rupee'],
    [0x05, 'Purple Rupee'],
    [0x06, 'Orange Rupee'],
    [0x0f, 'Silver Rupee'],
];

/** dItemNo_HEART_PIECE_e, dItemNo_HEART_CONTAINER_e */
export const ITEM_HEART_PIECE = 0x07;
export const ITEM_HEART_CONTAINER = 0x08;
/** dItemNo_TRIFORCE1_e .. TRIFORCE8_e */
const TRIFORCE_FIRST = 0x61;
const TRIFORCE_LAST = 0x68;
/** dItemNo_TRIFORCE_MAP_1_e .. _8_e */
const TRIFORCE_CHART_FIRST = 0x79;
const TRIFORCE_CHART_LAST = 0x80;
/** dItemNo_TINGLE_STATUE_1_e .. _5_e */
const TINGLE_STATUE_FIRST = 0xa3;
const TINGLE_STATUE_LAST = 0xa7;
/** dItemNo_COLLECT_MAP_61_e .. COLLECT_MAP_01_e: the treasure charts */
const CHART_FIRST = 0xc2;
const CHART_LAST = 0xfe;

const NAMED: ReadonlyMap<number, string> = new Map<number, string>([
    ...RUPEE_NAMES,
    [ITEM_HEART_PIECE, 'Piece of Heart'],
    [ITEM_HEART_CONTAINER, 'Heart Container'],
    [0x0b, 'Bombs'],
    [0x0c, 'Bombs'],
    [0x0d, 'Bombs'],
    [0x0e, 'Bombs'],
    [0x10, 'Arrows'],
    [0x11, 'Arrows'],
    [0x12, 'Arrows'],
    [0x15, 'Small Key'],
    [0x1f, 'Joy Pendant'],
    [0x20, 'Telescope'],
    [0x21, 'Tingle Tuner'],
    [0x22, 'Wind Waker'],
    [0x23, 'Picto Box'],
    [0x24, 'Spoils Bag'],
    [0x25, 'Grappling Hook'],
    [0x26, 'Deluxe Picto Box'],
    [0x27, "Hero's Bow"],
    [0x28, 'Power Bracelets'],
    [0x29, 'Iron Boots'],
    [0x2a, 'Magic Armor'],
    [0x2c, 'Bait Bag'],
    [0x2d, 'Boomerang'],
    [0x2f, 'Hookshot'],
    [0x30, 'Delivery Bag'],
    [0x31, 'Bombs'],
    [0x33, 'Skull Hammer'],
    [0x34, 'Deku Leaf'],
    [0x35, 'Fire and Ice Arrows'],
    [0x36, 'Light Arrows'],
    [0x38, "Hero's Sword"],
    [0x3b, "Hero's Shield"],
    [0x3c, 'Mirror Shield'],
    [0x42, "Pirate's Charm"],
    [0x43, "Hero's Charm"],
    [0x45, 'Skull Necklace'],
    [0x46, 'Boko Baba Seed'],
    [0x47, 'Golden Feather'],
    [0x48, "Knight's Crest"],
    [0x49, 'Red Chu Jelly'],
    [0x4a, 'Green Chu Jelly'],
    [0x4b, 'Blue Chu Jelly'],
    [0x4c, 'Dungeon Map'],
    [0x4d, 'Compass'],
    [0x4e, 'Big Key'],
    [0x50, 'Empty Bottle'],
    [0xab, 'Wallet upgrade'],
    [0xac, 'Wallet upgrade'],
    [0xad, 'Bomb Bag upgrade'],
    [0xae, 'Bomb Bag upgrade'],
    [0xaf, 'Quiver upgrade'],
    [0xb0, 'Quiver upgrade'],
    [0xb2, 'Magic Meter upgrade'],
]);

/** The item's name, or undefined for a number the table doesn't name. */
export function findTreasureName(itemNo: number): string | undefined {
    /* TRIFORCE1_e is shard 1, the bit 0 of mTriforce the Quest Status reads */
    if (itemNo >= TRIFORCE_FIRST && itemNo <= TRIFORCE_LAST) return `Triforce Shard ${itemNo - TRIFORCE_FIRST + 1}`;
    if (itemNo >= TRIFORCE_CHART_FIRST && itemNo <= TRIFORCE_CHART_LAST) return 'Triforce Chart';
    if (itemNo >= TINGLE_STATUE_FIRST && itemNo <= TINGLE_STATUE_LAST) return 'Tingle Statue';
    if (itemNo >= CHART_FIRST && itemNo <= CHART_LAST) return 'Treasure Chart';
    return NAMED.get(itemNo);
}

export function getTreasureName(itemNo: number): string {
    const name = findTreasureName(itemNo);
    if (name === undefined) throw new Error(`wind-waker: no name for item 0x${itemNo.toString(16)}`);
    return name;
}

export const isHeart = (itemNo: number): boolean => itemNo === ITEM_HEART_PIECE || itemNo === ITEM_HEART_CONTAINER;
