/*
 * Ids only: hint, room, script object and item numbers, no value, text or place from the game ("ids
 * commit, values don't", the core's data-licensing.md). tools/disc.test.ts, run where PRIME_DISC names
 * the player's own disc, holds every row to it.
 */
import type { PrimeWorldId } from '../worlds.js';

/*
 * What raises and drops each of the game's hints, as the disc's own scripts say. The tests play by this
 * table, never by what the guide believes: a hint raised once is never raised again, and a drop counts
 * even before the hint was raised.
 */
export interface HintTurn {
    readonly hint: number;
    readonly turn: 'raise' | 'drop';
    readonly world: PrimeWorldId;
    readonly room: number;
    /** the object that tells the game */
    readonly by: number;
    /** going in there, taking the pickup `by`, or winning the fight (or breaking the wall) before the prize */
    readonly when: 'visit' | 'take' | 'win';
    /** the item without which going in there does nothing, or with which it does nothing any more */
    readonly needs?: number;
    readonly endsWith?: number;
}

export const HINT_TURNS: readonly HintTurn[] = [
    { hint: 0, turn: 'raise', world: 'chozo-ruins', room: 16, by: 0x10013d, when: 'visit' },
    { hint: 0, turn: 'drop', world: 'chozo-ruins', room: 22, by: 0x160071, when: 'visit' },
    { hint: 0, turn: 'drop', world: 'chozo-ruins', room: 36, by: 0x2401dc, when: 'take' },
    { hint: 1, turn: 'raise', world: 'chozo-ruins', room: 19, by: 0x1302a7, when: 'visit' },
    { hint: 1, turn: 'drop', world: 'chozo-ruins', room: 39, by: 0x27006f, when: 'visit' },
    { hint: 1, turn: 'drop', world: 'chozo-ruins', room: 48, by: 0x30278a, when: 'take' },
    { hint: 2, turn: 'raise', world: 'chozo-ruins', room: 36, by: 0x2401dc, when: 'take' },
    { hint: 2, turn: 'drop', world: 'chozo-ruins', room: 30, by: 0x1e0172, when: 'take' },
    { hint: 3, turn: 'raise', world: 'chozo-ruins', room: 48, by: 0x30278a, when: 'take' },
    { hint: 3, turn: 'drop', world: 'chozo-ruins', room: 49, by: 0x31000a, when: 'take' },
    { hint: 4, turn: 'raise', world: 'phendrana-drifts', room: 2, by: 0x1402014e, when: 'visit' },
    { hint: 4, turn: 'drop', world: 'phendrana-drifts', room: 4, by: 0x4007d, when: 'visit' },
    { hint: 4, turn: 'drop', world: 'phendrana-drifts', room: 16, by: 0x1000e1, when: 'take' },
    { hint: 5, turn: 'raise', world: 'tallon-overworld', room: 0, by: 0x21e, when: 'visit' },
    { hint: 5, turn: 'drop', world: 'tallon-overworld', room: 14, by: 0xe0006, when: 'visit' },
    { hint: 6, turn: 'raise', world: 'chozo-ruins', room: 1, by: 0x10062, when: 'visit' },
    { hint: 6, turn: 'drop', world: 'chozo-ruins', room: 36, by: 0x2401dc, when: 'take' },
    { hint: 7, turn: 'raise', world: 'chozo-ruins', room: 36, by: 0x2401dc, when: 'take' },
    { hint: 7, turn: 'drop', world: 'chozo-ruins', room: 9, by: 0x90024, when: 'take' },
    { hint: 8, turn: 'raise', world: 'chozo-ruins', room: 9, by: 0x90024, when: 'take' },
    { hint: 8, turn: 'drop', world: 'chozo-ruins', room: 48, by: 0x30278a, when: 'take' },
    { hint: 10, turn: 'raise', world: 'chozo-ruins', room: 48, by: 0x30278a, when: 'take' },
    { hint: 10, turn: 'drop', world: 'chozo-ruins', room: 37, by: 0x4250064, when: 'visit' },
    { hint: 11, turn: 'raise', world: 'chozo-ruins', room: 37, by: 0x425001e, when: 'win' },
    { hint: 11, turn: 'drop', world: 'chozo-ruins', room: 24, by: 0x18003b, when: 'visit' },
    { hint: 11, turn: 'drop', world: 'magmoor-caverns', room: 16, by: 0x100044, when: 'visit' },
    { hint: 11, turn: 'drop', world: 'tallon-overworld', room: 23, by: 0x170046, when: 'visit' },
    { hint: 12, turn: 'raise', world: 'magmoor-caverns', room: 0, by: 0x4000068, when: 'visit' },
    { hint: 12, turn: 'raise', world: 'magmoor-caverns', room: 16, by: 0x10007a, when: 'visit' },
    { hint: 12, turn: 'drop', world: 'magmoor-caverns', room: 13, by: 0xd0046, when: 'visit' },
    { hint: 13, turn: 'raise', world: 'phendrana-drifts', room: 2, by: 0x1402014e, when: 'visit' },
    { hint: 13, turn: 'drop', world: 'phendrana-drifts', room: 16, by: 0x1000e1, when: 'take' },
    { hint: 14, turn: 'raise', world: 'phendrana-drifts', room: 16, by: 0x1003d6, when: 'visit' },
    { hint: 14, turn: 'drop', world: 'tallon-overworld', room: 6, by: 0x600d5, when: 'win' },
    { hint: 15, turn: 'raise', world: 'tallon-overworld', room: 4, by: 0x40007, when: 'take' },
    { hint: 15, turn: 'drop', world: 'phendrana-drifts', room: 14, by: 0xe0058, when: 'take' },
    { hint: 16, turn: 'raise', world: 'phendrana-drifts', room: 30, by: 0x1e0464, when: 'visit' },
    { hint: 16, turn: 'drop', world: 'phendrana-drifts', room: 33, by: 0x2100b3, when: 'visit' },
    { hint: 16, turn: 'drop', world: 'phendrana-drifts', room: 40, by: 0x428011c, when: 'take' },
    { hint: 17, turn: 'raise', world: 'phendrana-drifts', room: 30, by: 0x1e02f6, when: 'take' },
    { hint: 17, turn: 'drop', world: 'chozo-ruins', room: 41, by: 0x290085, when: 'take' },
    { hint: 18, turn: 'raise', world: 'phendrana-drifts', room: 14, by: 0xe0058, when: 'take' },
    { hint: 18, turn: 'drop', world: 'phendrana-drifts', room: 40, by: 0x428011c, when: 'take' },
    { hint: 19, turn: 'raise', world: 'phendrana-drifts', room: 40, by: 0x428011c, when: 'take' },
    { hint: 19, turn: 'drop', world: 'phendrana-drifts', room: 24, by: 0xc180073, when: 'win' },
    { hint: 20, turn: 'raise', world: 'phendrana-drifts', room: 24, by: 0xc180073, when: 'win' },
    { hint: 20, turn: 'drop', world: 'chozo-ruins', room: 61, by: 0x3d0003, when: 'take' },
    { hint: 21, turn: 'raise', world: 'chozo-ruins', room: 61, by: 0x3d0003, when: 'take' },
    { hint: 21, turn: 'drop', world: 'phendrana-drifts', room: 53, by: 0x35001f, when: 'take' },
    { hint: 22, turn: 'raise', world: 'phendrana-drifts', room: 53, by: 0x35001f, when: 'take' },
    { hint: 22, turn: 'drop', world: 'tallon-overworld', room: 8, by: 0x80265, when: 'visit', needs: 21 },
    { hint: 23, turn: 'raise', world: 'tallon-overworld', room: 27, by: 0x1b013d, when: 'visit' },
    { hint: 23, turn: 'drop', world: 'tallon-overworld', room: 43, by: 0x2b0038, when: 'visit' },
    { hint: 24, turn: 'raise', world: 'phazon-mines', room: 2, by: 0x20407, when: 'visit' },
    { hint: 24, turn: 'drop', world: 'phazon-mines', room: 27, by: 0x1b04b1, when: 'take' },
    { hint: 25, turn: 'raise', world: 'phazon-mines', room: 27, by: 0x1b04b1, when: 'take' },
    { hint: 25, turn: 'drop', world: 'phazon-mines', room: 9, by: 0x90003, when: 'take' },
    { hint: 26, turn: 'raise', world: 'phazon-mines', room: 32, by: 0x2005b1, when: 'visit', endsWith: 13 },
    { hint: 26, turn: 'drop', world: 'tallon-overworld', room: 42, by: 0x2a0021, when: 'take' },
    { hint: 27, turn: 'raise', world: 'phazon-mines', room: 9, by: 0x90003, when: 'take' },
    { hint: 27, turn: 'drop', world: 'magmoor-caverns', room: 21, by: 0x15001f, when: 'take' },
    { hint: 28, turn: 'raise', world: 'phazon-mines', room: 35, by: 0x23007f, when: 'visit' },
    { hint: 28, turn: 'drop', world: 'magmoor-caverns', room: 21, by: 0x15001f, when: 'take' },
    { hint: 29, turn: 'raise', world: 'magmoor-caverns', room: 21, by: 0x15001f, when: 'take' },
    { hint: 29, turn: 'drop', world: 'tallon-overworld', room: 42, by: 0x2a0021, when: 'take' },
    { hint: 30, turn: 'raise', world: 'magmoor-caverns', room: 21, by: 0x15001f, when: 'take' },
    { hint: 30, turn: 'drop', world: 'phazon-mines', room: 26, by: 0x41a0295, when: 'win' },
    { hint: 31, turn: 'raise', world: 'phazon-mines', room: 26, by: 0x41a0295, when: 'win' },
    { hint: 31, turn: 'drop', world: 'tallon-overworld', room: 16, by: 0x3810028e, when: 'win' },
];
