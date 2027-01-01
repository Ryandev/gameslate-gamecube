import type { ReferenceSection } from '@mabelguide/sdk';
import { move, MOVES_OF_BOTH as BOTH, SCREEN, screenPart as part } from '../../pikmin/guide/both-games.js';
import { hasMet, sprayFlag } from '../flags.js';

/* The game's own screen and what a captain can do, in our own words. */

export const ON_SCREEN: ReferenceSection = {
    id: 'on_screen',
    title: 'On the screen',
    intro: 'What each part of the game’s own screen tells you.',
    entries: [
        SCREEN.sun,
        part('day', 'The bubble at the top right', 'Which day it is. Down a cave it is the sublevel you are on, and there is no sun.'),
        part('captains', 'Two faces at the bottom left', 'The captains, the one you play in front. The circle beside each is his health: it empties like a pie, and turns from green to red.'),
        part('next', 'A Pikmin in a bubble', 'The one you throw next: its colour, and whether it has a leaf, a bud or a flower.'),
        part('numbers', 'The numbers beside it', 'How many are with you, how many are outside, and how many you have in all. Down a cave the last one is left out, for the rest are far away.'),
        part('cursor', 'The ring and the arrow on the ground', 'The ring is where a throw lands. The arrow points the way you face.'),
        part('gauge', 'The dial with a needle', 'The nearer you are to a treasure, the farther it swings to the right. You don’t have it until a cave gives it up.'),
        SCREEN.load,
        SCREEN.health,
    ],
};

/** What the buttons come to in play; the controller's own page says what each does by itself. */
export const MOVES: ReferenceSection = {
    id: 'moves',
    title: 'Moves',
    intro: 'What a captain can do, and how.',
    entries: [
        BOTH.throw,
        BOTH.up,
        BOTH.swarm,
        BOTH.steer,
        BOTH.call,
        BOTH.rescue,
        BOTH.sort,
        move('split', 'Work in two places', ['X Button', 'then Y Button'], 'Let them all go, take one half along, and leave the other captain with the rest. Then change between the two.'),
        BOTH.pluck,
        BOTH.punch,
        move('land', 'Land hard', ['A Button'], 'Throw a purple one: it comes down like a stone, and can stun what it lands on.', hasMet('purple')),
        move('spicy', 'Spray your own', ['Down on the Control Pad'], 'Just before a hard fight.', { flag: sprayFlag('spicy') }),
        move('bitter', 'Turn it to stone', ['Up on the Control Pad'], 'Close to a creature.', { flag: sprayFlag('bitter') }),
    ],
};
