import type { ReferenceSection } from '@mabelguide/sdk';
import { move, MOVES_OF_BOTH, SCREEN, screenPart as part } from './both-games.js';

/* The game's own screen and what Olimar can do, in our own words. */

export const ON_SCREEN: ReferenceSection = {
    id: 'on_screen',
    title: 'On the screen',
    intro: 'What each part of the game’s own screen tells you.',
    entries: [
        SCREEN.sun,
        part('day', 'The bubble at the top right', 'Which day it is, of the 30 you have.'),
        part('olimar', 'The face at the bottom left', 'Olimar. The circle beside him is his health: it empties like a pie, and turns from green to yellow to red.'),
        part('next', 'A Pikmin in a bubble', 'The one you throw next: its colour, and whether it has a leaf, a bud or a flower. The bubble is empty while nobody is near enough.'),
        part('numbers', 'The three numbers beside it', 'How many are with you, how many are outside, and how many you have in all.'),
        part('cursor', 'The ring and the arrow on the ground', 'The ring is where a throw lands. The arrow over it has the colour of the Pikmin you throw next, and is white with none.'),
        SCREEN.load,
        SCREEN.health,
        part('radar', 'The area, on Y Button', 'The small map turns with you. Later on it has a star for each ship part that is still out there. Beside it is how many Pikmin of each colour are with you and in the Onions, and how many are free.'),
    ],
};

/** What the buttons come to in play; the controller's own page says what each does by itself. */
export const MOVES: ReferenceSection = {
    id: 'moves',
    title: 'Moves',
    intro: 'What Olimar can do, and how.',
    entries: [
        ...Object.values(MOVES_OF_BOTH),
        move('bomb', 'Take up a bomb rock', ['B Button', 'then A Button'], 'Whistle over yellow Pikmin beside one, and one of them picks it up. Thrown, it goes to work with the rock.'),
        move('home', 'Send them home', ['A Button'], 'Under an Onion, it opens: put in those you don’t need, and take out others.'),
    ],
};
