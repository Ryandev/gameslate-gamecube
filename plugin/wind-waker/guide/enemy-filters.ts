import {
    guard,
    guardNotNull,
    type ActorFacts,
    type ActorFilter,
    type ActorNotesReference,
    type Condition,
} from '@mabelguide/sdk';
import { findStoryReveal, held, MET } from './conditions.js';
import { SAVE_READ_FLAG } from '../save-flags.js';
import type { TwwFoe } from './foes.js';

/*
 * Ref's list of enemies (TWW-66, TWW-67, TWW-78): each with where it is met, what says it was, and its filters: the
 * bosses, and the places. A place is where the story takes Link: Outset, the open sea, the Forsaken Fortress, Forest
 * Haven, each dungeon and Ganon's Tower. The lone caves (Outset's Savage Labyrinth too), the submarines and Hyrule are
 * left out: too few sources list who waits in each.
 */

export type EnemyPlace =
    | 'outset'
    | 'great-sea'
    | 'forsaken-fortress'
    | 'dragon-roost-cavern'
    | 'forest-haven'
    | 'forbidden-woods'
    | 'tower-of-the-gods'
    | 'earth-temple'
    | 'wind-temple'
    | 'ganons-tower';

const KIND_FILTER = 'kind';
const BOSS_CHOICE = 'boss';
const PLACE_FILTER = 'place';

interface PlaceChoice {
    readonly id: EnemyPlace;
    readonly label: string;
    /** the place the game reports there; left out where it reports several, since a choice takes one */
    readonly locationId?: string;
    /** when the save shows Link has been there; Outset is where he starts */
    readonly reached?: Condition;
}

/* in the order the story reaches them. A dungeon is offered with its boss's own gate, the item
 * found in it, so its chip never names a place before the entries do */
const PLACES: readonly PlaceChoice[] = [
    { id: 'outset', label: 'Outset Island', locationId: 'outset-island' },
    /* its 49 sectors are a place each, so the list can't open on it */
    { id: 'great-sea', label: 'The Great Sea', reached: held('sail') },
    { id: 'forsaken-fortress', label: 'Forsaken Fortress', locationId: 'forsaken-fortress-sector', reached: held('sail') },
    { id: 'dragon-roost-cavern', label: 'Dragon Roost Cavern', locationId: 'dragon-roost-cavern', reached: MET.gohma },
    /* the Great Deku Tree gives the leaf there */
    { id: 'forest-haven', label: 'Forest Haven', locationId: 'forest-haven', reached: held('deku-leaf') },
    { id: 'forbidden-woods', label: 'Forbidden Woods', locationId: 'forbidden-woods', reached: MET.kalleDemos },
    { id: 'tower-of-the-gods', label: 'Tower of the Gods', locationId: 'tower-of-the-gods', reached: MET.gohdan },
    { id: 'earth-temple', label: 'Earth Temple', locationId: 'earth-temple', reached: MET.jalhalla },
    { id: 'wind-temple', label: 'Wind Temple', locationId: 'wind-temple', reached: MET.molgera },
    { id: 'ganons-tower', label: 'Ganon’s Tower', reached: MET.puppetGanon },
];

export const TWW_ENEMY_FILTERS: ActorFilter[] = [
    { id: KIND_FILTER, label: 'Kind', choices: [{ id: BOSS_CHOICE, label: 'Bosses' }] },
    {
        id: PLACE_FILTER,
        label: 'Place',
        startsOnHere: true,
        choices: PLACES.map(({ id, label, locationId, reached }) => ({
            id,
            label,
            ...(locationId ? { locationId } : {}),
            ...(reached ? { revealWhen: reached } : {}),
        })),
    },
];

/* The app draws an enemy whose `seenWhen` it can't read as met, and at the title nothing of the save is read, nor on a
 * load, which has a real place. One met from the start stays named through a load. */
export const inAFile = (when?: Condition): Condition => ({ all: [{ not: { at: 'menus' } }, ...(when ? [{ flag: SAVE_READ_FLAG }, when] : [])] });

export const TWW_ENEMIES_REFERENCE: ActorNotesReference = {
    id: 'enemies',
    title: 'Enemies',
    intro: 'Foes met so far, and how to beat each. Tap one for more.',
    filters: TWW_ENEMY_FILTERS,
};

/** The page is there from the first moment of a file: the first island has some. */
export const ANY_FOE_MET: Condition = inAFile();

/** When a name may be told: a boss's own gate, else having been to a place it is met in on the first visit. */
export function foeMet(name: string, { places, later = [], boss }: TwwFoe): Condition | undefined {
    /* he is named long before he is fought */
    if (name === 'Ganondorf') return MET.puppetGanon;
    if (boss) {
        const met = findStoryReveal(name);
        guardNotNull(met, `wind-waker: no gate names ${name}`);
        return met;
    }
    const early = PLACES.filter(p => places.includes(p.id) && !later.includes(p.id));
    guard(early.length > 0, `wind-waker: ${name} is met nowhere first`);
    const gates = early.flatMap(p => p.reached ?? []);
    /* one of them is where the game starts */
    return gates.length < early.length ? undefined : { any: gates };
}

/** Where its card says it is: the place it is first met in. A later one's name could be news to the player. */
export function foeWhere({ places, later = [] }: TwwFoe): string {
    const first = PLACES.find(p => places.includes(p.id) && !later.includes(p.id));
    guardNotNull(first, 'wind-waker: an enemy listed is met nowhere first');
    return places.length > 1 ? `${first.label}, and other places` : first.label;
}

/** Which of the filters' choices an enemy is in. */
export const foeFilters = (foe: TwwFoe): NonNullable<ActorFacts['filters']> => ({
    ...(foe.boss ? { [KIND_FILTER]: [BOSS_CHOICE] } : {}),
    [PLACE_FILTER]: PLACES.filter(p => foe.places.includes(p.id)).map(p => p.id),
});

/** Where an enemy comes in the list: with its first place (the bosses are last in TWW_FOES, so last there too). */
export const foeOrder = (foe: TwwFoe): number => PLACES.findIndex(p => foe.places.includes(p.id));
