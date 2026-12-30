/*
 * The eight Triforce Shards: where each chart is, where its shard is sunk, and what reaching them
 * takes. Our own words, cut from the git-ignored private/wind-waker/master-triforce.md and checked
 * with `gameslate-plugin overlap`. GameCube game only (the HD remake hands some shards out directly).
 * The Triforce checklist's rows and the Inventory's shard slots both read this.
 */

export interface ShardGuide {
    /** the shard's number as the guides number it (Triforce Shard N), 1–8 */
    readonly no: number;
    /** a short row name of its own, e.g. "Greatfish Isle’s shard" (where it’s sunk) */
    readonly name: string;
    /** where its Triforce Chart is found (and what getting it takes) */
    readonly chart: string;
    /** the sea sector to sail to for the chart */
    readonly chartAt: string;
    /** the sea sector the shard is sunk in, once the chart is deciphered: a place, no stop */
    readonly sunk: string;
    /** catalogue item ids it takes, to get the chart and haul the shard up */
    readonly needItems: readonly string[];
    /** what getting the chart uses up: the chart's step asks for it, not the row that stays open until the shard is raised */
    readonly usedUp?: readonly string[];
}

export const SHARDS: readonly ShardGuide[] = [
    {
        no: 1,
        name: 'Greatfish Isle’s shard',
        chart: 'Islet of Steel: blow up the warship at its mouth, sail in, climb the stairs and play the Wind’s Requiem on the wind symbol to raise the chest.',
        chartAt: 'Islet of Steel',
        sunk: 'Greatfish Isle',
        needItems: ['bombs', 'grappling-hook', 'wind-waker', 'winds-requiem'],
    },
    {
        no: 2,
        name: 'Gale Isle’s shard',
        chart: 'Private Oasis, once you hold the Cabana Deed (Mrs. Marie gives it) in your Delivery Bag. Show it at the door, shoot the bar in the ceiling with the Grappling Hook to put out the fire, drop down the chimney into the sewer maze, smash the pegs with the Skull Hammer, and play the Requiem on the wind symbol at the end.',
        chartAt: 'Private Oasis',
        sunk: 'Gale Isle',
        needItems: ['cabana-deed', 'grappling-hook', 'delivery-bag', 'skull-hammer', 'wind-waker', 'winds-requiem'],
    },
    {
        no: 3,
        name: 'Stone Watcher Island’s shard',
        chart: 'Bird’s Peak Rock. First buy a Bait Bag and a few Hyoi Pears from Beedle’s shop ship at Outset Island: each flight uses one. At the rock, climb up with the Grappling Hook, shoot the Kargoroks, then summon a seagull with a pear and fly into every crystal switch. The gate opens; play the Requiem on the Triforce tile.',
        chartAt: "Bird's Peak Rock",
        sunk: 'Stone Watcher Island, southwest of the little island',
        needItems: ['bait-bag', 'grappling-hook', 'bow', 'wind-waker', 'winds-requiem'],
        usedUp: ['hyoi-pear'],
    },
    {
        no: 4,
        name: 'Outset Island’s shard',
        chart: 'The Ghost Ship, which only shows at night, at a different island for each moon phase. First fetch the Ghost Ship Chart from Diamond Steppe Island: Hookshot up its palm tree, drop into the hole and work through the warp cauldrons to the chest. Aboard the ship, beat the two Poes and the Wizzrobe, then open the chest.',
        chartAt: 'Diamond Steppe Island',
        sunk: 'Outset Island, just offshore',
        needItems: ['grappling-hook', 'hookshot'],
    },
    {
        no: 5,
        name: 'Cliff Plateau Isles’ shard',
        chart: 'Northwest of Needle Rock Isle: sink the golden gunboat among the patrol and haul up the chest it leaves on the sea floor.',
        chartAt: 'Needle Rock Isle',
        sunk: 'Cliff Plateau Isles',
        needItems: ['bombs', 'grappling-hook'],
    },
    {
        no: 6,
        name: 'Southern Triangle Island’s shard',
        chart: 'Savage Labyrinth, under Outset Island: ride the Deku Leaf across to the cliff with the stone head, heave it up with the Power Bracelets, drop in and clear thirty floors. Play the Requiem on the wind symbol after the thirtieth.',
        chartAt: 'Outset Island',
        sunk: 'Southern Triangle Island',
        needItems: ['grappling-hook', 'deku-leaf', 'power-bracelets', 'wind-waker', 'winds-requiem'],
    },
    {
        no: 7,
        name: 'Seven-Star Isles’ shard',
        chart: 'Stone Watcher Island has a big stone head: pick it up with the Power Bracelets, drop in, clear the battle rooms, beat the two knights, then play the Requiem on the blue emblem.',
        chartAt: 'Stone Watcher Island',
        sunk: 'Seven-Star Isles',
        needItems: ['grappling-hook', 'power-bracelets', 'wind-waker', 'winds-requiem'],
    },
    {
        no: 8,
        name: 'Two-Eye Reef’s shard',
        chart: 'Overlook Island: Hookshot up the palm trees to the hole in the cliff, clear the battle rooms, then play the Requiem on the wind crest in the treasure room.',
        chartAt: 'Overlook Island',
        sunk: 'Two-Eye Reef',
        needItems: ['grappling-hook', 'hookshot', 'wind-waker', 'winds-requiem'],
    },
];

/** The shard whose chart is aboard the Ghost Ship: the ship's own chart, fetched first, is a step of its own. */
export const GHOST_SHIP_SHARD = 4;

/** who deciphers the charts, and what that takes (one sentence; no price) */
export const DECIPHER =
    'Take each chart to Tingle on Tingle Island to be deciphered; he charges for every one.';

/** one-line summary of what a shard is for, for the item guide */
export const SHARD_SUMMARY = 'One of eight shards; together they make the Triforce of Courage whole.';

/** The sea sector a shard is sunk in, by its place's name (TWW_PLACES). */
export const shardSector = (s: ShardGuide): string => s.sunk.split(',')[0] ?? s.sunk;

/** A shard's whole way, for its checklist row: the chart, Tingle, then the salvage. */
export const shardWhere = (s: ShardGuide): string =>
    `${s.chart} ${DECIPHER} Then haul the shard up with the Grappling Hook at ${s.sunk}.`;
