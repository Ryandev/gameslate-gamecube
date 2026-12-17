import type { CatalogueChip, Condition } from '@gameslate/sdk';
import { placeId, TWW_MENUS, TWW_PLACES } from '../places.js';
import { TWW_SEA_ROOMS, TWW_STAGES } from '../stages.js';
import { ALL_PEARLS, TRIFORCE_QUEST_STARTED } from './conditions.js';

/*
 * Chips for the moment the player is in. A chip shows only while its `when` is met, so one that
 * rests on a value the pack doesn't track yet (the pearls, the shards, the items) stays hidden
 * until it does, rather than guessing.
 */

const atAny = (ids: readonly string[]): Condition => ({ any: ids.map(at => ({ at })) });

/* the dungeons, by the stage names they start with; the sea sectors named for them and the
 * tower's cutscene stage aren't in */
export const DUNGEON_NAMES = [
    'Savage Labyrinth',
    'Wind Temple',
    'Forsaken Fortress',
    'Dragon Roost Cavern',
    "Ganon's Tower",
    'Earth Temple',
    'Tower of the Gods',
    'Forbidden Woods',
] as const;

const SEA_PLACES = new Set(TWW_SEA_ROOMS.map(placeId));

export const DUNGEON_PLACES: readonly string[] = [
    ...new Set(
        Object.values(TWW_STAGES)
            .filter(
                name => DUNGEON_NAMES.some(d => name.startsWith(d)) && !name.includes('Cutscene'),
            )
            .map(placeId)
            .filter(id => !SEA_PLACES.has(id)),
    ),
];

/* the tower once risen: the chip asks how to raise it, so it stays quiet inside */
const TOWER_PLACES = [...TWW_PLACES.keys()].filter(
    id => id.startsWith('tower-of-the-gods') && !SEA_PLACES.has(id),
);

export const chips: CatalogueChip[] = [
    {
        id: 'where-next',
        label: 'Where next?',
        prompt: 'From what I have so far, where should I head next from {location}, and what do I need there?',
        /* the pearls' count stands for the progress the prompt names: unread, the chip stays hidden */
        when: { all: [{ not: { at: TWW_MENUS.id } }, { counter: 'pearls', gte: 0 }] },
    },
    {
        id: 'dungeon-stuck',
        label: 'Stuck in {location}?',
        prompt: 'I’m stuck in {location}. Give me a small nudge for the room I’m in, without solving the whole dungeon.',
        when: atAny(DUNGEON_PLACES),
    },
    {
        id: 'island-here',
        label: 'What’s at {location}?',
        prompt: 'I’m sailing by {location}. What is there to find, and what do I need to reach it?',
        when: atAny([...SEA_PLACES]),
    },
    {
        id: 'low-hearts',
        label: 'Low on hearts',
        prompt: 'I’m down to {counter:hearts} hearts at {location}. Where can I recover nearby, and is a fairy or a potion close?',
        when: {
            all: [
                { counter: 'hearts', lte: 1 },
                { counter: 'heartsMax', gte: 3 },
            ],
        },
    },
    {
        id: 'no-magic',
        label: 'Out of magic',
        prompt: 'My magic is empty at {location}. Where can I refill it nearby?',
        when: {
            all: [
                { counter: 'magicMax', gte: 16 },
                { counter: 'magic', lte: 0 },
            ],
        },
    },
    {
        id: 'next-pearl',
        label: 'Where’s the next pearl?',
        prompt: 'I have {counter:pearls} of the three goddess pearls. Where is the next one from {location}?',
        /* after the voyage begins: at the start the pearls aren't part of the story yet */
        when: { all: [{ not: ALL_PEARLS }, { not: { at: TWW_MENUS.id } }, { has: 'wind-waker' }] },
    },
    {
        id: 'raise-tower',
        label: 'Tower of the Gods: call it up',
        prompt: 'I have all three pearls. Where do they go, and how do I get the tower they call up from the sea and go inside, starting from {location}?',
        when: { all: [ALL_PEARLS, { not: { has: 'bow' } }, { not: atAny(TOWER_PLACES) }] },
        /* its label names the tower, held back until the pearls (TWW-49, SPOILERS-26) */
        revealWhen: ALL_PEARLS,
    },
    {
        id: 'next-shard',
        label: 'Next Triforce shard',
        prompt: 'I have {counter:triforceShards} of the eight Triforce shards. Which one is easiest from {location}, and what do I need?',
        when: { all: [TRIFORCE_QUEST_STARTED, { counter: 'triforceShards', lte: 7 }] },
    },
];
