import type { Catalogue, Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { anyIn } from '../marks.js';
import { ANY_FOE_MET, ENEMY_NOTES } from './enemies.js';
import { HOW_TO_PLAY, MOVES } from './how-to-play.js';
import { TREASURE_SETS } from './treasures.js';
import { BACKSTORY, PEOPLE, STORY_SO_FAR } from './people.js';
import { GOODS, ON_SCREEN } from './screen.js';
import { FIRST_MERCHANT, WEAPONS } from './weapons.js';

/* The Ref page: how to play, the guns, who is met, and what fits with what. A count of any would say
 * how much is still to come, so none is shown. */

/* one with no reveal of its own is told from the start */
const anyTold = (entries: readonly ReferenceEntry[]): Condition => anyIn(entries.flatMap(e => e.revealWhen ?? []));

export const reference: ReferenceSection[] = [
    BACKSTORY,
    STORY_SO_FAR,
    PEOPLE,
    ON_SCREEN,
    GOODS,
    { id: 'how_to_play', title: 'How to Play', badge: '', pad: 'gamecube', intro: 'The GameCube controller. Tap a button to see what it does.', entries: [...HOW_TO_PLAY] },
    MOVES,
    { id: 'weapons', title: 'Weapons', badge: '', intro: 'What each is good for. The merchant tunes them in steps; the last step, sold once the rest are done, is the one worth saving for.', entries: [...WEAPONS] },
    { id: 'treasure-sets', title: 'Treasures to fit together', badge: '', intro: 'Stones fit into some treasures on the Keys and Treasures screen. Whole, they sell for much more.', entries: [...TREASURE_SETS] },
];

export const manual: NonNullable<Catalogue['manual']> = {
    sections: [
        { id: 'story', title: 'Story', kind: 'story', ref: BACKSTORY.id, soFar: STORY_SO_FAR.id },
        { id: 'people', title: 'Characters', kind: 'people', ref: PEOPLE.id },
        { id: 'controls', title: 'How to Play', kind: 'controls', ref: 'how_to_play' },
        { id: 'moves', title: 'Moves', kind: 'moves', ref: MOVES.id },
        { id: 'on-screen', title: 'On the Screen', kind: 'items', ref: ON_SCREEN.id },
        { id: 'weapons', title: 'Weapons', kind: 'items', ref: 'weapons', revealWhen: FIRST_MERCHANT },
        { id: 'goods', title: 'The Merchant’s Goods', kind: 'items', ref: GOODS.id, revealWhen: FIRST_MERCHANT },
        { id: 'enemies', title: 'Enemies', kind: 'bestiary', ref: ENEMY_NOTES, revealWhen: ANY_FOE_MET },
        { id: 'treasures', title: 'Treasures', kind: 'items', ref: 'treasure-sets', revealWhen: anyTold(TREASURE_SETS) },
    ],
};
