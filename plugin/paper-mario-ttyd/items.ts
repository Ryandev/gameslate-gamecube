/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the partners' order and the badges' numbers (include/party_member.h, include/mario/mario_pouch.h) */

/* What the pack lists of what Mario has: who travels with him, his badges and his things, by the game's own names and numbers. */

export interface Named {
    /** the game's own number for it */
    readonly no: number;
    readonly id: string;
    readonly name: string;
}

const idOf = (name: string): string => name.toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const named = (rows: readonly (readonly [number, string])[]): Named[] => rows.map(([no, name]) => ({ no, id: idOf(name), name }));
/* things whose numbers follow one another, from the first */
const inRow = (first: number, names: readonly string[]): Named[] => named(names.map((name, i) => [first + i, name]));

export const PARTNERS: readonly Named[] = named([[1, 'Goombella'], [2, 'Koops'], [3, 'Bobbery'], [4, 'Yoshi'], [5, 'Flurrie'], [6, 'Vivian'], [7, 'Ms. Mowz']]);

export const BADGES: readonly Named[] = named([
    [240, 'Power Jump'], [241, 'Multibounce'], [242, 'Power Bounce'], [243, 'Tornado Jump'], [244, 'Shrink Stomp'], [245, 'Sleepy Stomp'],
    [246, 'Soft Stomp'], [247, 'Power Smash'], [248, 'Quake Hammer'], [249, 'Hammer Throw'], [250, 'Piercing Blow'], [251, 'Head Rattle'],
    [252, 'Fire Drive'], [253, 'Ice Smash'], [254, 'Double Dip'], [255, 'Double Dip P'], [256, 'Charge'], [257, 'Charge P'], [258, 'Super Appeal'],
    [259, 'Super Appeal P'], [260, 'Power Plus'], [261, 'Power Plus P'], [262, 'P-Up, D-Down'], [263, 'P-Up, D-Down P'], [264, 'All or Nothing'],
    [265, 'All or Nothing P'], [266, 'Mega Rush'], [267, 'Mega Rush P'], [268, 'Power Rush'], [269, 'Power Rush P'], [270, 'P-Down, D-Up'],
    [271, 'P-Down, D-Up P'], [272, 'Last Stand'], [273, 'Last Stand P'], [274, 'Defend Plus'], [275, 'Defend Plus P'], [276, 'Damage Dodge'],
    [277, 'Damage Dodge P'], [278, 'HP Plus'], [279, 'HP Plus P'], [280, 'FP Plus'], [281, 'Flower Saver'], [282, 'Flower Saver P'],
    [283, 'Ice Power'], [284, 'Spike Shield'], [285, 'Feeling Fine'], [286, 'Feeling Fine P'], [287, 'Zap Tap'], [288, 'Double Pain'],
    [289, 'Jumpman'], [290, 'Hammerman'], [291, 'Return Postage'], [292, 'Happy Heart'], [293, 'Happy Heart P'], [294, 'Happy Flower'],
    [295, 'HP Drain'], [296, 'HP Drain P'], [297, 'FP Drain'], [298, 'FP Drain P'], [299, 'Close Call'], [300, 'Close Call P'], [301, 'Pretty Lucky'],
    [302, 'Pretty Lucky P'], [303, 'Lucky Day'], [304, 'Lucky Day P'], [305, 'Refund'], [306, 'Pity Flower'], [307, 'Pity Flower P'],
    [308, 'Quick Change'], [309, 'Peekaboo'], [310, 'Timing Tutor'], [311, 'Heart Finder'], [312, 'Flower Finder'], [313, 'Money Money'],
    [314, 'Item Hog'], [315, 'Attack FX R'], [316, 'Attack FX B'], [317, 'Attack FX G'], [318, 'Attack FX Y'], [319, 'Attack FX P'],
    [320, 'Chill Out'], [321, 'First Attack'], [322, 'Bump Attack'], [323, 'Slow Go'], [324, 'Simplifier'], [325, 'Unsimplifier'],
    [326, 'Lucky Start'], [327, 'L Emblem'], [328, 'W Emblem'], [329, 'Triple Dip'],
]);

/** What each badge costs to wear, in Badge Points, from the first badge on. */
const BADGE_COSTS = [
    1, 1, 3, 2, 1, 1, 1, 1, 2, 1, 1, 1, 3, 1, 3, 3, 1, 1, 1, 1, 6, 6, 2, 2, 4, 4, 1, 1, 1, 1, 2, 2, 1, 1, 5, 5, 2, 2, 3, 6, 3, 4, 4, 1, 3, 4, 4, 3, 0, 2, 2, 7, 2, 2, 2,
    1, 1, 1, 2, 1, 1, 2, 2, 7, 7, 1, 3, 3, 7, 2, 1, 3, 3, 5, 3, 0, 0, 0, 0, 0, 1, 1, 5, 0, 1, 1, 4, 0, 0, 6,
] as const;

export const costOf = (badge: Named): number => BADGE_COSTS[badge.no - (BADGES[0]?.no ?? 0)] ?? 0;
/** A badge among those he wears. */
export const wornId = (badge: Named): string => `worn-${badge.id}`;

/** A partner at each rank: as she joins, and after one and two trips to Merlon. */
export const RANKS = ['', 'super', 'ultra'] as const;
export const rankId = (partner: Named, rank: number): string => [partner.id, RANKS[rank]].filter(Boolean).join('-');

/** What he can carry twenty of, in the menus' numbers; the badge has the plain name of HP Drain. */
export const ITEMS: readonly Named[] = [
    ...inRow(128, [
        'Thunder Bolt', 'Thunder Rage', 'Shooting Star', 'Ice Storm', 'Fire Flower', 'Earth Quake', 'Boo’s Sheet', 'Volt Shroom', 'Repel Cape', 'Ruin Powder', 'Sleepy Sheep',
        'POW Block', 'Stopwatch', 'Dizzy Dial', 'Power Punch', 'Courage Shell',
    ]),
    { no: 144, id: 'hp-drain-item', name: 'HP Drain' },
    ...inRow(145, [
        'Trade Off', 'Mini Mr. Mini', 'Mr. Softener', 'Mushroom', 'Super Shroom', 'Ultra Shroom', 'Life Shroom', 'Dried Shroom', 'Tasty Tonic', 'Honey Syrup', 'Maple Syrup',
        'Jammin’ Jelly', 'Slow Shroom', 'Gradual Syrup', 'Hot Dog', 'Cake', 'Point Swap', 'Fright Mask', 'Mystery', 'Inn Coupon', 'Whacka Bump', 'Coconut', 'Dried Bouquet',
        'Mystic Egg', 'Golden Leaf', 'Keel Mango', 'Fresh Pasta', 'Cake Mix', 'Hot Sauce', 'Turtley Leaf', 'Horsetail', 'Peachy Peach', 'Spite Pouch',
    ]),
    ...inRow(179, [
        'Shroom Fry', 'Shroom Roast', 'Shroom Steak', 'Mistake', 'Honey Shroom', 'Maple Shroom', 'Jelly Shroom', 'Honey Super', 'Maple Super', 'Jelly Super', 'Honey Ultra',
        'Maple Ultra', 'Jelly Ultra', 'Spicy Soup', 'Zess Dinner', 'Zess Special', 'Zess Deluxe', 'Zess Dynamite', 'Zess Tea', 'Space Food', 'Icicle Pop', 'Zess Frappe',
        'Snow Bunny', 'Coconut Bomb', 'Courage Meal', 'Shroom Cake', 'Shroom Crepe', 'Mousse Cake', 'Fried Egg', 'Fruit Parfait', 'Egg Bomb', 'Ink Pasta', 'Spaghetti',
        'Shroom Broth', 'Poison Shroom', 'Choco Cake', 'Mango Delight', 'Love Pudding', 'Meteor Meal', 'Trial Stew', 'Couple’s Cake', 'Inky Sauce', 'Omelette Meal',
        'Koopa Tea', 'Koopasta', 'Spicy Pasta', 'Heartful Cake', 'Peach Tart', 'Electro Pop', 'Fire Pop', 'Honey Candy', 'Coco Candy', 'Jelly Candy', 'Zess Cookie',
        'Healthy Salad', 'Koopa Bun', 'Fresh Juice',
    ]),
];
/** The dishes Zess T. cooks, which the game keeps a log of. */
export const FIRST_DISH = 179;
/** How many of an item he has. */
export const countId = (item: Named): string => `n.${item.id}`;

/** What the four black chests taught him, and the bag: things of the pouch that change what he can do. */
export const TRICKS: readonly Named[] = [
    { no: 2, id: 'paper-mode', name: 'Paper Mode' },
    { no: 4, id: 'plane-mode', name: 'Plane Mode' },
    { no: 3, id: 'tube-mode', name: 'Tube Mode' },
    { no: 5, id: 'boat-mode', name: 'Boat Mode' },
    { no: 1, id: 'strange-sack', name: 'Strange Sack' },
];
/** Each better pair takes over from the one before, which he can then still do. */
export const BOOTS: readonly Named[] = inRow(6, ['Boots', 'Super Boots', 'Ultra Boots']);
export const HAMMERS: readonly Named[] = inRow(9, ['Hammer', 'Super Hammer', 'Ultra Hammer']);
export const CRYSTAL_STARS: readonly Named[] = inRow(114, ['Diamond Star', 'Emerald Star', 'Gold Star', 'Ruby Star', 'Sapphire Star', 'Garnet Star', 'Crystal Star']);

/** What he carries for a while; a key that fits one door and a key that fits another are both just a Castle Key. */
export const KEY_ITEMS: readonly Named[] = [
    ...inRow(12, [
        'Castle Key', 'Castle Key', 'Castle Key', 'Castle Key', 'Red Key', 'Blue Key', 'Storage Key', 'Storage Key', 'Grotto Key', 'Shop Key', 'Steeple Key', 'Steeple Key',
        'Station Key', 'Station Key', 'Elevator Key', 'Elevator Key', 'Elevator Key', 'Card Key', 'Card Key', 'Card Key', 'Card Key', 'Black Key', 'Black Key', 'Black Key',
        'Black Key', 'Star Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key', 'Palace Key',
        'Palace Key', 'House Key', 'Magical Map', 'Contact Lens', 'Blimp Ticket', 'Train Ticket', 'Mailbox SP', 'Super Luigi', 'Super Luigi 2', 'Super Luigi 3', 'Super Luigi 4',
        'Super Luigi 5', 'Cookbook', 'Moon Stone', 'Sun Stone', 'Necklace', 'Puni Orb', 'Champ’s Belt', 'Poisoned Cake', 'Superbombomb',
    ]),
    { no: 68, id: 'letter-p', name: 'The Letter “p”' },
    ...inRow(69, [
        'Old Letter', 'Chuckola Cola', 'Skull Gem', 'Gate Handle', 'Wedding Ring', 'Galley Pot', 'Gold Ring', 'Shell Earrings', 'Autograph', 'Ragged Diary', 'Blanket',
        'Vital Paper', 'Briefcase', 'Goldbob Guide',
    ]),
    ...inRow(85, ['Cog', 'Data Disk']),
    ...inRow(91, ['Special Card', 'Platinum Card', 'Gold Card', 'Silver Card', 'Box', 'Magical Map', 'Dubious Paper', 'Routing Slip', 'Wrestling Mag', 'Present', 'Blue Potion', 'Red Potion', 'Orange Potion', 'Green Potion']),
    ...inRow(106, ['Lottery Pick', 'Battle Trunks', 'Up Arrow', 'Package']),
];
