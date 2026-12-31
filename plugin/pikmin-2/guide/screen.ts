import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { hasMet, sprayFlag } from '../flags.js';

/* The game's own screen and what a captain can do, in our own words. */

const part = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `screen-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const ON_SCREEN: ReferenceSection = {
    id: 'on_screen',
    title: 'On the screen',
    intro: 'What each part of the game’s own screen tells you.',
    entries: [
        part('sun', 'The sun, along the top', 'How far the day has gone. When it reaches the last dot on the right, the day ends.'),
        part('day', 'The bubble at the top right', 'Which day it is. Down a cave it is the sublevel you are on, and there is no sun.'),
        part('captains', 'Two faces at the bottom left', 'The captains, the one you play in front. The circle beside each is his health: it empties like a pie, and turns from green to red.'),
        part('next', 'A Pikmin in a bubble', 'The one you throw next: its colour, and whether it has a leaf, a bud or a flower.'),
        part('numbers', 'The numbers beside it', 'How many are with you, how many are outside, and how many you have in all. Down a cave the last one is left out, for the rest are far away.'),
        part('cursor', 'The ring and the arrow on the ground', 'The ring is where a throw lands. The arrow points the way you face.'),
        part('gauge', 'The dial with a needle', 'The nearer you are to a treasure, the farther it swings to the right. You don’t have it until a cave gives it up.'),
        part('load', 'Two numbers over something carried', 'The upper one is how many it takes, the lower how many are at it. It moves once the lower is as high as the upper.'),
        part('health', 'A circle over a creature', 'What it has left. It is only there while the creature is hurt or in a fight.'),
    ],
};

const move = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `move-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

/** What the buttons come to in play; the controller's own page says what each does by itself. */
export const MOVES: ReferenceSection = {
    id: 'moves',
    title: 'Moves',
    intro: 'What a captain can do, and how.',
    entries: [
        move('throw', 'Throw one at a time', 'A Button, again and again. On a creature’s back they hold on; on its legs they are shaken off.'),
        move('up', 'Throw up to a ledge', 'Stand close under it and press A Button. Yellow ones get highest.'),
        move('swarm', 'Send everyone', 'Push the C-Stick at it: the whole group goes at once.'),
        move('steer', 'Go round an edge', 'Hold the C-Stick away from the water or the drop, and the group walks beside you, not behind you.'),
        move('call', 'Call them off', 'Hold B Button with the ring over them. They drop what they do, so do it before a creature shakes or bites.'),
        move('rescue', 'Put out a fire, or save one from the water', 'B Button over those that burn or drown.'),
        move('sort', 'Take one colour along', 'X Button, and the group splits up by colour. B Button over those you want.'),
        move('split', 'Work in two places', 'X Button, take one half along, and leave the other captain with the rest. Y Button changes between them.'),
        move('pluck', 'Pluck', 'A Button beside a sprout.'),
        move('punch', 'Punch', 'A Button with no Pikmin beside you. It does for something small.'),
        move('land', 'Land hard', 'Throw a purple one with A Button: it comes down like a stone, and can stun what it lands on.', hasMet('purple')),
        move('spicy', 'Spray your own', 'Down on the Control Pad, just before a hard fight.', { flag: sprayFlag('spicy') }),
        move('bitter', 'Turn it to stone', 'Up on the Control Pad, close to a creature.', { flag: sprayFlag('bitter') }),
    ],
};
