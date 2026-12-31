/*! Derived from doldecomp/sms (CC0-1.0): how the save numbers its flags (include/System/FlagManager.hpp, TFlagManager::getBlueCoinFlag, getNozzleRight) */
import { guard, type Condition } from '@mabelguide/sdk';

/* The save's flags, one bit each: a Shine Sprite or a blue coin found, a nozzle allowed, a place visited. */

export const FLAG_SET = 'saved';
export const FLAG_BYTES = 119;

/** The counter that says which of a place's episodes this is, from 0. */
export const EPISODE_COUNTER = 'episode';

/* the Shine Sprites given for blue coins, in two runs */
const TRADED = [[0x46, 0x55], [0x6c, 0x73]] as const;
export const isTraded = (shine: number): boolean => TRADED.some(([first, last]) => shine >= first && shine <= last);

const BLUE_COINS = 0x78;
const NOZZLES = 0x366;
const VISITED = 0x3a5;
export const YOSHI = 0x38f;
/** The Shine Sprite an egg outside the plaza waits for. */
export const YOSHI_ELSEWHERE = 0x21;
export const SHINES = 0x78;
export const BLUE_COINS_AN_AREA = 50;

const AREAS = 9;
/* what the airstrip has counts for the plaza */
const counted = (area: number): number => (area === 0 ? 1 : area);

export function blueCoinFlag(area: number, coin: number): number {
    guard(counted(area) <= AREAS && coin >= 0 && coin < BLUE_COINS_AN_AREA, () => `no blue coin ${coin} in area ${area}`);
    return BLUE_COINS + (counted(area) - 1) * BLUE_COINS_AN_AREA + coin;
}

export const NOZZLE = { rocket: 0, turbo: 1 } as const;
export const nozzleFlag = (area: number, nozzle: number): number => NOZZLES + (counted(area) - 1) * 2 + nozzle;
export const visitedFlag = (area: number): number => VISITED + area;

/** That a flag is set; the save keeps them eight to a byte, the first in the lowest bit. */
export const flagSet = (flag: number): Condition => ({ bit: { set: FLAG_SET, index: flag >> 3, mask: 1 << (flag & 7) } });
