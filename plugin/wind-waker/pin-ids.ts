/*
 * The ids of the map's collectible pins that the checklists point at (tools/pins.ts builds the
 * pins, the Pieces of Heart checklist names them), so a checklist's pin id and the map's can't
 * drift apart. A pin's id is its save slot: the save table and the chest's or item's bit.
 */

/** A chest's pin: the save table it keeps its opened bit in, and its number there. */
export const chestPinId = (table: number, no: number): string => `chest_${table}_${no}`;

/** A field item's pin, for an item saved in its table's field-item word. */
export const fieldItemPinId = (table: number, bit: number): string => `item_${table}_${bit}`;
