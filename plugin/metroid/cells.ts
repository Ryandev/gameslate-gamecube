/** A room's cell, one no other world has: a list of every world's rooms marks its cells by it. */
export const roomCell = (worldId: string, index: number): string => `${worldId}_${index}`;

/**
 * The cell a room's pins are in, which nothing is drawn in. A room the game's map doesn't show yet
 * keeps its shape in the outline (`exploredWhen`), but its pins are nothing at all until then, short
 * of Everything (`secretWhen`): a "?" over no room says nothing a player can use.
 */
export const pinCell = (worldId: string, index: number): string => `pins_${worldId}_${index}`;
