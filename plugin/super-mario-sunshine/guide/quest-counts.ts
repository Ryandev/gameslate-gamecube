import type { CatalogueCounter } from '@mabelguide/sdk';
import { ICON } from '../icons.js';
import { episodesOf, PLACES, type Place } from '../stages.js';

/*
 * How far along a quest is that asks for coins. The game counts the coins of this visit and starts again at the
 * next one, so a quest has its count only where its coins are.
 */

export const RED_ASKED = 8;
export const GOLD_ASKED = 100;
export const redCount = (place: string): string => `reds-${place}`;
export const goldCount = (area: number): string => `gold-${area}`;

/* where the player chooses an episode, the side quest's red coins are the eighth's */
const LAST_EPISODE = 7;
/* a fight and a secret course have no room for a hundred */
const hasAHundred = ({ id, secret }: Place): boolean => !secret && !/-secret-\d$/.test(id);

export function questCounts(place: Place, scene: number, { coins, redCoins }: { readonly coins: number; readonly redCoins: number }): Record<string, number> {
    const isTheirs = episodesOf(place, scene)?.includes(LAST_EPISODE) ?? true;
    return { ...(isTheirs ? { [redCount(place.id)]: redCoins } : {}), ...(hasAHundred(place) ? { [goldCount(place.area)]: coins } : {}) };
}

/** Each is the count of a quest, and under "Coins of this visit" while he is there. */
export const questCounters: readonly CatalogueCounter[] = [
    ...PLACES.map(({ id }): CatalogueCounter => ({ id: redCount(id), label: 'Red Coins here', icon: ICON.redCoin, max: RED_ASKED, amount: true })),
    ...[...new Set(PLACES.map(p => p.area))].map((area): CatalogueCounter => ({ id: goldCount(area), label: 'Coins here', icon: ICON.coin, max: GOLD_ASKED, amount: true })),
];
