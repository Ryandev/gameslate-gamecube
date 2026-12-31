import type { Condition } from '@mabelguide/sdk';
import { COLOURS, FIRST_COLOUR, type Colour } from './stages.js';

/** The flag that holds once a colour's onion follows the captain. */
export const onionFlag = (colour: Colour): string => `onion-${colour}`;
export const hasOnion = (colour: Colour): Condition => ({ flag: onionFlag(colour) });

/**
 * The flag that holds once a wall, bridge or box of an area is dealt with. The game gives them no
 * number, so each goes by the spot it stands on (a box, the spot it is pushed to), without the
 * part after the point, as the game cuts a spot when it remembers it.
 */
export const workFlag = (stage: number, x: number, z: number): string => `done-${stage}_${Math.trunc(x)}_${Math.trunc(z)}`;

/** The flag that holds once he has set foot in an area. */
export const beenFlag = (area: string): string => `been-${area}`;
export const hasBeen = (area: string): Condition => ({ flag: beenFlag(area) });

/** The flag that holds once the game lets him choose an area: its own map names it from then on. */
export const openFlag = (area: string): string => `open-${area}`;
export const isOpen = (area: string): Condition => ({ flag: openFlag(area) });

/**
 * What to do next, one of them at a time. The reader picks it (next.ts), for it hangs on how many
 * of each colour he has, on what is near, and on which areas are open. Each has words of its own
 * for the choice of areas, where he can't fetch or grow anything.
 */
export const NEXT_GROW = 'next-grow';
/** the colour he is short of, whose Onion stands where he is */
export const nextGrow = (colour: Colour): string => `next-grow-${colour}`;
export const NEXT_GROW_CHOOSING = 'next-grow-choosing';
/** fetch this part */
export const nextFlag = (part: string): string => `next-${part}`;
/** find this colour's Onion, which stands in this area */
export const nextOnion = (colour: Colour): string => `next-onion-${colour}`;
/** this area, once today is over */
export const nextArea = (area: string): string => `next-area-${area}`;
/** this area, for he is choosing one now */
export const nextLanding = (area: string): string => `next-landing-${area}`;

/** The flag that holds once he has been near a creature the pack doesn't tell of before. */
export const metFlag = (creature: string): string => `met-${creature}`;
export const hasMet = (creature: string): Condition => ({ flag: metFlag(creature) });

export const DAY_COUNTER = 'day';
/** The ship parts he has, and those of them it can't fly without. */
export const PARTS_COUNTER = 'parts';
export const NEEDED_COUNTER = 'needed';
/** How a Pikmin is grown, in the game's own order. */
export const GROWTH = ['leaf', 'bud', 'flower'] as const;
export type Growth = (typeof GROWTH)[number];
export const inFieldCounter = (colour: Colour): string => `field-${colour}`;
export const inOnionCounter = (colour: Colour): string => `inside-${colour}`;
export const grownCounter = (colour: Colour, growth: Growth): string => `inside-${colour}-${growth}`;
export const COLOUR_NAMES: Readonly<Record<Colour, string>> = { blue: 'Blue', red: 'Red', yellow: 'Yellow' };
/** As the game's own screens list them. */
export const SHOWN_ORDER: readonly Colour[] = ['red', 'yellow', 'blue'];
export const colourAt = (i: number): Colour | undefined => COLOURS[i];

/** The pin of an Onion that has been found, in each area it lands in. */
export const onionPin = (colour: Colour): string => `${colour}-onion`;
/** The pin of an Onion where it waits to be found: the Map makes it from the disc. The first one has none, for the game counts it as found. */
export const waitingOnionPin = (colour: Colour): string => `${colour}-onion-waiting`;
/** Where Next leads him to find a colour. */
export const findOnionPin = (colour: Colour): string => (colour === FIRST_COLOUR ? onionPin(colour) : waitingOnionPin(colour));
