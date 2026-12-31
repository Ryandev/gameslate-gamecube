import type { Condition } from '@mabelguide/sdk';
import { COLOURS, type Colour } from './stages.js';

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

/**
 * What to do next, one of them at a time: fetch this part, go to another area, or grow more Pikmin.
 * The reader picks it (next.ts), for it hangs on how many of each colour he has and on what is near.
 */
export const NEXT_AREA = 'next-area';
export const NEXT_GROW = 'next-grow';
export const nextFlag = (part: string): string => `next-${part}`;

export const DAY_COUNTER = 'day';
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
