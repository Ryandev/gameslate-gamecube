import { guard, type CatalogueMission, type Condition, type MissionSection } from '@mabelguide/sdk';
import { ARTIFACTS_TOLD } from '../inventory.js';
import { givesLine, takesLine } from './lines.js';
import { PRIME_UPGRADES } from '../items.js';
import { allPickups, namePickup, pickupId, pickupsOf, takenWhen } from '../pickups.js';
import type { PrimeWorldId } from '../worlds.js';
import { PRIME_WORLDS } from '../worlds.js';
import { placeBehind, placeNamed, SIDE_PLACES, sidePlaceNamed, STORY, type SidePlace } from './story.js';

/*
 * What the walkthrough doesn't carry, on the Side Quests tab (beside a walkthrough the app draws no
 * main ones): the artifacts as one quest with a count, the extras the game's hints lead to, and any
 * upgrade the story went on without, for Next has gone on too. What a quest gives is the last line of its
 * directions, which wait behind "Show how": the app's reward line doesn't wait, so it is on the found ones
 * alone, which stand last in a section of their own.
 */
const LEFT_BEHIND = 'Left behind';
const FOUND = 'Found';

export const missionSections: MissionSection[] = [{ section: LEFT_BEHIND, note: 'You went on without what is here.' }];

const worldName = (id: PrimeWorldId): string => PRIME_WORLDS.find(w => w.id === id)?.name ?? '';

/* the pickup's name, and its own record that it was taken */
function prizeOf(p: SidePlace): { name: string; taken: Condition; told: Condition } {
    const found = allPickups().find(a => a.worldId === p.world && a.pickup.object === p.object);
    guard(found !== undefined, () => `${p.id}: no such pickup`);
    const taken = takenWhen(found.worldId, found.pickup);
    return { name: namePickup(found.pickup).name, taken, told: { any: [sidePlaceNamed(p), taken] } };
}

const upgradeName = (id: string): string => PRIME_UPGRADES.find(u => u.id === id)?.name ?? '';

const allArtifacts: Condition = { counter: 'artifacts', gte: pickupsOf('artifacts') };
const ARTIFACTS = { title: 'Chozo Artifacts', group: 'side', done: allArtifacts, availableWhen: ARTIFACTS_TOLD, revealWhen: ARTIFACTS_TOLD } as const;

export const missions: CatalogueMission[] = [
    {
        ...ARTIFACTS,
        id: 'artifacts',
        detail: 'Bring all twelve to the temple to open the way on.',
        when: { not: allArtifacts },
        progress: { counter: 'artifacts', target: pickupsOf('artifacts') },
    },
    ...SIDE_PLACES.map((p): CatalogueMission => {
        const { name, taken, told } = prizeOf(p);
        return {
            id: `side-${p.id}`,
            title: p.name,
            group: 'side',
            where: worldName(p.world),
            detail: `${p.text}${givesLine(name)}`,
            ...(p.needs ? { needsText: p.needs } : {}),
            done: taken,
            when: { not: taken },
            availableWhen: sidePlaceNamed(p),
            revealWhen: told,
            pins: [{ pinId: pickupId(p), locationId: p.world }],
        };
    }),
    ...STORY.flatMap((p): CatalogueMission[] => {
        if (!p.upgrade) return [];
        const done: Condition = { has: p.upgrade.item };
        return [
            {
                id: `missed-${p.id}`,
                title: p.name,
                group: 'side',
                section: LEFT_BEHIND,
                where: worldName(p.world),
                detail: `${p.text}${takesLine(p.needs, PRIME_UPGRADES)}${givesLine(upgradeName(p.upgrade.item))}`,
                done,
                when: { all: [placeBehind(p), { not: done }] },
                revealWhen: placeNamed(p),
                pins: [{ pinId: pickupId(p.upgrade), locationId: p.world }],
            },
        ];
    }),
    ...SIDE_PLACES.map((p): CatalogueMission => {
        const { name, taken, told } = prizeOf(p);
        return { id: `side-${p.id}-found`, title: p.name, group: 'side', section: FOUND, where: worldName(p.world), reward: name, done: taken, when: taken, revealWhen: told };
    }),
    { ...ARTIFACTS, id: 'artifacts-found', section: FOUND, when: allArtifacts },
];
