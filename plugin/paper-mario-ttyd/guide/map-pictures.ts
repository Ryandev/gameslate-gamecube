import type { PinRule } from '@mabelguide/sdk';
import { BADGES, ITEMS, KEY_ITEMS } from '../items.js';
import { PAINTED_LATER, worldIcon, worldPin } from './world.js';
import { LYING } from './thing-places.js';

/* The pictures of the Map's marks: what lies in the open as itself, the rest as what it is in. */

/** A mark's label, the picture's id, and the game's own character that is drawn for it (tools/icons.ts). */
export const BOXES = [
    { label: 'Chest', icon: 'map-chest', model: 'MOBJ_TreasureBox' },
    { label: 'Block', icon: 'map-block', model: 'MOBJ_HatenaBlock' },
    { label: 'Brick', icon: 'map-brick', model: 'MOBJ_Block' },
    { label: 'Save block', icon: 'map-save-block', model: 'MOBJ_SaveBlock' },
] as const;
/** The two things he collects, by their place in the game's own list of icons. */
export const COLLECTED = [
    { label: 'Star Piece', icon: 'map-star-piece', picture: 405 },
    { label: 'Shine Sprite', icon: 'map-shine-sprite', picture: 0x10a },
] as const;

const inTheOpen = new Set(LYING.filter(([, , pin]) => pin.startsWith('item_')).map(([no]) => no));
/* the disc writes its names with a straight mark */
const onTheDisc = (name: string): string => name.replaceAll('’', "'");

/* on the painted map, what the journal paints there later */
const sights = PAINTED_LATER.map(([area]): PinRule => ({ id: worldIcon(area), match: { ids: [worldPin(area)] }, icon: worldIcon(area) }));

export const PIN_RULES: PinRule[] = [
    ...sights,
    ...[...BOXES, ...COLLECTED].map(({ label, icon }) => ({ id: icon, match: { label }, icon })),
    ...[...KEY_ITEMS, ...ITEMS, ...BADGES].filter(i => inTheOpen.has(i.no)).map(({ no, id, name }) => ({ id: `lies-${no}`, match: { label: onTheDisc(name) }, icon: id })),
];
