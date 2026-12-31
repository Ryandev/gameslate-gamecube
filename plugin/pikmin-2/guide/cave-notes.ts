/*
 * What each cave asks for, in our own words: where its mouth is without naming the cave, how to get
 * to it, and on which sublevels what waits. The numbers are the disc's own (tools/disc.test.ts
 * compares them). That something big waits is said; what it is, never.
 */

export const DANGERS = ['fire', 'water', 'electric', 'gas', 'bombs', 'pool'] as const;
export type Danger = (typeof DANGERS)[number];

export interface CaveNotes {
    readonly id: string;
    readonly where: string;
    /** what has to be done before he can go in */
    readonly way: string;
    /** its mouth is under water that stays: only blue Pikmin get in, whatever waits inside */
    readonly blueOnly?: true;
    readonly sublevels: number;
    /** the sublevels each is met on */
    readonly dangers: Readonly<Partial<Record<Danger, readonly number[]>>>;
    /** the sublevels with a geyser up */
    readonly geysers: readonly number[];
    /** the sublevels something big waits on */
    readonly big: readonly number[];
    readonly advice?: string;
}

export const CAVE_NOTES: readonly CaveNotes[] = [
    { id: 'emergence-cave', where: 'north of the ship, behind a white gate', way: 'Flatten both paper bags in the west, then knock down the white gate behind them.', sublevels: 2, dangers: {}, geysers: [2], big: [], advice: 'On the second sublevel lies one that takes the strength of 101. Throw Pikmin into the flowers down there: what comes out of the ground is stronger than any you have.' },
    { id: 'subterranean-complex', where: 'on the east side, across the water', way: 'Blue Pikmin cross the water; once the long bridge is built, everyone can.', sublevels: 9, dangers: { fire: [3, 6], electric: [6], gas: [1, 6], bombs: [2, 3, 5, 6, 7] }, geysers: [4, 6, 8, 9], big: [9], advice: 'Much falls from above here. Leave the group behind, walk ahead alone to set it off, then fetch them.' },
    { id: 'frontier-cavern', where: 'up on the rock in the far north', way: 'Build the ramp up to it.', sublevels: 8, dangers: { fire: [3, 6], water: [5], electric: [3, 4], gas: [3], bombs: [1, 3, 4], pool: [6] }, geysers: [3, 5, 7, 8], big: [8] },

    { id: 'hole-of-beasts', where: 'in the north-west corner', way: 'The black gate has to be down.', sublevels: 5, dangers: { fire: [3, 4] }, geysers: [5], big: [5], advice: 'Red Pikmin do all of it.' },
    { id: 'white-flower-garden', where: 'in the north, past the thick paper bag', way: 'The bag takes the weight of 200, more than you can have out at once: it needs the heaviest of your Pikmin.', sublevels: 5, dangers: { fire: [2], gas: [4] }, geysers: [5], big: [5] },
    { id: 'bulblax-kingdom', where: 'north-west of the ship, up behind an electric gate', way: 'Yellow Pikmin knock the gate down.', sublevels: 7, dangers: { fire: [2, 6, 7], electric: [4], bombs: [5, 6], pool: [7] }, geysers: [7], big: [7] },
    { id: 'snagret-hole', where: 'at the south end, by a white gate', way: 'Something lives in the ground before it: keep the group well back until it has shown itself.', sublevels: 7, dangers: { water: [4], electric: [4], gas: [6], pool: [2, 6] }, geysers: [7], big: [3, 6, 7] },

    { id: 'citadel-of-spiders', where: 'in the west, in a hollow', way: 'Nothing is in the way.', sublevels: 5, dangers: { fire: [2, 4], electric: [3] }, geysers: [5], big: [5] },
    { id: 'gluttons-kitchen', where: 'in the north-west, behind an electric gate', way: 'Yellow Pikmin knock the gate down.', sublevels: 6, dangers: { electric: [3, 6] }, geysers: [6], big: [6], advice: 'Thieves live here: beat them, or keep them off what is being carried.' },
    { id: 'shower-room', where: 'at the bottom of the lake', way: 'Yellow Pikmin knock down the electric gate at the east side, then blue ones the clog behind it: the lake runs dry, and the mouth lies open.', sublevels: 7, dangers: { fire: [5], water: [1], electric: [1, 6], gas: [2, 5, 6], bombs: [6], pool: [3, 5, 6] }, geysers: [4, 7], big: [7] },
    { id: 'submerged-castle', where: 'under the water in the far north', way: 'That water stays, so only blue Pikmin can go in with you.', blueOnly: true, sublevels: 5, dangers: { fire: [1, 2], electric: [3], gas: [4], bombs: [2, 4], pool: [1, 2, 3, 4] }, geysers: [1, 5], big: [1, 2, 3, 4, 5], advice: 'Don’t linger on a sublevel: after some minutes something comes down that blue Pikmin can’t hurt. Know where the hole down is before you carry anything.' },

    { id: 'cavern-of-chaos', where: 'south of the ship', way: 'Nothing is in the way.', sublevels: 10, dangers: { fire: [1, 2, 4], water: [1], electric: [1, 6], gas: [7, 9], bombs: [1, 4, 9], pool: [4, 6, 9] }, geysers: [5, 10], big: [4, 10] },
    { id: 'hole-of-heroes', where: 'on the high ground in the south-east', way: 'The long bridge has to be built and both black gates down.', sublevels: 15, dangers: { fire: [3, 9, 14], water: [3, 14], electric: [2, 14], gas: [10, 14], bombs: [2, 3], pool: [6, 13, 14] }, geysers: [5, 8, 12, 15], big: [4, 7, 10, 11, 13, 14, 15], advice: 'The longest of them all. Bring a hundred, all in flower, and sprays.' },
    { id: 'dream-den', where: 'in the far east', way: 'The long bridge has to be built, and the black gate beside the gas down.', sublevels: 14, dangers: { fire: [5, 8, 10, 11], water: [8, 11], electric: [3, 4, 8, 11], gas: [1, 3, 4, 8, 11, 12], bombs: [3, 7], pool: [10] }, geysers: [9, 14], big: [14], advice: 'All four dangers wait here, so bring some of every colour, and sprays.' },
];
