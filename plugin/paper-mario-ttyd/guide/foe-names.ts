import { actorLabelToSlug } from '@mabelguide/sdk';

/* The foes of the game's own Tattle Log by the number the game knows each by, for naming whoever the running game has in
 * sight. Their cards are made on the player's PC and go by the same names: counted.test.ts holds the two together. */
const NAMES: readonly (readonly [unit: number, title: string])[] = [
    [1, 'Goomba'], [2, 'Paragoomba'], [3, 'Spiky Goomba'], [4, 'Spinia'], [5, 'Spania'], [7, 'Gus'], [8, 'Blooper'], [11, 'Koopatrol'], [12, 'Magikoopa'],
    [14, 'Koopa Troopa'], [15, 'Paratroopa'], [16, 'Fuzzy'], [17, 'Dull Bones'], [18, 'Bald Cleft'], [19, 'Bristle'], [20, 'Gold Fuzzy'], [22, 'Red Bones'],
    [23, 'Hooktail'], [24, 'Dark Puff'], [25, 'Pale Piranha'], [26, 'Cleft'], [27, 'Pider'], [28, 'X-Naut'], [29, 'Yux'], [30, 'Mini-Yux'], [31, 'Beldam'],
    [32, 'Marilyn'], [33, 'Vivian'], [34, 'Magnus'], [37, 'KP Koopa'], [38, 'KP Paratroopa'], [39, 'Pokey'], [40, 'Lakitu'], [41, 'Spiny'], [42, 'H. Bald Cleft'],
    [43, 'Bob-omb'], [44, 'Bandit'], [45, 'Big Bandit'], [46, 'R. S. Buzzy'], [47, 'Shady Koopa'], [48, 'S. Paratroopa'], [49, 'R. Magikoopa'], [51, 'W. Magikoopa'],
    [53, 'G. Magikoopa'], [55, 'Dark Craw'], [56, 'Hammer Bro'], [57, 'Boomerang Bro'], [58, 'Fire Bro'], [59, 'Red Chomp'], [60, 'D. Koopatrol'], [61, 'Iron Cleft'],
    [62, 'Iron Cleft 2'], [63, 'Bowser'], [64, 'Rawk Hawk'], [65, 'Macho Grubba'], [66, 'Hyper Goomba'], [67, 'H. Paragoomba'], [68, 'H. S. Goomba'],
    [69, 'Crazee Dayzee'], [70, 'Amazy Dayzee'], [71, 'Hyper Cleft'], [72, 'Buzzy Beetle'], [73, 'Spike Top'], [74, 'Swooper'], [75, 'Boo'], [76, 'Atomic Boo'],
    [77, 'Creepy Steeple: ?????'], [84, 'Ember'], [85, 'Lava Bubble'], [86, 'Green Fuzzy'], [87, 'Flower Fuzzy'], [88, 'Putrid Piranha'], [89, 'Parabuzzy'],
    [90, 'Bill Blaster'], [91, 'Bullet Bill'], [92, 'Bulky Bob-omb'], [93, 'Cortez'], [99, 'Lord Crump'], [103, 'Ruff Puff'], [104, 'Poison Pokey'],
    [105, 'S. Parabuzzy'], [106, 'Dark Boo'], [107, 'Smorg'], [112, 'Ice Puff'], [113, 'Frost Piranha'], [114, 'Moon Cleft'], [115, 'Z-Yux'], [116, 'Mini-Z-Yux'],
    [117, 'X-Yux'], [118, 'Mini-X-Yux'], [119, 'X-Naut PhD'], [120, 'Elite X-Naut'], [121, 'Magnus 2.0'], [123, 'Swoopula'], [124, 'Phantom Ember'],
    [125, 'B. Bill Blaster'], [126, 'Bombshell Bill'], [127, 'Chain-Chomp'], [128, 'Dark Wizzerd'], [130, 'Dry Bones'], [131, 'Dark Bones'], [132, 'Gloomtail'],
    [133, 'Beldam 2'], [134, 'Marilyn 2'], [135, 'Doopliss'], [144, 'Bowser 2'], [145, 'Kammy Koopa'], [146, 'Grodus'], [147, 'Grodus X'], [150, 'Shadow Queen'],
    [153, 'Gloomba'], [154, 'Paragloomba'], [155, 'Spiky Gloomba'], [156, 'Dark Koopa'], [157, 'D. Paratroopa'], [158, 'Badge Bandit'], [159, 'Dark Lakitu'],
    [160, 'S. Blue Spiny'], [161, 'Wizzerd'], [162, 'Piranha Plant'], [163, 'Spunia'], [164, 'Arantula'], [165, 'Dark Bristle'], [166, 'Poison Puff'], [167, 'Swampire'],
    [168, 'Bob-ulk'], [169, 'Elite Wizzerd'], [171, 'Bonetail'],
];
export const FOE_TITLES: ReadonlyMap<number, string> = new Map(NAMES);

/** The card of a foe in the built notes, and its picture: the key the app makes of its name. */
export const foeKey = (title: string): string => actorLabelToSlug(title);
