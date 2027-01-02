import type { RoomThingKind } from '@mabelguide/sdk';

/* The kinds of thing to use in an area, for the chat; which are where is the player's disc's (tools/things.ts). */

const gate = { states: { used: 'down', unused: 'still standing' } } as const;
const ANY = 'Any Pikmin set on it.';

export const THINGS = [
    { id: 'white-gate', name: 'White gate', workedBy: ANY, does: 'Comes down, and stays down.', ...gate, reference: 'way-white-gate' },
    { id: 'black-gate', name: 'Black gate', workedBy: ANY, does: 'Comes down, slower than a white one, and stays down.', ...gate, reference: 'way-black-gate' },
    { id: 'electric-gate', name: 'Electric gate', workedBy: 'Yellow Pikmin. It kills the others.', does: 'Comes down, and stays down.', ...gate, reference: 'way-electric-gate' },
    { id: 'bridge', name: 'Bridge or ramp', workedBy: ANY, does: 'Carries everyone across, or up.', states: { used: 'built', unused: 'not built yet' }, reference: 'way-bridge' },
    { id: 'bag', name: 'Paper bag', workedBy: 'The weight of enough Pikmin on top.', does: 'Lies flat, and is no longer in the way.', states: { used: 'flat', unused: 'still standing' }, reference: 'way-bag' },
    { id: 'seesaw', name: 'Seesaw block', workedBy: 'The weight of Pikmin thrown on it, more than on its partner.', does: 'Goes down, and its partner goes up.', moves: true, reference: 'way-seesaw' },
    { id: 'clog', name: 'Clog', workedBy: 'Blue Pikmin, for it stands in the water.', does: 'Lets the water run off.', states: { used: 'out', unused: 'still in' }, reference: 'way-clog' },
    { id: 'berries', name: 'Plant with berries', workedBy: 'Pikmin set on it, when it has berries.', does: 'Drops berries. Ten of a colour make a spray, and more grow after a while.' },
    { id: 'mould', name: 'Lump of mould', workedBy: ANY, does: 'Breaks up. While it grows, the plants near it wither.' },
    { id: 'grass', name: 'Patch of grass', workedBy: 'Pikmin set on it: they pull it up.', does: 'Some patches hide nectar.' },
    { id: 'pebbles', name: 'Heap of pebbles', workedBy: 'Pikmin set on it: they clear it away.', does: 'Some heaps hide nectar.' },
] as const satisfies readonly RoomThingKind[];

export type ThingKind = (typeof THINGS)[number]['id'];
