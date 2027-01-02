import type { ManualSection, ReferenceSection } from '@mabelguide/sdk';
import { move, MOVES_OF_BOTH as BOTH, SCREEN, screenPart as part } from '../../pikmin/guide/both-games.js';
import { hasMet, sprayFlag } from '../flags.js';
import { SCREEN as GAME_SCREEN } from '../icons.js';

/* The game's own screen and what a captain can do, in our own words. */

/** What its picture shows, each part with its number. */
export const ON_SCREEN: ManualSection = {
    id: 'on_screen',
    kind: 'onScreen',
    title: 'On the screen',
    picture: GAME_SCREEN,
    callouts: [
        { label: 'The sun', text: 'How far the day has gone. When it reaches the last dot on the right, the day ends.', at: [0.335, 0.22] },
        { label: 'The day', text: 'Down a cave it is the sublevel you are on, and there is no sun.', at: [0.79, 0.16] },
        { label: 'The captain you play', text: 'The one in front. Y Button changes to the other.', at: [0.045, 0.965] },
        { label: 'His health', text: 'It empties like a pie, and turns from green to red.', at: [0.165, 0.96] },
        { label: 'The other captain', text: 'Smaller and behind, with his own health beside him.', at: [0.21, 0.7] },
        { label: 'The next Pikmin', text: 'The one you throw next: its colour, and whether it has a leaf, a bud or a flower.', at: [0.3, 0.77] },
        { label: 'With you', text: 'How many follow you now.', at: [0.5, 0.8] },
        { label: 'Outside', text: 'How many are out of the Onions and the ship. No more than 100 can be.', at: [0.68, 0.8] },
        { label: 'All you have', text: 'Left out down a cave, for the rest are far away.', at: [0.875, 0.8] },
    ],
};

/** What comes and goes, or stands on the ground. */
export const SOMETIMES: ReferenceSection = {
    id: 'screen_sometimes',
    title: 'Now and then',
    intro: 'What comes up for a while, and what it tells you.',
    entries: [
        part('cursor', 'The ring and the arrow on the ground', 'The ring is where a throw lands. The arrow points the way you face.'),
        part('gauge', 'The dial with a needle', 'The nearer you are to a treasure, the farther it swings to the right.', { has: 'treasure-gauge' }),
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
