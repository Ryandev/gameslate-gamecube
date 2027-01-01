import type { RoomThingKind } from '@mabelguide/sdk';

/*
 * The kinds of thing to use in a room, for the chat: what each is called, what works it and what it does.
 * Which are where is read from the player's disc (tools/room-things.ts).
 */
const PRESSED = { used: 'pressed', unused: 'not pressed' } as const;
const OPENED = { used: 'open', unused: 'shut' } as const;
const BROKEN = { used: 'broken', unused: 'whole' } as const;
const HIT = { used: 'already hit', unused: 'not hit yet' } as const;

export const ROOM_THINGS = [
    { id: 'blue-switch', name: 'Blue switch', workedBy: 'A hammer, a stomp, or a partner who reaches it.', does: 'Changes something in the room for good.', states: PRESSED, reference: 'way-steps' },
    { id: 'blue-block', name: 'Blue switch block', workedBy: 'A jump from below.', does: 'Changes something in the room for good.', states: PRESSED },
    { id: 'spin-switch', name: 'Blue switch that turns', workedBy: 'Coming down on it spinning: A Button again in the air.', does: 'Changes something in the room for good.', states: PRESSED, reference: 'way-floor' },
    { id: 'red-switch', name: 'Red switch', workedBy: 'A hammer, a stomp, or a partner who reaches it.', does: 'Works again each time it is hit.' },
    { id: 'red-block', name: 'Red switch block', workedBy: 'A jump from below.', does: 'Works again each time it is hit.' },
    { id: 'weight-switch', name: 'Light blue switch', workedBy: 'Somebody who stands on it.', does: 'Works as long as it is held down.' },
    { id: 'color-switch', name: 'Colored switch block', workedBy: 'A jump from below, or a partner.', does: 'Moves the floating block of the same color.' },
    { id: 'tan-block', name: 'Big tan block', workedBy: 'The Super Hammer or the Ultra Hammer.', does: 'Stands in the way.', states: BROKEN, reference: 'way-tan-block' },
    { id: 'stone-block', name: 'Big stone block', workedBy: 'The Ultra Hammer.', does: 'Stands in the way.', states: BROKEN, reference: 'way-stone-block' },
    { id: 'weak-floor', name: 'Weak floor', workedBy: 'Coming down on it spinning: A Button again in the air.', does: 'Breaks, and lets him fall to what is below.', states: BROKEN, reference: 'way-floor' },
    { id: 'loose-panel', name: 'Loose floor panel', workedBy: 'Coming down on it spinning, or a hard blow beside it.', does: 'Flips over. Something may lie under it.', states: { used: 'searched', unused: 'not searched' } },
    { id: 'spring', name: 'Springboard', workedBy: 'A jump onto it.', does: 'Throws him high up.' },
    { id: 'plane-panel', name: 'Panel with a plane on it', workedBy: 'Y Button, once Mario can fold into a plane.', does: 'He flies off the way he faces.', reference: 'way-panel' },
    { id: 'boat-landing', name: 'Landing with a boat on it', workedBy: 'Y Button, once Mario can fold into a boat.', does: 'He sails off, or comes ashore.', reference: 'way-landing' },
    { id: 'slit', name: 'Gap as thin as paper', workedBy: 'R Button held, once Mario can turn sideways.', does: 'Lets him through.', reference: 'way-gap' },
    { id: 'low-gap', name: 'Gap low over the floor', workedBy: 'Rolling up into a tube, once Mario can.', does: 'Lets him through.', reference: 'way-low' },
    { id: 'chest', name: 'Chest', workedBy: 'A Button in front of it.', does: 'Gives what is in it, once.', states: OPENED },
    { id: 'item-block', name: 'Block with something in it', workedBy: 'A jump from below, or the hammer.', does: 'Gives what is in it, once.', states: HIT },
    { id: 'shine-block', name: 'Block with a Shine Sprite', workedBy: 'A jump from below.', does: 'Gives a Shine Sprite, once.', states: HIT },
    { id: 'brick', name: 'Brick', workedBy: 'A jump from below, or the hammer.', does: 'Some hide something.', states: HIT },
    { id: 'save-block', name: 'Save block', workedBy: 'A jump from below.', does: 'Saves the game.' },
    { id: 'heart-block', name: 'Heart block', workedBy: 'A jump from below.', does: 'Gives back all Heart Points and Flower Points. Some take coins for it.' },
    { id: 'locked-door', name: 'Locked door', workedBy: 'A Button in front of it, with the key for it.', does: 'Opens for good and uses the key up.', states: { used: 'unlocked', unused: 'locked' }, reference: 'way-lock' },
    { id: 'sign', name: 'Signboard', workedBy: 'A Button in front of it.', does: 'Says something about the place.' },
] as const satisfies readonly RoomThingKind[];

export type ThingKind = (typeof ROOM_THINGS)[number]['id'];
