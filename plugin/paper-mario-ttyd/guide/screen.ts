import type { ManualSection } from '@mabelguide/sdk';

/* The game's own screen, in our own words: what each part of the points display says, and what shows now and then. */

/** The pictures Build makes: the points display, and the title's logo. */
export const SCREEN = 'points-display';
/** His face as the points display has it, for a move that needs nothing. */
export const MARIO_FACE = { icon: 'mario', picture: 0x1ab } as const;
export const LOGO = 'title-logo';

export const ON_SCREEN: ManualSection = {
    id: 'on-screen',
    kind: 'onScreen',
    title: 'On the screen',
    picture: SCREEN,
    callouts: [
        { label: 'Mario’s Heart Points', text: 'What he has left, and what he can have. At nothing the game is over, unless he carries a Life Shroom.', at: [0.118, 0.31] },
        { label: 'Flower Points', text: 'They pay for the stronger moves, his and his partner’s alike.', at: [0.42, 0.31] },
        { label: 'Star Points', text: 'Fights give them. A hundred make a level, and then it starts again at nothing.', at: [0.655, 0.1] },
        { label: 'Coins', text: 'He can carry 999.', at: [0.805, 0.1] },
        { label: 'Your partner’s Heart Points', text: 'Of whoever is out with you. At nothing they sit out the rest of the fight.', at: [0.118, 0.67] },
        { label: 'Star Power', text: 'One ball for each star’s worth. A star’s move takes whole balls; the crowd fills them up again.', at: [0.56, 0.67] },
        { label: 'When it shows', text: 'In a fight, when one of its numbers changes, and once you stand still for some seconds. Z Button brings it up and puts it away.' },
        { label: 'Four coloured words', text: 'They come with Z Button, or as you stand still: which page of the menu each way of the Control Pad opens.' },
        { label: 'A bar under a foe', text: 'Its Heart Points. It is only there for a kind you have looked at with Goombella’s Tattle, or with the Peekaboo badge on.' },
        { label: 'A sign over Mario’s head', text: 'An exclamation mark says A Button does something here. Next to somebody, a bubble says he can talk to them.' },
        { label: 'The seats in a fight', text: 'The crowd. A full house gives more Star Power. Some of them throw things: good ones to those they like, and hard ones too.' },
    ],
};
