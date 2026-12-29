import type { CatalogueMission, Condition, MissionSection } from '@gameslate/sdk';
import { ARTIFACTS_TOLD } from '../inventory.js';
import { allPickups, pickupId, pickupsOf, takenWhen } from '../pickups.js';
import type { PrimeWorldId } from '../worlds.js';
import { PRIME_WORLDS } from '../worlds.js';
import { placeBehind, placeNamed, SIDE_PLACES, STORY } from './story.js';

/*
 * What the walkthrough doesn't carry, on the Side Quests tab (beside a walkthrough the app draws no
 * main ones): the artifacts as one quest with a count, the extras the game's hints lead to, and any
 * upgrade the story went on without, for Next has gone on too.
 */
const LEFT_BEHIND = 'Left behind';

export const missionSections: MissionSection[] = [{ section: LEFT_BEHIND, note: 'You went on without what is here.' }];

const worldName = (id: PrimeWorldId): string => PRIME_WORLDS.find(w => w.id === id)?.name ?? '';

/* the pickup's own record that it was taken */
const taken = (world: PrimeWorldId, object: number): Condition[] =>
    allPickups().flatMap(({ worldId, pickup }) => (worldId === world && pickup.object === object ? [takenWhen(worldId, pickup)] : []));

export const missions: CatalogueMission[] = [
    {
        id: 'artifacts',
        title: 'Chozo Artifacts',
        group: 'side',
        detail: 'Bring all twelve to the temple to open the way on.',
        done: { counter: 'artifacts', gte: pickupsOf('artifacts') },
        availableWhen: ARTIFACTS_TOLD,
        revealWhen: ARTIFACTS_TOLD,
        progress: { counter: 'artifacts', target: pickupsOf('artifacts') },
    },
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
                detail: p.text,
                done,
                when: { all: [placeBehind(p), { not: done }] },
                revealWhen: placeNamed(p),
                pins: [{ pinId: pickupId(p.upgrade), locationId: p.world }],
            },
        ];
    }),
    ...SIDE_PLACES.map((p): CatalogueMission => {
        const done: Condition = { any: taken(p.world, p.object) };
        const told: Condition = { any: [placeNamed(p), done] };
        return {
            id: `side-${p.id}`,
            title: p.name,
            group: 'side',
            where: worldName(p.world),
            detail: p.text,
            ...(p.needs ? { needsText: p.needs } : {}),
            done,
            availableWhen: told,
            revealWhen: placeNamed(p),
            pins: [{ pinId: pickupId(p), locationId: p.world }],
        };
    }),
];
