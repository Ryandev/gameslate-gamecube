import type { CatalogueMission } from '@mabelguide/sdk';
import { allOf, anyOf, beenIn, chaptersBehind, LEFT_GARDEN, LEFT_VILLAGE, took } from '../marks.js';
import { MEDALLIONS } from '../medallions.js';
import { roomId } from '../rooms.js';

/* What a player can leave undone: the few things off the road worth going back for, each told once its
 * place has been seen, and gone from the list once the way back to it is shut. */

const COUNT = MEDALLIONS.length;
const allShot = { counter: 'medallions', gte: COUNT } as const;
const bothPaths = allOf(beenIn(0x11d), beenIn(0x11e));
const seenChurch = anyOf(beenIn(0x108), beenIn(0x118));

export const missions: CatalogueMission[] = [
    {
        id: 'medallions',
        title: 'Blue medallions',
        group: 'side',
        where: 'The farm, and the church’s graveyard',
        detail: 'Shoot them all. Their pins on the Map show where each hangs.',
        reward: 'A Punisher from the merchant for ten, and a stronger one for all fifteen.',
        done: allShot,
        when: anyOf(allShot, { not: LEFT_VILLAGE }),
        availableWhen: beenIn(0x103),
        revealWhen: beenIn(0x103),
        progress: { counter: 'medallions', target: COUNT },
    },
    {
        id: 'graveyard-dial',
        title: 'The dial behind the church',
        group: 'side',
        where: 'Church and graveyard',
        detail: 'Three of the signs on the dial are cut on gravestones in front of the church. Turn it until those three are lit and no others.',
        reward: 'A stone that fits a treasure.',
        done: took(1),
        when: anyOf(took(1), { not: LEFT_VILLAGE }),
        availableWhen: seenChurch,
        revealWhen: seenChurch,
        pins: [
            { pinId: 'item_2', locationId: roomId(0x118), when: beenIn(0x118) },
            { pinId: 'item_2', locationId: roomId(0x108) },
        ],
    },
    {
        id: 'both-paths',
        title: 'The path you didn’t take',
        group: 'side',
        where: 'Outside the cabin',
        detail: 'Go back to the lever and open the other gate. Do it before you go through the gate past the cable cars.',
        reward: 'The other path’s gem, and what its fight pays.',
        done: bothPaths,
        when: anyOf(bothPaths, { not: LEFT_VILLAGE }),
        availableWhen: anyOf(beenIn(0x11d), beenIn(0x11e)),
        revealWhen: anyOf(beenIn(0x11d), beenIn(0x11e)),
    },
    {
        id: 'locked-house',
        title: 'The locked house by the garden',
        group: 'side',
        where: 'Way to the garden, by the fountain',
        detail: 'Go back with Ashley and lift her up to the window: she opens it from inside.',
        reward: 'The Broken Butterfly, a treasure and money.',
        done: took(42),
        when: anyOf(took(42), { not: LEFT_GARDEN }),
        availableWhen: chaptersBehind(10),
        revealWhen: chaptersBehind(10),
        pins: [{ pinId: 'item_8', locationId: roomId(0x20a) }],
    },
];
