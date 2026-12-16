/*
 * What the three bags can hold, one row per thing: the Spoils Bag's eight sorts, the Bait Bag's two
 * and the Delivery Bag's letters and papers. Our own words, cut from the git-ignored
 * private/wind-waker/master-bags.md and checked with `gameslate-plugin overlap`. GameCube game only.
 * A spoil or bait says where it is found and what it is for; a delivery says who it is from and
 * who it goes to.
 */

import type { Reward } from '@gameslate/sdk';

export type BagId = 'spoils-bag' | 'bait-bag' | 'delivery-bag';

export interface BagItemGuide {
    /** a stable kebab id: 'joy-pendant' */
    readonly id: string;
    /** the bag that holds it (a catalogue item id) */
    readonly bag: BagId;
    /** the item's name as the game shows it */
    readonly name: string;
    /** where it is found or bought, one sentence; what it takes goes in `needsText` */
    readonly foundAt: string;
    /** what getting it takes besides items, a sentence */
    readonly needsText?: string;
    /** what it is for: who takes it, or what it does; what that gives goes in `reward` */
    readonly usedFor: string;
    /** what handing it over gives: tiers where a count earns it */
    readonly reward?: Reward;
    /** a delivery only: who it is from */
    readonly from?: string;
    /** a delivery only: who it goes to */
    readonly to?: string;
    /** catalogue item ids it takes: the bag itself, and what getting it needs */
    readonly needItems: readonly string[];
    /** true for an item a save can lose for good (none the sources name) */
    readonly missable?: boolean;
}

export interface BagGuide {
    readonly id: BagId;
    readonly name: string;
    /** where the bag itself comes from, and what it holds in a line */
    readonly where: string;
    readonly items: readonly BagItemGuide[];
}

const spoil = (
    id: string,
    name: string,
    foundAt: string,
    usedFor: string,
    reward?: Reward,
    ...needItems: string[]
): BagItemGuide => ({
    id,
    bag: 'spoils-bag',
    name,
    foundAt,
    usedFor,
    ...(reward ? { reward } : {}),
    needItems: ['spoils-bag', ...needItems],
});

export const SPOILS: readonly BagItemGuide[] = [
    spoil('red-chu-jelly', 'Red Chu Jelly', 'Dropped by Red ChuChus, in the open and in dungeons.', 'Take it to Doc Bandam at the Chu Jelly Juice Shop on Windfall Island to have red (health) potion put on sale.'),
    spoil('green-chu-jelly', 'Green Chu Jelly', 'Dropped by Green ChuChus.', 'Doc Bandam turns it into green (magic) potion.'),
    spoil('blue-chu-jelly', 'Blue Chu Jelly', 'Dropped by the rare Blue ChuChus, which turn up on a handful of islands.', 'Doc Bandam turns it into blue potion, which restores both health and magic.'),
    spoil('boko-baba-seed', 'Boko Baba Seed', 'From Boko Baba plants, and in some chests.', 'Hollo, at the potion shop in Forest Haven, makes potion from the seeds and an empty bottle.', undefined, 'empty-bottle'),
    spoil('joy-pendant', 'Joy Pendant', 'Every Bokoblin carries one (steal it with the Grappling Hook); more lie in chests and pots.', 'Mrs. Marie trades for them, on Windfall Island.', [
        { count: 20, text: 'The Cabana Deed' },
        { count: 40, text: 'The Hero’s Charm' },
    ], 'grappling-hook'),
    spoil('knights-crest', 'Knight’s Crest', 'Dropped by Darknuts.', 'Bring them to Orca, back on Outset.', [{ count: 10, text: 'He teaches you the Hurricane Spin' }]),
    spoil('golden-feather', 'Golden Feather', 'Dropped by Kargoroks and Peahats.', 'Hand them to the Rito guard at Dragon Roost Island’s mail room.', [{ count: 20, text: 'A Piece of Heart, by post' }]),
    spoil('skull-necklace', 'Skull Necklace', 'Dropped by Moblins.', 'Two men on Windfall Island want them: a man by the Potion Shop, and the rich man once the Fortress rescue is done.', [
        { count: 3, text: 'A round of pig-catching, from the man by the Potion Shop' },
        { count: 20, text: 'Treasure Chart 2, from the rich man' },
    ]),
];

const bait = (id: string, name: string, foundAt: string, usedFor: string): BagItemGuide => ({
    id,
    bag: 'bait-bag',
    name,
    foundAt,
    usedFor,
    needItems: ['bait-bag'],
});

export const BAIT: readonly BagItemGuide[] = [
    bait('all-purpose-bait', 'All-Purpose Bait', 'Beedle’s shop ships sell it, in threes.', 'Drop it in the water for a Fishman: he fills in that square on your map and gives a hint. Drop it at a rat hole in a dungeon and the rat sells you things. On Outset, it also gets the big pig digging in the mud for treasure.'),
    bait('hyoi-pear', 'Hyoi Pear', 'Beedle’s shop ships sell it.', 'Call a seagull, which you steer to flip switches, snatch Rupees and pick up Pieces of Heart. Bumping into an enemy sends it off.'),
];

interface DeliveryFacts {
    readonly needsText?: string;
    readonly reward?: Reward;
}

const delivery = (
    id: string,
    name: string,
    foundAt: string,
    usedFor: string,
    from: string,
    to: string,
    facts: DeliveryFacts = {},
    ...needItems: string[]
): BagItemGuide => ({
    id,
    bag: 'delivery-bag',
    name,
    foundAt,
    usedFor,
    from,
    to,
    ...facts,
    needItems: ['delivery-bag', ...needItems],
});

export const DELIVERIES: readonly BagItemGuide[] = [
    delivery('fathers-letter', 'Father’s Letter', 'Medli, in a room upstairs in the Rito village on Dragon Roost Island.', 'A story delivery: hand it over in person in Komali’s room.', 'Medli', 'Prince Komali, in his room on the lower floor'),
    delivery('note-to-mom', 'Note to Mom', 'Baito, on Dragon Roost Island.', 'Post it; his mother’s reply arrives later.', 'Baito', 'his mother, Kashiko, by way of a mailbox', {
        needsText: 'He has joined the mail room, and you have sorted letters for him.',
        reward: 'A Piece of Heart, with her reply.',
    }),
    delivery('maggies-letter', 'Maggie’s Letter', 'Maggie, on Windfall Island.', 'Starts the exchange of letters with the Moblin she met in the cell.', 'Maggie', 'Moe the Moblin, by way of a mailbox', {
        needsText: 'The Fortress rescue done.',
    }),
    delivery('moblins-letter', 'Moblin’s Letter', 'Ilari, the Rito mailman, drinking at the Windfall cafe.', 'Bring it to Maggie.', 'Moe the Moblin, through Ilari', 'Maggie', {
        needsText: 'The day after you post Maggie’s Letter.',
        reward: 'A Piece of Heart.',
    }),
    delivery('cabana-deed', 'Cabana Deed', 'Mrs. Marie, at the school on Windfall Island.', 'Shown at the Private Oasis door, it makes you the owner and lets you in.', 'Mrs. Marie', 'the butler at the Private Oasis', {
        needsText: '20 Joy Pendants.',
    }, 'spoils-bag'),
    delivery('complimentary-id', 'Complimentary ID', 'Beedle, on his shop ships.', 'Hand it back to Beedle for his compliments, with no other prize.', 'Beedle', 'Beedle', {
        needsText: '30 things bought across his shops.',
    }),
    delivery('fill-up-coupon', 'Fill-Up Coupon', 'Beedle, on his shop ships.', 'Hand it to Beedle to refill your supplies when you run low.', 'Beedle', 'Beedle', {
        needsText: '60 things bought across his shops.',
    }),
    delivery('decorations', 'Decorations', 'Zunari on Windfall Island gives the Town Flower; each Goron trader hands you the next one in the chain.', 'Trade each one up to the next with the Goron traders on Bomb Island, Greatfish Isle and the Mother and Child Isles, then use them to fill Windfall Island’s 14 empty sockets.', 'Zunari, then the Goron traders', 'the Goron traders, then the sockets around Windfall Island'),
];

export const BAGS: readonly BagGuide[] = [
    {
        id: 'spoils-bag',
        name: 'Spoils Bag',
        where: 'Aboard Tetra’s ship, finish Niko’s rope-swinging challenge and open the chest he points to. Each of its eight kinds of spoil stacks as high as 99.',
        items: SPOILS,
    },
    {
        id: 'bait-bag',
        name: 'Bait Bag',
        where: 'Beedle’s boat circles Outset Island and sells it for 20 Rupees. It holds eight pieces of bait of the two kinds below, in any mix.',
        items: BAIT,
    },
    {
        id: 'delivery-bag',
        name: 'Delivery Bag',
        where: 'Quill, the postman, gives it to you in the Dragon Roost Island mail room. It carries the letters you have to hand over and papers from side quests.',
        items: DELIVERIES,
    },
];
