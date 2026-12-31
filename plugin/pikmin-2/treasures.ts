import type { Condition } from '@mabelguide/sdk';

/*
 * The treasures that lie above ground. The game counts them in two lists, one of the things the
 * ship learns something from (its kit) and one of all the rest, and a treasure is its place there.
 */

export const TREASURE_LISTS = { treasure: 188, kit: 13 } as const;
export type TreasureList = keyof typeof TREASURE_LISTS;
export const TREASURE_COUNT = TREASURE_LISTS.treasure + TREASURE_LISTS.kit;

export interface Treasure {
    readonly id: string;
    readonly name: string;
    readonly list: TreasureList;
    readonly index: number;
}

const lying = (index: number, name: string, list: TreasureList = 'treasure'): Treasure => ({ id: treasureId(list, index), name, list, index });

export function treasureId(list: TreasureList, index: number): string {
    return `${list}-${index}`;
}

export const GROUND_TREASURES: readonly Treasure[] = [
    lying(47, 'Fossilized Ursidae'),
    lying(157, 'Spiny Alien Treat'),
    lying(142, 'Courage Reactor'),
    lying(71, 'Unspeakable Wonder'),
    lying(62, 'Pink Menace'),
    lying(87, 'Utter Scrap'),
    lying(73, 'Temporal Mechanism'),
    lying(11, 'Geographic Projection', 'kit'),
    lying(42, 'Sunseed Berry'),
    lying(155, 'Chance Totem'),
    lying(185, 'Air Brake'),
    lying(44, 'Decorative Goo'),
    lying(173, 'Healing Cask'),
    lying(130, 'Pilgrim Bulb'),
    lying(118, 'Massage Girdle'),
    lying(172, 'Gherkin Gate'),
    lying(140, 'Optical Illustration'),
    lying(77, 'Impediment Scourge'),
    lying(152, 'Fortified Delicacy'),
    lying(53, 'Onion Replica'),
    lying(72, 'Aquatic Mine'),
    lying(76, 'Doomsday Apparatus'),
    lying(50, 'Conifer Spire'),
    lying(45, 'Anti-hiccup Fungus'),
    lying(27, 'Armored Nut'),
    lying(183, 'Seed of Greed'),
];

/** The flag that holds once the ship has a treasure. */
export const gotFlag = (id: string): string => `got-${id}`;
export const hasTreasure = (id: string): Condition => ({ flag: gotFlag(id) });
/** The pin of a treasure he hasn't got: the game names one only once it is in the ship. */
export const unknownPin = (id: string): string => `${id}-unknown`;
export const UNKNOWN_TREASURE = 'A treasure';
