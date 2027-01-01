import { guardNotNull, type CatalogueMission, type Condition } from '@mabelguide/sdk';
import { getRoom } from '../rooms.js';
import { bossOf, metWhen } from './foes.js';
import { past } from './story.js';

/* The fights the story's own counter goes past without, each listed once the way to it is open. */
export const SKIPPED_SECTION = 'Fights you can skip';

interface Skipped {
    readonly unit: number;
    readonly from: Condition;
    readonly title: string;
    readonly detail: string;
    readonly reward?: string;
}

const SKIPPED: readonly Skipped[] = [
    { unit: 7, from: past(7), title: 'The toll on the way to the east side', detail: 'Whoever stands there wants ten coins each time. Say no and win the fight, and the way is free from then on.' },
    { unit: 76, from: past(197), title: 'The crowd in the steeple’s hall', detail: 'Go back into the hall once the box of Boos is open. A swarm closes in: swing the hammer or spin to knock off those that cling to you, twenty in all. Let twenty hold on and they carry you out. Then what is left of them becomes one.', reward: 'The Lucky Start badge' },
    { unit: 171, from: past(112), title: 'The bottom of the pit under Rogueport', detail: 'A hundred floors, and each tenth has a chest and a pipe out. There is no saving below, so cook, fill your bag and leave by a pipe when it goes badly.', reward: 'The Return Postage badge' },
];

export const skippedFights: CatalogueMission[] = SKIPPED.map(({ unit, from, title, detail, reward }) => {
    const boss = bossOf(unit);
    guardNotNull(boss, `no boss goes by ${unit}`);
    return {
        id: `skipped-${unit}`,
        title,
        group: 'side',
        section: SKIPPED_SECTION,
        detail,
        ...(reward === undefined ? {} : { reward }),
        done: boss.beaten,
        when: from,
        availableWhen: from,
        revealWhen: from,
        where: getRoom(boss.room).name,
        pins: [{ pinId: 'boss_0', locationId: boss.room, when: metWhen(unit) }],
    };
});
