import { guard, guardNotNull } from '@mabelguide/sdk';
import { CAVE_TREASURES } from '../cave-treasures.js';
import { readable } from '../flags.js';
import type { BigOne } from './big-waits.js';

/* What a thing is worth to the ship, as the game itself says once it is aboard: each number beside the disc in guide-disc.test.ts. */

const GROUND: Readonly<Record<string, number>> = {
    'treasure-47': 160, 'treasure-157': 50, 'treasure-142': 280, 'treasure-71': 120, 'treasure-62': 100, 'treasure-87': 170, 'treasure-73': 110,
    'kit-11': 200, 'treasure-42': 170, 'treasure-155': 100, 'treasure-185': 100, 'treasure-44': 80, 'treasure-173': 60, 'treasure-130': 55,
    'treasure-118': 100, 'treasure-172': 100, 'treasure-140': 140, 'treasure-77': 50, 'treasure-152': 60, 'treasure-53': 30, 'treasure-72': 80,
    'treasure-76': 3000, 'treasure-50': 15, 'treasure-45': 30, 'treasure-27': 60, 'treasure-183': 70,
};
/** All a cave has. */
export const CAVE_WORTH: Readonly<Record<string, number>> = {
    'emergence-cave': 480, 'subterranean-complex': 1480, 'frontier-cavern': 1395,
    'hole-of-beasts': 1100, 'white-flower-garden': 580, 'bulblax-kingdom': 1240, 'snagret-hole': 1215,
    'citadel-of-spiders': 795, 'gluttons-kitchen': 1190, 'shower-room': 1220, 'submerged-castle': 690,
    'cavern-of-chaos': 1940, 'hole-of-heroes': 2205, 'dream-den': 5965,
};

/** The treasures the big ones have, by who has each. */
export const BIG_HAVE: Readonly<Record<BigOne, Readonly<Record<string, number>>>> = {
    empress: { 'kit-7': 100, 'kit-8': 200, 'treasure-150': 80 },
    'burrowing-snagret': { 'kit-9': 100, 'treasure-2': 40, 'treasure-16': 60 },
    'giant-breadbug': { 'kit-1': 100 },
    emperor: { 'kit-6': 100, 'treasure-168': 150, 'treasure-151': 80 },
    'beady-long-legs': { 'kit-12': 100, 'treasure-147': 80 },
    'man-at-legs': { 'kit-4': 100, 'treasure-148': 80 },
    'raging-long-legs': { 'treasure-146': 250 },
    'pileated-snagret': { 'kit-5': 100, 'treasure-38': 1000 },
    'ranging-bloyster': { 'kit-2': 100, 'treasure-67': 100 },
    'titan-dweevil': { 'treasure-79': 1000, 'treasure-80': 1000, 'treasure-81': 1000, 'treasure-82': 1000, 'treasure-89': 10 },
    'segmented-crawbster': { 'treasure-26': 670 },
    waterwraith: { 'kit-3': 100 },
    'toady-bloyster': { 'treasure-72': 80 },
};

const pokos = (n: number): string => `${readable(n)} Pokos`;

/** What the big ones with these treasures give up. */
export function bigWorth(ids: readonly string[]): string {
    const worth = Object.values(BIG_HAVE).flatMap(has => Object.entries(has)).filter(([id]) => ids.includes(id)).reduce((sum, [, n]) => sum + n, 0);
    return ids.length === 1 ? `A treasure worth ${pokos(worth)}.` : `${ids.length} treasures, ${pokos(worth)} in all.`;
}

export function treasureWorth(id: string): string {
    const n = GROUND[id];
    guardNotNull(n, () => `nothing says what ${id} is worth`);
    return `${pokos(n)} for the ship.`;
}
export function caveWorth(id: string): string {
    const n = CAVE_WORTH[id];
    guardNotNull(n, () => `nothing says what ${id} is worth`);
    const many = CAVE_TREASURES.filter(t => t.cave === id).length;
    guard(many > 1, () => `${id} has ${many} treasures`);
    return `${many} treasures, ${pokos(n)} in all.`;
}
