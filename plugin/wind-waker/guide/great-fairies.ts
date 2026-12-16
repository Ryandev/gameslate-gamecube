/*
 * Every Great Fairy and the Queen of Fairies: the island, how to get in, and the upgrade she gives.
 * Our own words, cut from the git-ignored private/wind-waker/master-great-fairies.md and checked with
 * `gameslate-plugin overlap`. Numbers follow the game's fountain stages (Fairy01 to Fairy06); the
 * Big Octo's fairy and the Queen have no fountain stage of their own. Wallet, bomb bag and quiver
 * fairies each give the next size up, so the first one you reach gives the first step.
 */

export type FairyUpgrade = 'wallet' | 'bomb-bag' | 'quiver' | 'magic' | 'fire-and-ice-arrows';

export interface GreatFairyGuide {
    /** a stable kebab id: 'fairy-outset-island' */
    readonly id: string;
    /** the fountain's stage number (Fairy01-06) where the game has one; absent for the Octo fairy and the Queen */
    readonly stageNo?: number;
    /** short name for the row */
    readonly name: string;
    /** the island or reef she is on */
    readonly island: string;
    /** the chart-grid square, letter A-G and number 1-7 */
    readonly square: string;
    /** what she gives, as the kind of upgrade */
    readonly upgrade: FairyUpgrade;
    /** the upgrade in words, with the sizes it goes between */
    readonly gives: string;
    /** how to get in and find her, one to three sentences, second person */
    readonly where: string;
    /** catalogue item ids it takes */
    readonly needItems: readonly string[];
    /** true for a fairy a save can lose for good (none the sources name) */
    readonly missable?: boolean;
}

const WALLET = 'A bigger wallet: 1,000 Rupees on the first visit to a wallet fairy, 5,000 on the second.';
const BOMB_BAG = 'A bigger bomb bag: 60 Bombs on the first visit to a bomb-bag fairy, 99 on the second.';
const QUIVER = 'A bigger quiver: 60 arrows on the first visit to a quiver fairy, 99 on the second.';

export const GREAT_FAIRIES: readonly GreatFairyGuide[] = [
    {
        id: 'fairy-outset-island',
        stageNo: 4,
        name: 'Outset Island’s fairy',
        island: 'Outset Island',
        square: 'B-7',
        upgrade: 'wallet',
        gives: WALLET,
        where: 'In the woods up the hill: glide over the broken bridge with the Deku Leaf and bomb the rock that blocks the way down.',
        needItems: ['deku-leaf', 'bombs'],
    },
    {
        id: 'fairy-northern-fairy-island',
        stageNo: 1,
        name: 'Northern Fairy Island’s fairy',
        island: 'Northern Fairy Island',
        square: 'C-1',
        upgrade: 'wallet',
        gives: WALLET,
        where: 'Inside the big shell on the island. Carry Bombs in case a rock blocks the entrance.',
        needItems: ['bombs'],
    },
    {
        id: 'fairy-eastern-fairy-island',
        stageNo: 2,
        name: 'Eastern Fairy Island’s fairy',
        island: 'Eastern Fairy Island',
        square: 'E-3',
        upgrade: 'bomb-bag',
        gives: BOMB_BAG,
        where: 'A Bomb clears the rock that blocks the shell; go in once it’s gone.',
        needItems: ['bombs'],
    },
    {
        id: 'fairy-western-fairy-island',
        stageNo: 3,
        name: 'Western Fairy Island’s fairy',
        island: 'Western Fairy Island',
        square: 'A-3',
        upgrade: 'quiver',
        gives: QUIVER,
        where: 'Hit the switch beside the shell with the Skull Hammer to put out the flames over the entrance.',
        needItems: ['skull-hammer'],
    },
    {
        id: 'fairy-thorned-fairy-island',
        stageNo: 5,
        name: 'Thorned Fairy Island’s fairy',
        island: 'Thorned Fairy Island',
        square: 'G-4',
        upgrade: 'quiver',
        gives: QUIVER,
        where: 'Pound all three stakes near the shell with the Skull Hammer to clear the thorns from the entrance.',
        needItems: ['skull-hammer'],
    },
    {
        id: 'fairy-southern-fairy-island',
        stageNo: 6,
        name: 'Southern Fairy Island’s fairy',
        island: 'Southern Fairy Island',
        square: 'D-6',
        upgrade: 'bomb-bag',
        gives: BOMB_BAG,
        where: 'Blow up the barricade over the shell’s entrance with a Bomb.',
        needItems: ['bombs'],
    },
    {
        id: 'fairy-two-eye-reef',
        name: 'Two-Eye Reef’s fairy',
        island: 'Two-Eye Reef',
        square: 'D-7',
        upgrade: 'magic',
        gives: 'Your magic meter doubles.',
        where: 'A Big Octo swallowed her. Look for circling seagulls in the square and sail close. Then shoot out all of the Octo’s eyes with the boat’s cannon, the Boomerang or arrows to free her.',
        needItems: [],
    },
    {
        id: 'fairy-queen-mother-and-child',
        name: 'The Queen of Fairies',
        island: 'Mother and Child Isles',
        square: 'B-2',
        upgrade: 'fire-and-ice-arrows',
        gives: 'Fire and Ice Arrows for the bow.',
        where: 'Warp in with the Ballad of Gales, which only works once Aryll has been rescued from the Forsaken Fortress; she is on the larger isle.',
        needItems: ['ballad-of-gales', 'bow'],
    },
];
