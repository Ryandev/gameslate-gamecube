import type { Condition } from '@mabelguide/sdk';
import type { Colour } from './stages.js';

/** The flag that holds once a colour's Onion follows the captains. */
export const onionFlag = (colour: Colour): string => `onion-${colour}`;
export const hasOnion = (colour: Colour): Condition => ({ flag: onionFlag(colour) });
/** The flag that holds once he has met Pikmin of a colour. */
export const metFlag = (colour: Colour): string => `met-${colour}`;
export const hasMet = (colour: Colour): Condition => ({ flag: metFlag(colour) });

/** The flag that holds once the game lets him land in an area, and the one once he has. */
export const openFlag = (area: string): string => `open-${area}`;
export const beenFlag = (area: string): string => `been-${area}`;
export const hasBeen = (area: string): Condition => ({ flag: beenFlag(area) });
export const isOpen = (area: string): Condition => ({ flag: openFlag(area) });
/** The flag that holds once he has been down a cave: the game names it there. */
export const caveFlag = (cave: string): string => `been-${cave}`;

/** The flag that holds once he has met a creature the pack doesn't tell of before: he has beaten one, or lost Pikmin to it. */
export const seenFlag = (creature: string): string => `seen-${creature}`;

/** The flag that holds once he has beaten one of the big ones, wherever that was. */
export const beatenFlag = (creature: string): string => `beaten-${creature}`;

/** The flag that holds once a gate is down, a bridge built, a paper bag flat or a clog out, by the area and where it stands. */
export const workFlag = (area: string, [x, z]: readonly [number, number]): string => `done-${area}_${x}_${z}`;

export const DAY_COUNTER = 'day';
export const POKOS_COUNTER = 'pokos';
export const TREASURES_COUNTER = 'treasures';
export const DEBT_COUNTER = 'debt';
/** How deep he is in a cave, and what its pod holds: found already, but not in the cave's own count, nor its Pokos in the ship's, until he is out. */
export const LEVEL_COUNTER = 'sublevel';
export const POD_COUNTER = 'pod';
export const PARTNER_COUNTER = 'partner';
/** How many levels of Challenge Mode have their pink flower; none told while the card hasn't the mode. */
export const PINK_COUNTER = 'pink-flowers';
/** The treasures found above ground in an area, and those found down a cave. */
export const groundCounter = (area: string): string => `ground-${area}`;
export const caveCounter = (cave: string): string => `cave-${cave}`;

/** How a Pikmin is grown, in the game's own order. */
export const GROWTH = ['leaf', 'bud', 'flower'] as const;
export type Growth = (typeof GROWTH)[number];
export const fieldCounter = (colour: Colour | 'bulbmin'): string => `field-${colour}`;
export const insideCounter = (colour: Colour): string => `inside-${colour}`;
export const grownCounter = (colour: Colour, growth: Growth): string => `inside-${colour}-${growth}`;

/** The two sprays, in the game's own order. */
export const SPRAYS = ['spicy', 'bitter'] as const;
export type Spray = (typeof SPRAYS)[number];
export const sprayCounter = (spray: Spray): string => `spray-${spray}`;
export const berryCounter = (spray: Spray): string => `berries-${spray}`;
/** The flag that holds once the ship makes a spray. */
export const sprayFlag = (spray: Spray): string => `makes-${spray}`;

/** A number as it is read, 10,000: the sandbox a plugin runs in has no `Intl`, and `toLocaleString` leaves the comma out there. */
export const readable = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

export const COLOUR_NAMES: Readonly<Record<Colour, string>> = { blue: 'Blue', red: 'Red', yellow: 'Yellow', purple: 'Purple', white: 'White' };
/** As the game's own screens list them. */
export const SHOWN_ORDER: readonly Colour[] = ['red', 'yellow', 'blue', 'purple', 'white'];
