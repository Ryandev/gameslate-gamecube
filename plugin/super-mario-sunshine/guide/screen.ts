import type { Condition, ManualSection, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { sinceIn, sinceSquare, sinceYoshi } from './conditions.js';
import { AREA } from '../stages.js';

/* The game's own screen, in our own words. */

const part = (id: string, title: string, summary: string, revealWhen?: Condition): ReferenceEntry => ({ id: `screen-${id}`, title, summary, ...(revealWhen ? { revealWhen } : {}) });

/** The picture Build makes of it. */
export const SCREEN = 'game-screen';

/** What its picture shows, each part with its number. */
export const ON_SCREEN: ManualSection = {
    id: 'on_screen',
    kind: 'onScreen',
    title: 'On the screen',
    picture: SCREEN,
    callouts: [
        { label: 'Coins', text: 'The coins of this visit. At fifty you get a life, at a hundred a Shine Sprite comes out. Leave, and it starts again at nothing.', at: [0.245, 0.335] },
        { label: 'Shine Sprites', text: 'All you have. It joins the coins when you pause with START.', at: [0.33, 0.125] },
        { label: 'Blue coins', text: 'Those you have not traded yet. Under START too.', at: [0.285, 0.21] },
        { label: 'Lives', text: 'Beside Mario’s face, under START too. With none left, the game is over.', at: [0.68, 0.11] },
        { label: 'A sun with the word LIFE', text: 'Mario’s health, in eight rays. It shows when he is hurt, and goes when he is whole again. Under water the same sun is his air.', at: [0.79, 0.2] },
        { label: 'The water in the tank', text: 'It sinks as you spray. When it is low, jump into water and press R Button.', at: [0.79, 0.86] },
        { label: 'The nozzle in use', text: 'It sits on top of the tank. The bubble with an X tells you that X Button changes to the Squirt Nozzle and back.', at: [0.8, 0.72] },
    ],
};

/** What comes and goes, each told of once he can meet it. */
export const SOMETIMES: ReferenceSection = {
    id: 'screen_sometimes',
    title: 'Now and then',
    intro: 'What comes up for a while, and what it tells you.',
    entries: [
        part('red', 'A red coin with a number', 'The red coins you have of the eight. It comes with the first one you take.', sinceIn(AREA.bianco)),
        part('clock', 'A clock', 'What is left of the time for the red coins of a secret course, or for a race. At nothing, you start over.', sinceIn(AREA.bianco)),
        part('shadow', 'A small blue bar over the runner', 'What Shadow Mario can still take. Each splash shortens it. When it is gone, he drops: touch him before he is up again.', sinceSquare),
        part('juice', 'The box in another colour', 'While you ride Yoshi it is his juice, and it runs down by itself. He is gone when it is empty: feed him.', sinceYoshi),
        part('news', 'A line of text along the bottom', 'The island’s news. Now and then it tells you of somebody who needs help, or what to try next.'),
        part('episodes', 'The suns as you enter a course', 'One for each Shine Sprite you have there, and one still dark: the episode you are about to play. Push the stick aside to choose an earlier one. Below is the most coins you have brought out.', sinceIn(AREA.bianco)),
    ],
};
