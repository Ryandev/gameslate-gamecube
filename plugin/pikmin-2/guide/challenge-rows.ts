import type { CatalogueMission, CollectibleSet } from '@mabelguide/sdk';
import { levelIs, LEVELS } from '../challenge.js';
import { PINK_COUNTER } from '../flags.js';

/* Challenge Mode's levels, each once the game has opened it, and the pink flower of each, which its counter in Inventory opens. */

export const CHALLENGE_SECTION = 'Challenge Mode';

export const challengeRows: readonly CatalogueMission[] = LEVELS.map((title, i) => ({
    id: `level-${i + 1}`,
    title,
    group: 'side',
    section: CHALLENGE_SECTION,
    done: levelIs(i, 'cleared'),
    when: levelIs(i, 'open'),
    revealWhen: levelIs(i, 'open'),
    reward: 'The next closed level opens. A pink flower too, if no Pikmin is lost.',
}));

export const pinkFlowers: CollectibleSet = {
    id: 'pink-flowers',
    title: 'Pink flowers of Challenge Mode',
    noun: 'pink flower',
    counter: PINK_COUNTER,
    revealWhen: levelIs(0, 'open'),
    entries: LEVELS.map((name, i) => ({
        id: `pink-${i + 1}`,
        name,
        collectedBy: levelIs(i, 'pink'),
        when: levelIs(i, 'open'),
        revealWhen: levelIs(i, 'open'),
    })),
};
