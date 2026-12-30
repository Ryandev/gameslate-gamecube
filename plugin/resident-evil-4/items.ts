/* What Leon can hold that the pack names, by the game's number for it. A gun has one number for
 * each way it is fitted out. */

export interface HeldItem {
    readonly id: string;
    readonly name: string;
    readonly nos: readonly number[];
}

export const RE4_WEAPONS: readonly HeldItem[] = [
    { id: 'handgun', name: 'Handgun', nos: [0x23, 0x24] },
    { id: 'punisher', name: 'Punisher', nos: [0x21, 0x22] },
    { id: 'red9', name: 'Red9', nos: [0x25, 0x26] },
    { id: 'blacktail', name: 'Blacktail', nos: [0x27, 0x28] },
    { id: 'matilda', name: 'Matilda', nos: [0x03] },
    { id: 'broken-butterfly', name: 'Broken Butterfly', nos: [0x29] },
    { id: 'killer7', name: 'Killer7', nos: [0x2a, 0x2b] },
    { id: 'handcannon', name: 'Handcannon', nos: [0x37] },
    { id: 'shotgun', name: 'Shotgun', nos: [0x2c] },
    { id: 'riot-gun', name: 'Riot Gun', nos: [0x94] },
    { id: 'striker', name: 'Striker', nos: [0x2d] },
    { id: 'rifle', name: 'Rifle', nos: [0x2e, 0x6b, 0x99] },
    { id: 'rifle-semi-auto', name: 'Rifle (semi-auto)', nos: [0x2f, 0x51, 0x6c] },
    { id: 'tmp', name: 'TMP', nos: [0x30, 0x31, 0x32, 0x33] },
    { id: 'chicago-typewriter', name: 'Chicago Typewriter', nos: [0x34] },
    { id: 'mine-thrower', name: 'Mine Thrower', nos: [0x36, 0xab] },
    { id: 'rocket-launcher', name: 'Rocket Launcher', nos: [0x35, 0x17, 0x6d] },
];

export interface Supply {
    readonly counter: string;
    readonly name: string;
    readonly no: number;
    /** other numbers that count as the same */
    readonly also?: readonly number[];
    /** the guns it goes in: what is loaded counts too, or a fight would show no shot until the reload */
    readonly guns?: readonly string[];
}

export const RE4_SUPPLIES: readonly Supply[] = [
    { counter: 'handgunAmmo', name: 'Handgun Ammo', no: 0x04, guns: ['handgun', 'punisher', 'red9', 'blacktail', 'matilda'] },
    { counter: 'shotgunShells', name: 'Shotgun Shells', no: 0x18, guns: ['shotgun', 'riot-gun', 'striker'] },
    { counter: 'rifleAmmo', name: 'Rifle Ammo', no: 0x07, guns: ['rifle', 'rifle-semi-auto'] },
    { counter: 'tmpAmmo', name: 'TMP Ammo', no: 0x20, guns: ['tmp'] },
    { counter: 'magnumAmmo', name: 'Magnum Ammo', no: 0x00, guns: ['broken-butterfly', 'killer7'] },
    { counter: 'handGrenades', name: 'Hand Grenades', no: 0x01 },
    { counter: 'incendiaryGrenades', name: 'Incendiary Grenades', no: 0x02 },
    { counter: 'flashGrenades', name: 'Flash Grenades', no: 0x0e },
    { counter: 'firstAidSprays', name: 'First Aid Sprays', no: 0x05 },
    { counter: 'greenHerbs', name: 'Green Herbs', no: 0x06 },
    { counter: 'redHerbs', name: 'Red Herbs', no: 0x19 },
    { counter: 'yellowHerbs', name: 'Yellow Herbs', no: 0x1c },
    { counter: 'mixedHerbs', name: 'Mixed Herbs', no: 0x15, also: [0x12, 0x13, 0x14, 0x16, 0xa8] },
];

const slug = (name: string): string =>
    name
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/-$/, '');

/** A thing's number, its name, and which of the menu's pictures is its. */
type Thing = readonly [no: number, name: string, picture: number];
interface Pictured extends HeldItem {
    readonly picture: number;
}
const thing = ([no, name, picture]: Thing): Pictured => ({ id: slug(name), name, nos: [no], picture });

export const supplyPicture = ({ name }: { readonly name: string }): string => slug(name);

/** What opens the way, in the story's order. */
export const RE4_KEYS: readonly Pictured[] = (
    [
        [0xa4, 'Emblem (Right half)', 58],
        [0xa5, 'Emblem (Left half)', 59],
        [0xa6, 'Hexagonal Emblem', 60],
        [0x3b, 'Insignia Key', 2],
        [0x3c, 'Round Insignia', 3],
        [0x8c, 'Camp Key', 38],
        [0x8b, 'Old Key', 37],
        [0x3d, 'False Eye', 4],
        [0xc4, 'Platinum Sword', 75],
        [0x80, 'Golden Sword', 81],
        [0xa7, 'Castle Gate Key', 62],
        [0xc3, 'Prison Key', 74],
        [0xa3, 'Gallery Key', 57],
        [0x1f, 'Goat Ornament', 79],
        [0x3a, 'Moonstone (Right half)', 82],
        [0x69, 'Moonstone (Left half)', 83],
        [0x7a, 'Blue Moonstone', 84],
        [0x1d, 'Stone Tablet', 77],
        [0x0f, 'Salazar Family Insignia', 61],
        [0x39, 'Serpent Ornament', 80],
        [0x1e, 'Lion Ornament', 78],
        [0x6f, 'Queen’s Grail', 25],
        [0x6e, 'King’s Grail', 24],
        [0x8d, 'Dynamite', 39],
        [0x7b, 'Key to the Mine', 85],
        [0x82, 'Stone of Sacrifice', 28],
        [0x84, 'Freezer Card Key', 30],
        [0x92, 'Waste Disposal Card Key', 76],
        [0x83, 'Storage Room Card Key', 29],
        [0x85, 'Piece of the Holy Beast, Panther', 31],
        [0x87, 'Piece of the Holy Beast, Eagle', 33],
        [0x86, 'Piece of the Holy Beast, Serpent', 32],
        [0x74, 'Emergency Lock Card Key', 56],
        [0x88, 'Jet-ski Key', 34],
    ] as const
).map(thing);

/** A treasure made for stones: it is worth more with them set, and most with all of them. */
export interface TreasureSet {
    readonly bare: Thing;
    readonly stones: readonly Thing[];
    /** the treasure with some of its stones, and last with all */
    readonly fitted: readonly Thing[];
}

const fittedOf = (name: string, first: number, last: number, picture: number, letters: readonly string[]): TreasureSet['fitted'] =>
    Array.from({ length: last - first + 1 }, (_, i) => [first + i, `${name} w/ (${letters[i] ?? ''})`, picture + i]);

const TWO_OF_THREE = (a: string, b: string, c: string): string[] => [a, b, c, `${a},${b}`, `${a},${c}`, `${b},${c}`, `${a},${b},${c}`];

export const RE4_SETS: readonly TreasureSet[] = [
    { bare: [0x5e, 'Beerstein', 13], stones: [[0x60, 'Red Catseye', 15], [0x5f, 'Green Catseye', 14], [0x61, 'Yellow Catseye', 16]], fitted: fittedOf('Beerstein', 0x62, 0x68, 17, TWO_OF_THREE('G', 'R', 'Y')) },
    { bare: [0xc6, 'Elegant Mask', 86], stones: [[0xc7, 'Green Gem', 87], [0xc8, 'Red Gem', 88], [0xc9, 'Purple Gem', 89]], fitted: fittedOf('Elegant Mask', 0xca, 0xd0, 90, TWO_OF_THREE('G', 'R', 'P')) },
    { bare: [0xb8, 'Butterfly Lamp', 63], stones: [[0xb9, 'Green Eye', 64], [0xba, 'Red Eye', 65], [0xbb, 'Blue Eye', 66]], fitted: fittedOf('Butterfly Lamp', 0xbc, 0xc2, 67, TWO_OF_THREE('G', 'R', 'B')) },
    { bare: [0x9a, 'Crown', 48], stones: [[0x9b, 'Crown Jewel', 49], [0x9c, 'Royal Insignia', 50]], fitted: [[0x9d, 'Crown with Jewels', 51], [0x9e, 'Crown with an insignia', 52], [0x9f, 'Salazar Family Crown', 53]] },
    { bare: [0xd1, 'Golden Lynx', 97], stones: [[0xd2, 'Green Stone of Judgment', 43], [0xd3, 'Red Stone of Faith', 45], [0xd4, 'Blue Stone of Treason', 46]], fitted: fittedOf('Golden Lynx', 0xd5, 0xdb, 98, TWO_OF_THREE('G', 'R', 'B')) },
];

const PLAIN_TREASURES: readonly Thing[] = [
    [0x57, 'Spinel', 6],
    [0x56, 'Velvet Blue', 5],
    [0xa1, 'Emerald', 55],
    [0x77, 'Ruby', 27],
    [0x58, 'Pearl Pendant', 7],
    [0x89, 'Dirty Pearl Pendant', 35],
    [0x59, 'Brass Pocket Watch', 8],
    [0x8a, 'Dirty Brass Pocket Watch', 36],
    [0x5a, 'Elegant Headdress', 9],
    [0x5b, 'Antique Pipe', 10],
    [0x5c, 'Gold Bangle w/ Pearls', 11],
    [0x5d, 'Amber Ring', 12],
    [0x8f, 'Gold Bangle', 40],
    [0x98, 'Illuminados Pendant', 54],
    [0x91, 'Mirror w/ Pearls & Rubies', 42],
    [0x96, 'Hourglass w/ gold decor', 47],
    [0x90, 'Elegant Perfume Bottle', 41],
    [0x93, 'Elegant Chessboard', 44],
    [0x70, 'Staff of Royalty', 26],
];

/** Every treasure a player can carry: those made for stones with them, then what is only to be sold. */
export const RE4_TREASURES: readonly Pictured[] = [...RE4_SETS.flatMap(s => [s.bare, ...s.fitted, ...s.stones]), ...PLAIN_TREASURES].map(thing);

/** More than one of these can be held at once, so their slot counts them. */
export const treasureCounter = (id: string): string => `held-${id}`;

/** The things with a picture of their own in the game's menu, and where in it. */
export const PICTURED: ReadonlyArray<{ readonly id: string; readonly picture: number }> = [...RE4_KEYS, ...RE4_TREASURES].map(({ id, picture }) => ({ id, picture }));

/** The things the game shows as a model, by the number of its file. */
export const MODELLED: ReadonlyArray<{ readonly id: string; readonly model: number }> = [
    ...RE4_WEAPONS.map(({ id, nos: [no] }) => ({ id, model: no ?? -1 })),
    ...RE4_SUPPLIES.map(s => ({ id: supplyPicture(s), model: s.no })),
];
