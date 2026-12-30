import type { Condition } from '@mabelguide/sdk';
import { enteredFlag, flagBit, roomFlagsSet, TAKEN_SET } from './rooms.js';

/* What the game itself has marked: its story's flags, its doors', the things taken, the rooms entered
 * and the chapters ended. The flags are numbered as the game numbers them. */

export const STORY_SET = 'story';
export const DOORS_SET = 'doors';

const bitOf = (set: string, flag: number): Condition => ({ bit: { set, ...flagBit(flag) } });

export const told = (flag: number): Condition => bitOf(STORY_SET, flag);
export const doorOpened = (flag: number): Condition => bitOf(DOORS_SET, flag);
export const took = (flag: number): Condition => bitOf(TAKEN_SET, flag);
/** A mark a room's own script makes there: a cup set on its statue, a puzzle solved. */
export const doneIn = (room: number, flag: number): Condition => bitOf(roomFlagsSet(room), flag);
export const beenIn = (room: number): Condition => ({ flag: enteredFlag(room) });
export const holds = (item: string): Condition => ({ has: item });
/** That many of the game's chapters are behind him: 1-1 is the first, 5-4 the eighteenth. */
export const chaptersBehind = (count: number): Condition => ({ counter: 'chaptersDone', gte: count });
/** In the castle the village is behind him for good, and on the island the castle is. */
export const LEFT_VILLAGE = beenIn(0x200);
export const LEFT_CASTLE = beenIn(0x300);
/** Past this the locked house by the garden is out of reach. */
export const LEFT_GARDEN = beenIn(0x214);
/** Any of a list worked out elsewhere: the sandbox has no unbounded argument lists. */
export const anyIn = (conditions: readonly Condition[]): Condition => ({ any: [...conditions] });
/** For a name that tells nothing: always so. */
export const FROM_THE_START: Condition = chaptersBehind(0);
export const anyOf = (...conditions: readonly Condition[]): Condition => ({ any: [...conditions] });
export const allOf = (...conditions: readonly Condition[]): Condition => ({ all: [...conditions] });
