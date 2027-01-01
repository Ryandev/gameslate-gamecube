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
     * The map's level of each room, from the top; or how many floors its rooms make, for one that
     * lies under another is on the next down (stacks.ts, which the disc's tests hold this against).
     */
    readonly levels: readonly number[] | number;
    /** the rooms with an elevator, and the world each goes to */
    readonly lifts: Readonly<Record<number, PrimeWorldId>>;
    /** the rooms with a Map Station */
    readonly mapStations: readonly number[];
}

/** The game's own: its map screen lifts and drops the Mines' rooms by these three groups. */
const MINES_LEVELS = [...'000000000000000111121221122121121221212222'].map(Number);
/** Ours: the Crater is one shaft, whose turns lie over each other. */
const CRATER_LEVELS = [...'000000011112'].map(Number);

export const PRIME_WORLDS: readonly PrimeWorld[] = [
    { mlvl: 0x158efe17, id: 'space-pirate-frigate', name: 'Space Pirate Frigate', pak: 'Metroid1.pak', rooms: 28, levels: 2, lifts: {}, mapStations: [8] },
    { mlvl: 0x83f6ff6f, id: 'chozo-ruins', name: 'Chozo Ruins', pak: 'Metroid2.pak', rooms: 64, levels: 2, lifts: { 0: 'tallon-overworld', 24: 'magmoor-caverns', 62: 'tallon-overworld', 63: 'tallon-overworld' }, mapStations: [34] },
    { mlvl: 0xa8be6291, id: 'phendrana-drifts', name: 'Phendrana Drifts', pak: 'Metroid3.pak', rooms: 56, levels: 4, lifts: { 0: 'magmoor-caverns', 29: 'magmoor-caverns' }, mapStations: [22] },
    { mlvl: 0x39f2de28, id: 'tallon-overworld', name: 'Tallon Overworld', pak: 'Metroid4.pak', rooms: 44, levels: 3, lifts: { 14: 'chozo-ruins', 22: 'chozo-ruins', 23: 'magmoor-caverns', 41: 'chozo-ruins', 43: 'phazon-mines' }, mapStations: [] },
    { mlvl: 0xb1ac4d65, id: 'phazon-mines', name: 'Phazon Mines', pak: 'metroid5.pak', rooms: 42, levels: MINES_LEVELS, lifts: { 0: 'tallon-overworld', 25: 'magmoor-caverns' }, mapStations: [23] },
    { mlvl: 0x3ef8237c, id: 'magmoor-caverns', name: 'Magmoor Caverns', pak: 'Metroid6.pak', rooms: 29, levels: 2, lifts: { 0: 'chozo-ruins', 13: 'phendrana-drifts', 16: 'tallon-overworld', 26: 'phazon-mines', 27: 'phendrana-drifts' }, mapStations: [] },
    { mlvl: 0xc13b09d1, id: 'impact-crater', name: 'Impact Crater', pak: 'Metroid7.pak', rooms: 12, levels: CRATER_LEVELS, lifts: {}, mapStations: [] },
];

/** The world of that id; undefined for the credits' own (Metroid8.pak) and any other. */
export const findPrimeWorld = (mlvl: number): PrimeWorld | undefined => PRIME_WORLDS.find(w => w.mlvl === mlvl);

/** The one world Samus can't go back to, so its rooms aren't on the list of rooms left. */
const LEFT_BEHIND: PrimeWorldId = 'space-pirate-frigate';
export const LISTED_WORLDS: readonly PrimeWorld[] = PRIME_WORLDS.filter(w => w.id !== LEFT_BEHIND);
export const LISTED_ROOMS = LISTED_WORLDS.reduce((sum, w) => sum + w.rooms, 0);
