import type { Colour } from './stages.js';

/* The names of the pictures Build makes of the game's own, beside the creatures' and the kit's. */

export const LOGO = 'game-logo';
export const SCREEN = 'game-screen';
export const SHIP_ICON = 'ship';
export const onionIcon = (colour: Colour): string => `onion-${colour}`;
export const pikminIcon = (colour: Colour): string => `pikmin-${colour}`;
/** A captain's face, as the game's screen has it. */
export const faceIcon = (who: 'olimar' | 'louie' | 'president'): string => `face-${who}`;
/** The president as his letters show him. */
export const WRITES_ICON = 'president-writes';
export const BERRY_ICON = 'berry-plant';
