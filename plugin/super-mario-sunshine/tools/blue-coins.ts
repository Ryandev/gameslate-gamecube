import { guard, type AssetOutput, type CollectibleEntry } from '@mabelguide/sdk';
import { blueCoinFlag, flagSet } from '../flags.js';
import { BLUE_COIN_LISTS, FOUND } from '../found.js';
import { PLACES, type Place } from '../stages.js';
import { episodeWords } from '../words.js';
import { HELD, placeSpots, playedIn, type Held } from './pins.js';
import type { PlacedThing } from './scenery.js';

/*
 * The lists of blue coins, one for each area, made from the player's own disc: what holds each coin,
 * and which episodes have it. The save says which are left.
 */

export { BLUE_COIN_LISTS };

interface Coin {
    readonly place: Place;
    readonly held: Held;
    readonly spots: { readonly id: string; readonly scenes: readonly number[] }[];
}

const MOVES = 'Its spot changes with the episode. The Map marks the one for the episode you are in.';
const SOMETIMES = 'It is not there at every point of the story.';
const IN_THE_OPEN = 'Nothing hides it.';

/** The heading a coin is counted under: the place, and the episodes that have it unless all do. */
function headingOf({ place, spots }: Coin, scenes: number): { heading: string; always: boolean; first: number } {
    const on = [...new Set(spots.flatMap(s => s.scenes))];
    const played = playedIn(place, on);
    const always = on.length === scenes;
    return { heading: always || played.length === 0 ? place.name : `${place.name}, ${episodeWords(played).toLowerCase()}`, always, first: always ? -1 : (played[0] ?? 0) };
}

function coinsOf(place: Place, episodes: ReadonlyMap<number, readonly PlacedThing[]>): Map<number, Coin> {
    const coins = new Map<number, Coin>();
    for (const { id, found: { blue }, episodes: scenes } of placeSpots(place, episodes)) {
        if (!blue) continue;
        const coin = coins.get(blue.no) ?? { place, held: blue.held, spots: [] };
        coin.spots.push({ id, scenes });
        coins.set(blue.no, coin);
    }
    return coins;
}

function entryOf(area: number, no: number, coin: Coin, scenes: number): { entry: CollectibleEntry; first: number } {
    const { heading, always, first } = headingOf(coin, scenes);
    const { name, how } = HELD[coin.held];
    const noted = coin.spots.length > 1 ? MOVES : !always && heading === coin.place.name ? SOMETIMES : undefined;
    const shown = coin.spots.reduce((a, b) => (b.scenes.length > a.scenes.length ? b : a));
    return {
        first,
        /* no locationId: the app would head the row with the place's name alone, and the count by episode would go */
        entry: { id: `blue_${area}_${no}`, name, locationName: heading, where: [how || IN_THE_OPEN, noted].filter(t => t !== undefined).join(' '), collectedBy: flagSet(blueCoinFlag(area, no)), pinId: shown.id },
    };
}

const areaOf = (place: Place): number => (place.area === 0 ? 1 : place.area);

/** One file for all the lists, by the ids the counts have. */
export function blueCoinLists(placedIn: (place: Place) => ReadonlyMap<number, readonly PlacedThing[]>): AssetOutput {
    const lists = Object.fromEntries(FOUND.map(({ id, area, blueCoins }) => {
        const rows = PLACES.filter(p => areaOf(p) === area).flatMap((place, order) => {
            const episodes = placedIn(place);
            return [...coinsOf(place, episodes)].map(([no, coin]) => ({ no, order, ...entryOf(area, no, coin, episodes.size) }));
        });
        rows.sort((a, b) => a.order - b.order || a.first - b.first || a.no - b.no);
        /* a coin two places have is listed where it comes first */
        const once = rows.filter((r, i) => rows.findIndex(o => o.no === r.no) === i);
        guard(once.length === blueCoins, () => `${id}: ${once.length} blue coins on the disc, and the game counts ${blueCoins}`);
        return [id, once.map(r => r.entry)];
    }));
    return { kind: 'notes', id: BLUE_COIN_LISTS, json: JSON.stringify(lists) };
}
