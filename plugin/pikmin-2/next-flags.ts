import type { Colour, ShipColour } from './stages.js';

/*
 * What to do next, one of them at a time. The reader picks it (next.ts), for it hangs on how many
 * Pikmin of each colour he has, on what the way asks for and on which areas are open.
 */
export const nextFlag = (treasure: string): string => `next-${treasure}`;
export const nextCave = (cave: string): string => `next-cave-${cave}`;
/** While he is down one. */
export const nextDown = (cave: string): string => `next-down-${cave}`;
export const nextOnion = (colour: Colour): string => `next-onion-${colour}`;
/** Another area, told while he is out in one. */
export const nextArea = (area: string): string => `next-area-${area}`;
/** Where to land, told on the choice of areas. */
export const nextLanding = (area: string): string => `next-landing-${area}`;
export const NEXT_GROW = 'next-grow';
export const nextGrow = (colour: Colour): string => `next-grow-${colour}`;
/** A colour with no Onion: only the flowers down a cave make more of it. */
export const nextFlower = (colour: ShipColour): string => `next-flower-${colour}`;
export const NEXT_GROW_CHOOSING = 'next-grow-choosing';
