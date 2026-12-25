import { guardNotNull, type ActorFilter, type Condition, type ReferenceEntry } from '@gameslate/sdk';
import { MET } from './conditions.js';

/*
 * The filters on Ref's Enemies: the bosses, and the places an enemy is met in. A place is where
 * the story takes Link: Outset, the Forsaken Fortress, Forest Haven, each dungeon and Ganon's
 * Tower. The lone caves (Outset's Savage Labyrinth too), the submarines, Hyrule and the rest of
 * the sea are left out: too few sources list who waits in each.
 */

export type EnemyPlace =
    | 'outset'
    | 'forsaken-fortress'
    | 'dragon-roost-cavern'
    | 'forest-haven'
    | 'forbidden-woods'
    | 'tower-of-the-gods'
    | 'earth-temple'
    | 'wind-temple'
    | 'ganons-tower';

/**
 * Where each entry is met, on any visit: two guides agree on each (the commit names them), and the
 * four rematches in Ganon's Tower are stages of their own (stages.ts, Xboss0 to Xboss3).
 */
export const ENEMY_PLACES: Readonly<Record<string, readonly EnemyPlace[]>> = {
    bokoblin: ['outset', 'forsaken-fortress', 'dragon-roost-cavern', 'wind-temple', 'ganons-tower'],
    moblin: ['outset', 'forsaken-fortress', 'dragon-roost-cavern', 'forbidden-woods', 'earth-temple', 'wind-temple', 'ganons-tower'],
    magtail: ['dragon-roost-cavern'],
    chuchu: ['dragon-roost-cavern', 'forest-haven', 'forbidden-woods', 'tower-of-the-gods', 'earth-temple', 'wind-temple', 'ganons-tower'],
    'boko-baba': ['forest-haven', 'forbidden-woods'],
    octorok: ['forest-haven', 'forbidden-woods'],
    gohma: ['dragon-roost-cavern', 'ganons-tower'],
    'kalle-demos': ['forbidden-woods', 'ganons-tower'],
    gohdan: ['tower-of-the-gods'],
    'phantom-ganon': ['forsaken-fortress', 'ganons-tower'],
    'helmaroc-king': ['forsaken-fortress'],
    jalhalla: ['earth-temple', 'ganons-tower'],
    molgera: ['wind-temple', 'ganons-tower'],
    'puppet-ganon': ['ganons-tower'],
};

const BOSSES: ReadonlySet<string> = new Set([
    'gohma',
    'kalle-demos',
    'gohdan',
    'phantom-ganon',
    'helmaroc-king',
    'jalhalla',
    'molgera',
    'puppet-ganon',
]);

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
    { id: 'forsaken-fortress', label: 'Forsaken Fortress', locationId: 'forsaken-fortress-sector', reached: { has: 'sail' } },
    { id: 'dragon-roost-cavern', label: 'Dragon Roost Cavern', locationId: 'dragon-roost-cavern', reached: MET.gohma },
    /* the Great Deku Tree gives the leaf there */
    { id: 'forest-haven', label: 'Forest Haven', locationId: 'forest-haven', reached: { has: 'deku-leaf' } },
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

/** Which of the filters' choices an enemy's entry is in. */
export function enemyFilters(id: string): NonNullable<ReferenceEntry['filters']> {
    const places = ENEMY_PLACES[id];
    guardNotNull(places, `wind-waker: no place lists the enemy ${id}`);
    return {
        ...(BOSSES.has(id) ? { [KIND_FILTER]: [BOSS_CHOICE] } : {}),
        [PLACE_FILTER]: [...places],
    };
}
