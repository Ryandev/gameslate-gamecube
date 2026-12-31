import type { CatalogueMission, Condition, MissionSection } from '@mabelguide/sdk';
import { SKY_KEYS_TOLD } from '../inventory.js';
import { pickupId, pickupsOf } from '../pickups.js';
import { PRIME2_WORLDS, type Prime2WorldId } from '../worlds.js';
import { ERRANDS, pickedUp, placeBehind, placeNamed, STORY, type StoryPlace } from './story.js';

/*
 * What the walkthrough doesn't carry, on the Side Quests tab (beside a walkthrough the app draws no
 * main ones): the nine last keys as one quest with a count, and any upgrade the story went on
 * without, for Next has gone on too.
 */
const LEFT_BEHIND = 'Left behind';
const FOUND = 'Found';
export const missionSections: MissionSection[] = [{ section: LEFT_BEHIND, note: 'You went on without what is here.' }];

const worldName = (id: Prime2WorldId): string => PRIME2_WORLDS.find(w => w.id === id)?.name ?? '';

const allKeys: Condition = { counter: 'skyTempleKeys', gte: pickupsOf('sky-temple-keys') };
const KEYS = { title: 'Sky Temple Keys', group: 'side', done: allKeys, availableWhen: SKY_KEYS_TOLD, revealWhen: SKY_KEYS_TOLD } as const;

/** A side quest's title is no place's name alone: held back, that would hold back the step that says a longer one ("Undertemple Access"). */
const backTo = (title: string): string => title.replace(/^Go (back )?to /, 'Go back to ');

interface LeftBehind extends Pick<StoryPlace, 'id' | 'title' | 'world' | 'text'> {
    readonly object: number;
    /** the place of the story that says it is behind her */
    readonly by: StoryPlace;
}

const LEFT: readonly LeftBehind[] = [
    ...STORY.flatMap(p => (p.upgrade ? [{ ...p, object: p.upgrade.object, by: p }] : [])),
    ...ERRANDS.flatMap(e => STORY.filter(p => p.errands?.includes(e)).map(by => ({ ...e, object: e.upgrade.object, by }))),
];

export const missions: CatalogueMission[] = [
    { ...KEYS, id: 'sky-temple-keys', detail: 'Bring all nine to the Sky Temple Gateway to open the way up.', when: { not: allKeys }, progress: { counter: 'skyTempleKeys', target: pickupsOf('sky-temple-keys') } },
    ...LEFT.map(({ id, title, world, text, object, by }): CatalogueMission => {
        const taken = pickedUp(world, object);
        return {
            id: `missed-${id}`,
            title: backTo(title),
            group: 'side',
            section: LEFT_BEHIND,
            where: worldName(world),
            detail: text,
            done: taken,
            when: { all: [placeBehind(by), { not: taken }] },
            revealWhen: placeNamed(by),
            pins: [{ pinId: pickupId({ object }), locationId: world }],
        };
    }),
    { ...KEYS, id: 'sky-temple-keys-found', section: FOUND, when: allKeys },
];
