import type { CatalogueCounter } from '@mabelguide/sdk';
import { blueCoinFlag, BLUE_COINS_AN_AREA, isTraded, SHINES, visitedFlag } from './flags.js';
import { LAST_SHINE, sinceBoathouse, sinceIn } from './guide/conditions.js';
import { TRADED } from './guide/missions.js';
import { extraOf, hundredOf } from './shines.js';
import { AREA } from './stages.js';

/*
 * What has been found, place by place, counted from the save's own flags. A place he hasn't been to
 * has no count: its name waits.
 */

const FOR_A_SHINE = 10;
const COURSES = 7;
const inAll = Array.from({ length: SHINES }, (_, no) => no);

interface Found {
    readonly id: string;
    readonly name: string;
    readonly area: number;
    readonly shines: readonly number[];
    readonly blueCoins: number;
}

const ofCourse = (course: number): number[] => inAll.filter(no => (no >= course * FOR_A_SHINE && no <= extraOf(course, 1)) || no === hundredOf(course));
const COURSE_SHINES = Array.from({ length: COURSES }, (_, c) => ofCourse(c));
const elsewhere = new Set([...COURSE_SHINES.flat(), LAST_SHINE]);
const course = (id: string, name: string, area: number, no: number): Found => ({ id, name, area, shines: COURSE_SHINES[no] ?? [], blueCoins: 30 });

/** The places the counts are told by, the airstrip's with the plaza's as the game does. */
export const FOUND: readonly Found[] = [
    { id: 'Plaza', name: 'Delfino Plaza', area: AREA.plaza, shines: inAll.filter(no => !elsewhere.has(no)), blueCoins: 20 },
    course('Bianco', 'Bianco Hills', AREA.bianco, 0),
    course('Ricco', 'Ricco Harbor', AREA.ricco, 1),
    course('Gelato', 'Gelato Beach', AREA.gelato, 2),
    course('Pinna', 'Pinna Park', AREA.pinna, 3),
    course('Sirena', 'Sirena Beach', AREA.sirena, 4),
    course('Noki', 'Noki Bay', AREA.noki, 5),
    course('Pianta', 'Pianta Village', AREA.pianta, 6),
    { id: 'Corona', name: 'Corona Mountain', area: AREA.corona, shines: [LAST_SHINE], blueCoins: 10 },
];

/** The file of blue coins the player's disc gives (tools/blue-coins.ts). */
export const BLUE_COIN_LISTS = 'blue-coins';

export const shinesIn = (id: string): string => `shines${id}`;
export const blueCoinsIn = (id: string): string => `blueCoins${id}`;
/** Blue coins found and not yet given for a Shine Sprite. */
export const TO_TRADE = 'blueCoinsToTrade';

export const isSet = (flags: readonly number[], no: number): boolean => ((flags[no >> 3] ?? 0) & (1 << (no & 7))) !== 0;

export function foundIn(flags: readonly number[]): Record<string, number> {
    const count = (nos: readonly number[]): number => nos.filter(no => isSet(flags, no)).length;
    const coins = (area: number): number => count(Array.from({ length: BLUE_COINS_AN_AREA }, (_, i) => blueCoinFlag(area, i)));
    const traded = count(inAll.filter(isTraded));
    const left = FOUND.reduce((n, { area }) => n + coins(area), 0) - traded * FOR_A_SHINE;
    return {
        ...Object.fromEntries(FOUND.filter(({ area }) => isSet(flags, visitedFlag(area))).flatMap(({ id, area, shines }) => [[shinesIn(id), count(shines)], [blueCoinsIn(id), coins(area)]])),
        [TRADED]: traded,
        /* a cheated save has the Shine Sprites and not the coins: nothing true to say */
        ...(left >= 0 ? { [TO_TRADE]: left } : {}),
    };
}

export const foundCounters: readonly CatalogueCounter[] = [
    ...FOUND.map(({ id, name, area, shines }): CatalogueCounter => ({ id: shinesIn(id), label: name, icon: 'shine', max: shines.length, revealWhen: sinceIn(area) })),
    ...FOUND.map(({ id, name, area, blueCoins }): CatalogueCounter => ({ id: blueCoinsIn(id), label: name, icon: 'blue-coin', max: blueCoins, revealWhen: sinceIn(area) })),
    { id: TRADED, label: 'Shine Sprites from blue coins', icon: 'shine', amount: true, revealWhen: sinceBoathouse },
    { id: TO_TRADE, label: 'Blue Coins to trade', icon: 'blue-coin', amount: true, revealWhen: sinceBoathouse },
];
