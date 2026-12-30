import type { CatalogueCounter, CatalogueItem, CatalogueLayout } from '@mabelguide/sdk';
import { TREASURE_LISTS } from './guide/treasures.js';
import { weaponTold } from './guide/weapons.js';
import { RE4_KEYS, RE4_SUPPLIES, RE4_TREASURES, RE4_WEAPONS, supplyPicture, treasureCounter, type HeldItem } from './items.js';
import { beenIn, FROM_THE_START, holds } from './marks.js';
import { MEDALLIONS } from './medallions.js';

/*
 * The Inventory page, as the game parts it: the case's guns and supplies, then its Keys and Treasures
 * screen. Keys are used up and treasures sold, so only what is held is drawn; what has been found over
 * the whole game is in the lists its counts open.
 */

const itemOf = ({ id, name }: HeldItem): CatalogueItem => ({ id, label: name, icon: id });

/* a name held back hides whatever says it, so a gun's waits for what Ref's does, and a treasure's, which
 * tells nothing of the story, for nothing */
export const items: CatalogueItem[] = [...RE4_WEAPONS.map(w => ({ ...itemOf(w), revealWhen: weaponTold(w.id) })), ...RE4_KEYS.map(itemOf), ...RE4_TREASURES.map(t => ({ ...itemOf(t), count: treasureCounter(t.id), revealWhen: FROM_THE_START }))];

export const heldCounters: CatalogueCounter[] = [
    ...RE4_SUPPLIES.map(s => ({ id: s.counter, label: s.name, icon: supplyPicture(s), amount: true as const })),
    { id: 'medallions', label: 'Blue medallions', max: MEDALLIONS.length, revealWhen: beenIn(0x103) },
    ...TREASURE_LISTS.map(l => ({ id: l.counter, label: l.title, max: l.treasures.length, revealWhen: l.revealWhen })),
    ...RE4_TREASURES.map(t => ({ id: treasureCounter(t.id), label: t.name, amount: true as const, revealWhen: holds(t.id) })),
];

const heldOnly = (list: readonly HeldItem[]) => list.map(({ id }) => ({ id, when: holds(id) }));

export const inventoryLayouts: CatalogueLayout[] = [
    { kind: 'slotGrid', id: 'weapons', title: 'Weapons', columns: 4, count: false, slots: heldOnly(RE4_WEAPONS) },
    { kind: 'counters', id: 'supplies', title: 'Ammunition and healing', counters: RE4_SUPPLIES.map(s => s.counter) },
    { kind: 'slotGrid', id: 'keys', title: 'Keys', columns: 4, count: false, slots: heldOnly(RE4_KEYS) },
    { kind: 'slotGrid', id: 'treasures', title: 'Treasures', columns: 4, count: false, slots: heldOnly(RE4_TREASURES) },
    { kind: 'counters', id: 'found', title: 'Found so far', counters: ['medallions', ...TREASURE_LISTS.map(l => l.counter)] },
];
