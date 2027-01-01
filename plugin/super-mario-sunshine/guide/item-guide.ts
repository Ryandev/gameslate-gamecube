import type { Condition, ReferenceEntry } from '@mabelguide/sdk';
import { EPISODE_COUNTER } from '../flags.js';
import { ICON, YOSHI_ITEM } from '../icons.js';
import { nozzleMet, sinceIn, sinceYoshi } from './conditions.js';
import { AREA } from '../stages.js';

/* What a tap on a nozzle or on Yoshi in Items says, and where on the Map it is had: here if this place has one, else in the plaza. */

const PLAZA = 'delfino-plaza';
/** A place with one, and the scenes that have it where not all do. */
export type At = readonly [place: string, first?: number, last?: number];

const standsIn = ([place, first, last = first]: At): Condition => (first === undefined || last === undefined ? { at: place } : { all: [{ at: place }, { counter: EPISODE_COUNTER, gte: first, lte: last }] });
const pinsOf = ([pinId, places]: readonly [string, readonly At[]]): NonNullable<ReferenceEntry['pins']> => [...places.map(at => ({ when: standsIn(at), locationId: at[0], pinId })), { locationId: PLAZA, pinId }];

const LAST = 7;
export const BOXES = {
    hover: ['nozzle_hover_nozzle_0', [['bianco-hills', 3, LAST], ['ricco-harbor', 2, LAST], ['gelato-beach'], ['noki-bay', 3, LAST], ['pianta-village', LAST]]],
    rocket: ['nozzle_rocket_nozzle_0', [['bianco-hills', 3, LAST], ['ricco-harbor', 2, LAST], ['gelato-beach'], ['noki-bay', 5, 6], ['pianta-village', LAST], ['corona-mountain']]],
    turbo: ['nozzle_turbo_nozzle_0', [['bianco-hills', 3, LAST], ['ricco-harbor', 2, LAST], ['gelato-beach'], ['noki-bay', 5]]],
    yoshi: ['egg_0', [['bianco-hills', LAST], ['ricco-harbor', LAST], ['gelato-beach', 5], ['hotel-delfino', 1], ['pianta-village', 4], ['pinna-beach'], ['pinna-park', 3]]],
} as const satisfies Readonly<Record<string, readonly [string, readonly At[]]>>;

export const itemGuide: readonly ReferenceEntry[] = [
    { id: 'item-squirt', title: 'Squirt Nozzle', item: ICON.squirt, summary: 'A jet of water: washes slime, wakes people up, stuns enemies and turns wheels.', where: 'Always on FLUDD.', revealWhen: sinceIn(AREA.plaza) },
    { id: 'item-hover', title: 'Hover Nozzle', item: ICON.hover, summary: 'Holds Mario up for a moment, to cross a gap or put a landing right.', where: 'You start with it. After another nozzle, a blue box gives it back.', pins: pinsOf(BOXES.hover), revealWhen: sinceIn(AREA.plaza) },
    { id: 'item-rocket', title: 'Rocket Nozzle', item: ICON.rocket, summary: 'Hold the spray button until it goes: a blast straight up.', where: 'Red boxes. One you can see through doesn’t work here yet.', pins: pinsOf(BOXES.rocket), revealWhen: nozzleMet('rocket') },
    { id: 'item-turbo', title: 'Turbo Nozzle', item: ICON.turbo, summary: 'A dash over ground or water, fast enough to break through doors.', where: 'Grey boxes. One you can see through doesn’t work here yet.', pins: pinsOf(BOXES.turbo), revealWhen: nozzleMet('turbo') },
    { id: 'item-yoshi', title: 'Yoshi', item: YOSHI_ITEM, summary: 'Eats enemies and fruit, flutters, and spits juice that clears orange slime.', where: 'An egg hatches for the fruit it thinks of. Bring it that fruit.', pins: pinsOf(BOXES.yoshi), revealWhen: sinceYoshi },
];
