import { BIG_ONES, type Surprise } from '../creatures.js';

export type BigOne = (typeof BIG_ONES)[number]['id'];

/** By the game's four letters for a cave, or an area's folder, and there the sublevels. */
export const BIG_WAITS: Readonly<Record<BigOne, Readonly<Record<string, readonly number[]>>>> = {
    empress: { t_03: [8], f_01: [5], l_02: [11] },
    'burrowing-snagret': { tutorial: [], forest: [], f_02: [5], f_04: [3, 6], l_02: [4] },
    'giant-breadbug': { y_02: [6] },
    emperor: { f_03: [7], l_01: [4], l_02: [10] },
    'beady-long-legs': { yakushima: [], y_01: [5], l_02: [14] },
    'man-at-legs': { t_02: [9], l_02: [13] },
    'raging-long-legs': { l_02: [15] },
    'pileated-snagret': { f_04: [7], l_02: [4] },
    'ranging-bloyster': { y_03: [7], l_02: [7] },
    'titan-dweevil': { l_03: [14] },
    'segmented-crawbster': { l_01: [10] },
    waterwraith: { y_04: [1, 2, 3, 4, 5] },
    'toady-bloyster': { yakushima: [] },
};

export const isBig = (id: Surprise): id is Exclude<Surprise, 'mamuta'> => BIG_ONES.some(b => b.id === id);
