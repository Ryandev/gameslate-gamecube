/* The kinds of pin a room's map carries, by the id of the switch each has in Map Options. */

export const PIN_CATEGORIES = {
    ways: 'ways',
    typewriters: 'typewriters',
    bosses: 'bosses',
    merchant: 'merchant',
    ladders: 'ladders',
    medallions: 'medallions',
    treasure: 'treasure',
    keys: 'keys',
    supplies: 'supplies',
    files: 'files',
} as const;
