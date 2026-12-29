/*
 * The game's worlds by the id its save and its disc give them (an MLVL's), and the archive each is
 * in. Ids are facts, like a memory address (data-licensing.md); the rooms' names are game text, read
 * from the player's disc.
 */
export interface PrimeWorld {
    readonly mlvl: number;
    readonly id: string;
    readonly name: string;
    readonly pak: string;
}

export const PRIME_WORLDS: readonly PrimeWorld[] = [
    { mlvl: 0x158efe17, id: 'space-pirate-frigate', name: 'Space Pirate Frigate', pak: 'Metroid1.pak' },
    { mlvl: 0x83f6ff6f, id: 'chozo-ruins', name: 'Chozo Ruins', pak: 'Metroid2.pak' },
    { mlvl: 0xa8be6291, id: 'phendrana-drifts', name: 'Phendrana Drifts', pak: 'Metroid3.pak' },
    { mlvl: 0x39f2de28, id: 'tallon-overworld', name: 'Tallon Overworld', pak: 'Metroid4.pak' },
    { mlvl: 0xb1ac4d65, id: 'phazon-mines', name: 'Phazon Mines', pak: 'metroid5.pak' },
    { mlvl: 0x3ef8237c, id: 'magmoor-caverns', name: 'Magmoor Caverns', pak: 'Metroid6.pak' },
    { mlvl: 0xc13b09d1, id: 'impact-crater', name: 'Impact Crater', pak: 'Metroid7.pak' },
];

/** The world of that id; undefined for the credits' own (Metroid8.pak) and any other. */
export const findPrimeWorld = (mlvl: number): PrimeWorld | undefined => PRIME_WORLDS.find(w => w.mlvl === mlvl);
