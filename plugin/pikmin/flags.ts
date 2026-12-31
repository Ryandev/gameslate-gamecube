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
