import type { CatalogueMission, Condition } from '@mabelguide/sdk';
import { beatenFlag, bossPin, type BossId } from '../bosses.js';
import { allOf, anyOf, beenIn, chaptersBehind, LEFT_GARDEN, LEFT_VILLAGE, took } from '../marks.js';
import { MEDALLIONS } from '../medallions.js';
import { roomId } from '../rooms.js';

/* What a player can leave undone: the few things off the road worth going back for, each told once its
 * place has been seen, and gone from the list once the way back to it is shut. */

const COUNT = MEDALLIONS.length;
const allShot = { counter: 'medallions', gte: COUNT } as const;
const bothPaths = allOf(beenIn(0x11d), beenIn(0x11e));
const seenChurch = anyOf(beenIn(0x108), beenIn(0x118));

/** A big fight he may leave be: told once he has been where it is, kept once won, gone with the way back. */
/* named by its place: who it is waits until it is before him */
function optionalFight({ boss, title, room, where, gone, reward }: { boss: BossId; title: string; room: number; where: string; gone: Condition; reward?: string }): CatalogueMission {
    const won = { flag: beatenFlag(boss) };
    return {
        id: `beat-${boss}`,
        title,
        group: 'side',
        where,
        detail: 'You can go on without winning it. How to beat what fights you there is in Ref once it is before you.',
        ...(reward === undefined ? {} : { reward }),
        done: won,
        when: anyOf(won, { not: gone }),
        availableWhen: beenIn(room),
        revealWhen: beenIn(room),
        pins: [{ pinId: bossPin(boss), locationId: roomId(room) }],
    };
}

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
    optionalFight({ boss: 'bella-sisters', title: 'The fight on the left-hand path', room: 0x11d, where: 'The left-hand path', gone: LEFT_VILLAGE, reward: 'The key to the last door of the path.' }),
    optionalFight({ boss: 'path-gigante', title: 'The fight on the right-hand path', room: 0x11e, where: 'The right-hand path', gone: LEFT_VILLAGE }),
    /* the lift out of the drains goes one way */
    optionalFight({ boss: 'verdugo', title: 'The fight in the drains', room: 0x221, where: 'The drains', gone: chaptersBehind(11), reward: 'The Crown Jewel, which fits a treasure.' }),
];
