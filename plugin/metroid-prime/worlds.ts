/*
 * The game's worlds by the id its save and its disc give them (an MLVL's), and the archive each is
 * in. Ids are facts, like a memory address (data-licensing.md); the rooms' names are game text, read
 * from the player's disc.
 */
export const PRIME_WORLD_IDS = ['space-pirate-frigate', 'chozo-ruins', 'phendrana-drifts', 'tallon-overworld', 'phazon-mines', 'magmoor-caverns', 'impact-crater'] as const;
export type PrimeWorldId = (typeof PRIME_WORLD_IDS)[number];

export interface PrimeWorld {
    readonly mlvl: number;
    readonly id: PrimeWorldId;
    readonly name: string;
    readonly pak: string;
    /** how many rooms it has: how many bits of its flag sets are rooms */
    readonly rooms: number;
    /**
     * The map's level of each room, from the top, where one drawing would lay rooms over each
     * other. Absent: the world is one level.
     */
    readonly levels?: readonly number[];
}

/** The game's own: its map screen lifts and drops the Mines' rooms by these three groups. */
const MINES_LEVELS = [...'000000000000000111121221122121121221212222'].map(Number);
/** Ours: the game's map draws the Crater as one shaft, whose turns lie over each other. */
const CRATER_LEVELS = [...'000000011112'].map(Number);

export const PRIME_WORLDS: readonly PrimeWorld[] = [
    { mlvl: 0x158efe17, id: 'space-pirate-frigate', name: 'Space Pirate Frigate', pak: 'Metroid1.pak', rooms: 28 },
    { mlvl: 0x83f6ff6f, id: 'chozo-ruins', name: 'Chozo Ruins', pak: 'Metroid2.pak', rooms: 64 },
    { mlvl: 0xa8be6291, id: 'phendrana-drifts', name: 'Phendrana Drifts', pak: 'Metroid3.pak', rooms: 56 },
    { mlvl: 0x39f2de28, id: 'tallon-overworld', name: 'Tallon Overworld', pak: 'Metroid4.pak', rooms: 44 },
    { mlvl: 0xb1ac4d65, id: 'phazon-mines', name: 'Phazon Mines', pak: 'metroid5.pak', rooms: 42, levels: MINES_LEVELS },
    { mlvl: 0x3ef8237c, id: 'magmoor-caverns', name: 'Magmoor Caverns', pak: 'Metroid6.pak', rooms: 29 },
    { mlvl: 0xc13b09d1, id: 'impact-crater', name: 'Impact Crater', pak: 'Metroid7.pak', rooms: 12, levels: CRATER_LEVELS },
];

/** The world of that id; undefined for the credits' own (Metroid8.pak) and any other. */
export const findPrimeWorld = (mlvl: number): PrimeWorld | undefined => PRIME_WORLDS.find(w => w.mlvl === mlvl);

/** The one world Samus can't go back to, so its rooms aren't on the list of rooms left. */
const LEFT_BEHIND: PrimeWorldId = 'space-pirate-frigate';
export const LISTED_WORLDS: readonly PrimeWorld[] = PRIME_WORLDS.filter(w => w.id !== LEFT_BEHIND);
export const LISTED_ROOMS = LISTED_WORLDS.reduce((sum, w) => sum + w.rooms, 0);
