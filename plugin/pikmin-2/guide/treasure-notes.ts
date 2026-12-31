import type { Colour } from '../stages.js';

/*
 * How each treasure above ground is fetched, in our own words: where it is without naming it, how
 * many it takes and what is in the way. How many is the disc's own number, and so is what the way
 * home goes through (tools/disc.test.ts compares them).
 */

export interface TreasureNotes {
    readonly id: string;
    /** the id of the area it is in */
    readonly area: string;
    /** said while he hasn't got it, so it doesn't name it */
    readonly where: string;
    /** the fewest who can lift it */
    readonly least: number;
    /** a colour it can't be done without which he may not have met: told of only once he has */
    readonly only?: Extract<Colour, 'purple' | 'white'>;
    /** the way home goes through water that stays */
    readonly wet?: true;
    /** it lies higher than anyone walks: any Pikmin can be thrown up to it, only yellow ones, or a seesaw block lifts them */
    readonly up?: 'throw' | 'yellow' | 'seesaw';
    readonly how: string;
}

export const TREASURE_NOTES: readonly TreasureNotes[] = [
    { id: 'treasure-142', area: 'valley-of-repose', where: 'West of the ship, past the first paper bag', least: 20, how: 'Set Pikmin on the bag until it lies flat. Part of the treasure is in the ground: put them on it, and they dig it out.' },
    { id: 'treasure-87', area: 'valley-of-repose', where: 'At the west end, past the second paper bag', least: 35, how: 'The second bag takes more than the first, the weight of 35. Nothing guards what lies behind.' },
    { id: 'treasure-47', area: 'valley-of-repose', where: 'On a height in the west', least: 25, up: 'throw', how: 'It lies in a hollow, and the slopes round it are too steep to climb. Go up as far as you can on its north-east side and throw Pikmin over the edge: they slide down to it. Yellow ones fly higher and get over most easily. The way home is over the two paper bags.' },
    { id: 'treasure-73', area: 'valley-of-repose', where: 'In the north-west, where a big one sleeps', least: 30, how: 'The sleeper has it, and it burns whoever touches it: only red Pikmin can fight it. Come from behind. The way home is over the two paper bags.' },
    { id: 'treasure-71', area: 'valley-of-repose', where: 'On the heights in the far north', least: 30, up: 'throw', how: 'What floats there blows the flowers off your Pikmin, and something in the ground spits boulders. Beat both, then throw Pikmin up to it from the east side. The way home is over the two paper bags; blue ones by themselves take a shorter one, through the white gate, over the long bridge and through the pond.' },
    { id: 'treasure-157', area: 'valley-of-repose', where: 'In the ground, north-east of the ship', least: 4, only: 'white', how: 'They find it by themselves when they come near. The way home is dry.' },
    { id: 'treasure-62', area: 'valley-of-repose', where: 'In the ground on a ledge north of the ship', least: 5, only: 'white', how: 'They find it by themselves when they come near. The way home goes through the pond: have blue Pikmin knock out the clog in it first, and the water runs off.' },

    { id: 'treasure-42', area: 'awakening-wood', where: 'On the grass in the south', least: 5, how: 'One of the flowers near it is no flower, and a big one sleeps to the north of it. Go round them or beat them, then carry.' },
    { id: 'treasure-155', area: 'awakening-wood', where: 'On a ledge at the east edge', least: 15, up: 'throw', how: 'Throw Pikmin up to it from the ground on its west side. Nothing guards it, and nothing is in the way home.' },
    { id: 'treasure-173', area: 'awakening-wood', where: 'On something high behind the black gate', least: 6, up: 'throw', how: 'The black gate has to be down. It lies too high to walk to: throw Pikmin up from the east side, where the ground is highest.' },
    { id: 'treasure-185', area: 'awakening-wood', where: 'In the south-west, across the water', least: 15, up: 'throw', how: 'It lies high over the water’s edge. Throw Pikmin up from the low ground east to north-east of it, where the edge dips, or stand on the seesaw block below it and have the other captain throw more Pikmin on its partner than you have with you. Build the short bridge, and any colour can carry it over. Frogs by the water jump on whoever is under them.' },
    { id: 'treasure-44', area: 'awakening-wood', where: 'Past the pond in the far north', least: 10, wet: true, how: 'The black gate has to be down, and the electric one behind it: that takes yellow Pikmin.' },
    { id: 'treasure-130', area: 'awakening-wood', where: 'In the ground on something high, south of the ship', least: 10, only: 'white', up: 'throw', how: 'Throw them up from the north-east side, where it is lowest. They find it by themselves when they come near.' },
    { id: 'kit-11', area: 'awakening-wood', where: 'In the far west, across the long bridge', least: 101, only: 'purple', how: 'Build the bridge first. Part of it is in the ground: any Pikmin dig it out.' },

    { id: 'treasure-72', area: 'perplexing-pool', where: 'In the lake east of the ship, where a big one crawls', least: 3, how: 'The one in the lake has it. It is under water until the clog in the south-east is out, so bring blue Pikmin, and stay behind it.' },
    { id: 'treasure-118', area: 'perplexing-pool', where: 'On a ledge in the far north, beyond the water', least: 20, wet: true, up: 'seesaw', how: 'The ledge is too high to throw blue Pikmin onto. A row of seesaw blocks stands in the water before it: stand on one with them, and more Pikmin on its partner lift you. The long bridge in the middle of the area has to be built for the way home.' },
    { id: 'treasure-172', area: 'perplexing-pool', where: 'High up in the north-east', least: 15, up: 'yellow', how: 'It lies on top of a tall block, too high for all but yellow Pikmin: throw them up from the north side. The long bridge in the middle of the area has to be built for the way home.' },
    { id: 'treasure-140', area: 'perplexing-pool', where: 'In the north-west, behind an electric gate', least: 15, wet: true, how: 'Yellow Pikmin knock the gate down.' },
    { id: 'treasure-77', area: 'perplexing-pool', where: 'On the tall stump in the middle of the north', least: 10, up: 'yellow', how: 'It is too high for all but yellow Pikmin. Throw them up until there are enough to lift it.' },
    { id: 'treasure-152', area: 'perplexing-pool', where: 'In the ground at the bottom of the lake', least: 20, only: 'white', how: 'They drown there, so the water has to go first: have yellow Pikmin knock down the electric gate at the east side, and blue ones the clog behind it.' },
    { id: 'treasure-53', area: 'perplexing-pool', where: 'In the ground south-west of the ship', least: 20, only: 'white', wet: true, how: 'They can walk to it and dig it out, but they drown on the way home. Call them off, and let the blue ones carry.' },

    { id: 'treasure-76', area: 'wistful-wild', where: 'On the west side, not far from the ship', least: 1000, only: 'purple', how: 'Nothing is in the way home but its weight: all hundred outside have to be purple.' },
    { id: 'treasure-50', area: 'wistful-wild', where: 'At the far end of the path in the south', least: 7, how: 'Yellow Pikmin knock down the electric gate on the path. Something that spits boulders guards the end. The way home goes through the pond: blue Pikmin knock out the clog in it, and the water runs off.' },
    { id: 'treasure-183', area: 'wistful-wild', where: 'In the east, where a big one sleeps', least: 10, how: 'The sleeper has it, and it wakes at a sound: throw from behind, and many at once. The long bridge has to be built and the black gate beside the gas knocked down.' },
    { id: 'treasure-45', area: 'wistful-wild', where: 'In the east, half in the ground', least: 5, how: 'Any Pikmin dig it out. The long bridge has to be built and the black gate beside the gas knocked down.' },
    { id: 'treasure-27', area: 'wistful-wild', where: 'In the south-east, among some flowers', least: 4, how: 'One of the flowers has it, and bites. Send in a few and call them back when it rises, then throw the rest at it from behind. Both black gates are on a dry way home.' },
];
