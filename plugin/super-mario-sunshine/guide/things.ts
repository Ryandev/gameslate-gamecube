import type { RoomThingKind } from '@mabelguide/sdk';

/*
 * The kinds of thing to use in a place, for the chat: what each is called, what works it and what it does. Which
 * are where is read from the player's disc (tools/things.ts). What has a pin is told by its pin.
 */
const POUND = 'A ground pound.';
const YOSHI_EATS = 'Yoshi eats it. An egg hatches for the fruit it asks for.';
const fruit = (id: string, name: string, does = YOSHI_EATS) => ({ id, name, workedBy: 'B Button picks it up and throws it.', does });

export const THINGS = [
    { id: 'red-switch', name: 'Red switch', workedBy: POUND, does: 'Brings out eight red coins, for a short time. They give a Shine Sprite.' },
    { id: 'nail', name: 'Big nail', workedBy: 'Three ground pounds.', does: 'Goes down, and gives what it has.' },
    { id: 'turbo-door', name: 'Double doors', workedBy: 'A dash with the Turbo Nozzle.', does: 'Fly open.', reference: 'way-doors' },
    { id: 'trapdoor', name: 'Trapdoor in a grate', workedBy: 'B Button as he hangs from it or climbs it.', does: 'Turns, and takes him to the other side.', reference: 'way-grate' },
    { id: 'ice', name: 'Block of ice', workedBy: 'Water.', does: 'Melts, and frees what is in it.', reference: 'way-ice' },
    { id: 'orange-slime', name: 'Orange slime', workedBy: 'Yoshi’s juice; water does nothing.', does: 'Melts and frees the way.', reference: 'way-orange' },
    { id: 'blooper', name: 'Blooper to ride', workedBy: 'A jump onto it.', does: 'Rushes over the water. Head on into a wall costs a life.' },
    { id: 'lily-pad', name: 'Lily pad', workedBy: 'Spraying over its edge, away from where you want to go.', does: 'Carries him over the water.' },
    { id: 'mud-boat', name: 'Boat of mud', workedBy: 'Spraying over its edge, away from where you want to go.', does: 'Carries him. It breaks when it hits something.' },
    { id: 'bud', name: 'Bud in the sand', workedBy: 'Water.', does: 'Bursts, and the sand stands up in a shape to climb, for a short time.' },
    { id: 'mirror', name: 'Great mirror', workedBy: 'A ground pound on the side away from the enemy on it.', does: 'Throws off what sits on it, and then catches the sun.' },
    { id: 'hive', name: 'Beehive', workedBy: 'Water.', does: 'Falls, and lets the bees out.' },
    { id: 'mushroom', name: 'Mushroom that bounces', workedBy: 'A jump onto it.', does: 'Throws him high up.' },
    { id: 'mill', name: 'Little windmill', workedBy: 'Water.', does: 'Turns. Some give a coin.' },
    { id: 'bell', name: 'Bell', workedBy: 'Water.', does: 'Rings.' },
    { id: 'fruit-boat', name: 'Boat with fruit', workedBy: 'A jump onto it.', does: 'Goes its round.' },
    { id: 'fruit-basket', name: 'Basket for fruit', workedBy: 'Fruit carried or thrown into it.', does: 'Counts what it is given.' },
    { id: 'slot', name: 'Slot machine', workedBy: 'Water on its reels.', does: 'Turns them until they show the same.' },
    { id: 'barrel', name: 'Wooden barrel', workedBy: 'B Button picks it up and throws it.', does: 'Breaks, and splashes water.' },
    { id: 'melon', name: 'Watermelon', workedBy: 'Pushing it.', does: 'Rolls. A hard knock bursts it.' },
    { id: 'sand-block', name: 'Block of sand', workedBy: 'Standing on it.', does: 'Gives way under him: keep moving.' },
    fruit('banana', 'Banana'),
    fruit('coconut', 'Coconut'),
    { ...fruit('durian', 'Durian'), workedBy: 'Kicking it along: it can’t be picked up.' },
    fruit('papaya', 'Papaya'),
    fruit('pineapple', 'Pineapple'),
    fruit('pepper', 'Hot pepper', 'Burns whoever eats it.'),
] as const satisfies readonly RoomThingKind[];

export type ThingKind = (typeof THINGS)[number]['id'];
