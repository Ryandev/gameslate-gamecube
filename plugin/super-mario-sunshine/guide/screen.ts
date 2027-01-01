import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { sinceIn, sinceSquare, sinceYoshi } from './conditions.js';
import { AREA } from '../stages.js';

/* The game's own screen, in our own words. */

const part = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `screen-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

export const ON_SCREEN: ReferenceSection = {
    id: 'on_screen',
    title: 'On the screen',
    intro: 'What each part of the game’s own screen tells you.',
    entries: [
        part('coins', 'The coin at the top left', 'The coins of this visit. At fifty you get a life, at a hundred a Shine Sprite comes out. Leave, and it starts again at nothing.'),
        part('more', 'What joins it when you pause', 'Under START: your Shine Sprites, your blue coins and, beside them, Mario’s face with his lives.'),
        part('tank', 'The blue box at the bottom right', 'The water in the tank. It sinks as you spray. When it is low, jump into water and press R Button.'),
        part('nozzles', 'The nozzles on top of the box', 'The one in front is in use. The grey one beside it is the one X Button changes to.'),
        part('health', 'A sun with the word LIFE', 'Mario’s health, in eight rays. It shows when he is hurt, and goes when he is whole again. Under water the same sun is his air.'),
        part('red', 'A red coin with a number', 'The red coins you have of the eight. It comes with the first one you take.', sinceIn(AREA.bianco)),
        part('clock', 'A clock', 'What is left of the time for the red coins of a secret course, or for a race. At nothing, you start over.', sinceIn(AREA.bianco)),
        part('shadow', 'A small blue bar over the runner', 'What Shadow Mario can still take. Each splash shortens it. When it is gone, he drops: touch him before he is up again.', sinceSquare),
        part('juice', 'The box in another colour', 'While you ride Yoshi it is his juice, and it runs down by itself. He is gone when it is empty: feed him.', sinceYoshi),
        part('news', 'A line of text along the bottom', 'The island’s news. Now and then it tells you of somebody who needs help, or what to try next.'),
        part('episodes', 'The suns as you enter a course', 'One for each Shine Sprite you have there, and one still dark: the episode you are about to play. Push the stick aside to choose an earlier one. Below is the most coins you have brought out.', sinceIn(AREA.bianco)),
    ],
};
