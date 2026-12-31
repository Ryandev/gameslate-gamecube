/*
 * Ids only: hint, room, script object and item numbers, no value, text or place from the game ("ids
 * commit, values don't", the core's data-licensing.md). tools/disc.test.ts, run where PRIME2_DISC
 * names the player's own disc, holds every row to it but its `when`, which is our reading of it.
 */
import type { Prime2WorldId } from '../worlds.js';

/*
 * What raises and drops each of the game's hints, as the disc's own scripts say. The tests play by
 * this table, never by what the guide believes: a hint raised once is never raised again, and a drop
 * counts even before the hint was raised.
 */
interface Turn {
    readonly hint: number;
    readonly turn: 'raise' | 'drop';
    readonly world: Prime2WorldId;
    readonly room: number;
    /** the object that tells the game */
    readonly by: number;
    /** the item with which it is not raised any more */
    readonly unlessHeld?: number;
}
/** Going in there; taking the pickup `taken`; or what the place is for: a talk, a scan, a fight won, a portal woken. */
export type HintTurn = Turn & ({ readonly when: 'visit' | 'do' } | { readonly when: 'take'; readonly taken: number });

export const HINT_TURNS: readonly HintTurn[] = [
    { hint: 0, turn: 'raise', world: 'temple-grounds', room: 17, by: 0x110067, when: 'visit' },
    { hint: 0, turn: 'drop', world: 'temple-grounds', room: 43, by: 0x2b0070, when: 'visit' },
    { hint: 0, turn: 'drop', world: 'temple-grounds', room: 43, by: 0x2b00e9, when: 'do' },
    { hint: 1, turn: 'raise', world: 'great-temple', room: 0, by: 0x36, when: 'visit' },
    { hint: 1, turn: 'drop', world: 'great-temple', room: 1, by: 0x100c2, when: 'visit' },
    { hint: 1, turn: 'drop', world: 'great-temple', room: 2, by: 0x8020149, when: 'do' },
    { hint: 2, turn: 'raise', world: 'temple-grounds', room: 11, by: 0xb0098, when: 'do' },
    { hint: 2, turn: 'drop', world: 'temple-grounds', room: 18, by: 0x12004c, when: 'visit' },
    { hint: 2, turn: 'drop', world: 'temple-grounds', room: 43, by: 0x2b013b, when: 'do' },
    { hint: 3, turn: 'raise', world: 'temple-grounds', room: 43, by: 0x2b00e8, when: 'do' },
    { hint: 3, turn: 'drop', world: 'great-temple', room: 7, by: 0x7001f, when: 'do' },
    { hint: 4, turn: 'raise', world: 'great-temple', room: 7, by: 0x7001a, when: 'do' },
    { hint: 4, turn: 'drop', world: 'temple-grounds', room: 24, by: 0x180072, when: 'do' },
    { hint: 5, turn: 'raise', world: 'temple-grounds', room: 24, by: 0x180071, when: 'do' },
    { hint: 5, turn: 'drop', world: 'agon-wastes', room: 39, by: 0x270026, when: 'do' },
    { hint: 6, turn: 'raise', world: 'agon-wastes', room: 39, by: 0x270024, when: 'do' },
    { hint: 6, turn: 'drop', world: 'agon-wastes', room: 18, by: 0x12027e, when: 'do' },
    { hint: 7, turn: 'raise', world: 'agon-wastes', room: 18, by: 0x12027b, when: 'do' },
    { hint: 7, turn: 'drop', world: 'agon-wastes', room: 25, by: 0x190105, when: 'take', taken: 0x190003 },
    { hint: 8, turn: 'raise', world: 'agon-wastes', room: 25, by: 0x190104, when: 'take', taken: 0x190003 },
    { hint: 8, turn: 'raise', world: 'agon-wastes', room: 42, by: 0x2a0387, when: 'visit' },
    { hint: 8, turn: 'drop', world: 'agon-wastes', room: 52, by: 0x340029, when: 'take', taken: 0x3400c1 },
    { hint: 9, turn: 'raise', world: 'agon-wastes', room: 52, by: 0x34000b, when: 'take', taken: 0x3400c1 },
    { hint: 9, turn: 'drop', world: 'agon-wastes', room: 42, by: 0x2a00a0, when: 'do' },
    { hint: 10, turn: 'raise', world: 'agon-wastes', room: 42, by: 0x2a00a1, when: 'do' },
    { hint: 10, turn: 'drop', world: 'agon-wastes', room: 67, by: 0x430036, when: 'take', taken: 0x430061 },
    { hint: 11, turn: 'raise', world: 'agon-wastes', room: 67, by: 0x43003a, when: 'take', taken: 0x430061 },
    { hint: 11, turn: 'drop', world: 'agon-wastes', room: 36, by: 0x24002c, when: 'take', taken: 0x28240265 },
    { hint: 12, turn: 'raise', world: 'agon-wastes', room: 67, by: 0x430052, when: 'take', taken: 0x430061, unlessHeld: 34 },
    { hint: 12, turn: 'drop', world: 'agon-wastes', room: 38, by: 0x2601ea, when: 'take', taken: 0x2601de },
    { hint: 13, turn: 'raise', world: 'agon-wastes', room: 67, by: 0x43003f, when: 'take', taken: 0x430061, unlessHeld: 33 },
    { hint: 13, turn: 'drop', world: 'agon-wastes', room: 50, by: 0x3202f7, when: 'take', taken: 0x320283 },
    { hint: 14, turn: 'raise', world: 'agon-wastes', room: 67, by: 0x430040, when: 'take', taken: 0x430061, unlessHeld: 32 },
    { hint: 14, turn: 'drop', world: 'agon-wastes', room: 27, by: 0x1b0008, when: 'take', taken: 0x1b0120 },
    { hint: 15, turn: 'raise', world: 'agon-wastes', room: 47, by: 0x2f001a, when: 'do' },
    { hint: 15, turn: 'drop', world: 'agon-wastes', room: 39, by: 0x270147, when: 'do' },
    { hint: 16, turn: 'raise', world: 'agon-wastes', room: 39, by: 0x270131, when: 'do' },
    { hint: 16, turn: 'drop', world: 'great-temple', room: 7, by: 0x70044, when: 'do' },
    { hint: 17, turn: 'raise', world: 'great-temple', room: 7, by: 0x7003f, when: 'do' },
    { hint: 17, turn: 'drop', world: 'temple-grounds', room: 30, by: 0x1e0076, when: 'do' },
    { hint: 18, turn: 'raise', world: 'temple-grounds', room: 30, by: 0x1e0078, when: 'do' },
    { hint: 18, turn: 'drop', world: 'torvus-bog', room: 41, by: 0x29001b, when: 'do' },
    { hint: 19, turn: 'raise', world: 'torvus-bog', room: 41, by: 0x290019, when: 'do' },
    { hint: 19, turn: 'drop', world: 'torvus-bog', room: 31, by: 0x1f0087, when: 'do' },
    { hint: 20, turn: 'raise', world: 'torvus-bog', room: 31, by: 0x1f0086, when: 'do' },
    { hint: 20, turn: 'drop', world: 'torvus-bog', room: 28, by: 0x1c00df, when: 'take', taken: 0x1c006c },
    { hint: 21, turn: 'raise', world: 'torvus-bog', room: 28, by: 0x1c00dc, when: 'take', taken: 0x1c006c },
    { hint: 21, turn: 'drop', world: 'temple-grounds', room: 7, by: 0x70096, when: 'take', taken: 0x70057 },
    { hint: 21, turn: 'drop', world: 'temple-grounds', room: 47, by: 0x82f00d7, when: 'do' },
    { hint: 22, turn: 'raise', world: 'temple-grounds', room: 7, by: 0x70094, when: 'take', taken: 0x70057 },
    { hint: 22, turn: 'raise', world: 'temple-grounds', room: 47, by: 0x82f009c, when: 'do' },
    { hint: 22, turn: 'drop', world: 'torvus-bog', room: 66, by: 0x420044, when: 'take', taken: 0x420040 },
    { hint: 23, turn: 'raise', world: 'torvus-bog', room: 66, by: 0x420043, when: 'take', taken: 0x420040 },
    { hint: 23, turn: 'drop', world: 'torvus-bog', room: 59, by: 0x3b0070, when: 'take', taken: 0xc3b022f },
    { hint: 24, turn: 'raise', world: 'torvus-bog', room: 59, by: 0x3b0078, when: 'take', taken: 0xc3b022f },
    { hint: 24, turn: 'drop', world: 'torvus-bog', room: 32, by: 0x200473, when: 'do' },
    { hint: 25, turn: 'raise', world: 'torvus-bog', room: 59, by: 0x3b0071, when: 'take', taken: 0xc3b022f, unlessHeld: 37 },
    { hint: 25, turn: 'drop', world: 'torvus-bog', room: 16, by: 0x1001b2, when: 'take', taken: 0x1001b6 },
    { hint: 26, turn: 'raise', world: 'torvus-bog', room: 59, by: 0x3b0074, when: 'take', taken: 0xc3b022f, unlessHeld: 36 },
    { hint: 26, turn: 'drop', world: 'torvus-bog', room: 53, by: 0x350016, when: 'take', taken: 0x3500f0 },
    { hint: 27, turn: 'raise', world: 'torvus-bog', room: 59, by: 0x3b0076, when: 'take', taken: 0xc3b022f, unlessHeld: 35 },
    { hint: 27, turn: 'drop', world: 'torvus-bog', room: 28, by: 0x1c014c, when: 'take', taken: 0x1c0157 },
    { hint: 28, turn: 'raise', world: 'torvus-bog', room: 43, by: 0x2b0021, when: 'do' },
    { hint: 28, turn: 'drop', world: 'torvus-bog', room: 41, by: 0x2900e7, when: 'do' },
    { hint: 29, turn: 'raise', world: 'torvus-bog', room: 41, by: 0x2900e8, when: 'do' },
    { hint: 29, turn: 'drop', world: 'great-temple', room: 7, by: 0x7003e, when: 'do' },
    { hint: 30, turn: 'raise', world: 'great-temple', room: 7, by: 0x70147, when: 'do' },
    { hint: 30, turn: 'drop', world: 'temple-grounds', room: 51, by: 0x330081, when: 'do' },
    { hint: 31, turn: 'raise', world: 'temple-grounds', room: 51, by: 0x330080, when: 'do' },
    { hint: 31, turn: 'drop', world: 'sanctuary-fortress', room: 55, by: 0x3700ac, when: 'do' },
    { hint: 32, turn: 'raise', world: 'sanctuary-fortress', room: 55, by: 0x3700af, when: 'do' },
    { hint: 32, turn: 'drop', world: 'sanctuary-fortress', room: 20, by: 0x1404f1, when: 'take', taken: 0x1402ae },
    { hint: 33, turn: 'raise', world: 'sanctuary-fortress', room: 20, by: 0x1404ef, when: 'take', taken: 0x1402ae },
    { hint: 33, turn: 'drop', world: 'torvus-bog', room: 60, by: 0x3c02d5, when: 'take', taken: 0x83c0217 },
    { hint: 34, turn: 'raise', world: 'torvus-bog', room: 60, by: 0x3c02d6, when: 'take', taken: 0x83c0217 },
    { hint: 34, turn: 'drop', world: 'sanctuary-fortress', room: 65, by: 0x41018e, when: 'take', taken: 0x4100a7 },
    { hint: 35, turn: 'raise', world: 'sanctuary-fortress', room: 65, by: 0x41018f, when: 'take', taken: 0x4100a7 },
    { hint: 35, turn: 'drop', world: 'sanctuary-fortress', room: 44, by: 0x2c0065, when: 'take', taken: 0x2c0067 },
    { hint: 36, turn: 'raise', world: 'sanctuary-fortress', room: 44, by: 0x2c0062, when: 'take', taken: 0x2c0067 },
    { hint: 36, turn: 'drop', world: 'sanctuary-fortress', room: 53, by: 0x3501e1, when: 'do' },
    { hint: 37, turn: 'raise', world: 'sanctuary-fortress', room: 44, by: 0x2c0064, when: 'take', taken: 0x2c0067, unlessHeld: 40 },
    { hint: 37, turn: 'drop', world: 'sanctuary-fortress', room: 35, by: 0x23013e, when: 'take', taken: 0x230082 },
    { hint: 38, turn: 'raise', world: 'sanctuary-fortress', room: 44, by: 0x2c0063, when: 'take', taken: 0x2c0067, unlessHeld: 39 },
    { hint: 38, turn: 'drop', world: 'sanctuary-fortress', room: 50, by: 0x32002a, when: 'take', taken: 0x32010b },
    { hint: 39, turn: 'raise', world: 'sanctuary-fortress', room: 44, by: 0x2c0038, when: 'take', taken: 0x2c0067, unlessHeld: 38 },
    { hint: 39, turn: 'drop', world: 'sanctuary-fortress', room: 15, by: 0xf017c, when: 'take', taken: 0xf0159 },
    { hint: 40, turn: 'raise', world: 'sanctuary-fortress', room: 64, by: 0x4000d7, when: 'do' },
    { hint: 40, turn: 'drop', world: 'sanctuary-fortress', room: 55, by: 0x3701eb, when: 'do' },
    { hint: 41, turn: 'raise', world: 'sanctuary-fortress', room: 55, by: 0x3701ec, when: 'do' },
    { hint: 41, turn: 'drop', world: 'great-temple', room: 7, by: 0x703ad, when: 'do' },
    { hint: 42, turn: 'raise', world: 'great-temple', room: 7, by: 0x703ae, when: 'do' },
    { hint: 42, turn: 'drop', world: 'temple-grounds', room: 42, by: 0x2a01ed, when: 'do' },
    { hint: 43, turn: 'raise', world: 'temple-grounds', room: 42, by: 0x2a0210, when: 'do' },
    { hint: 43, turn: 'drop', world: 'great-temple', room: 11, by: 0xb02a3, when: 'do' },
];
