/*
 * The game's worlds by the id its save and its disc give them (an MLVL's), and the archive each is
 * in. Ids are facts, like a memory address (data-licensing.md); the rooms' names are game text, read
 * from the player's disc. A world is Aether's and Dark Aether's rooms together, numbered as one list.
 */
export const PRIME2_WORLD_IDS = ['temple-grounds', 'great-temple', 'agon-wastes', 'torvus-bog', 'sanctuary-fortress'] as const;
export type Prime2WorldId = (typeof PRIME2_WORLD_IDS)[number];

export interface Prime2World {
    readonly mlvl: number;
    readonly id: Prime2WorldId;
    readonly name: string;
    /** Dark Aether's name for it */
    readonly darkName: string;
    readonly pak: string;
    /** how many rooms it has, those of cutscenes included: how many bits of its flag sets are rooms */
    readonly rooms: number;
    /** the rooms with an elevator, and the world each goes to: its own, for the one inside it */
    readonly lifts: Readonly<Record<number, Prime2WorldId>>;
    /** the rooms with a Map Station */
    readonly mapStations: readonly number[];
    /** the rooms only a cutscene is in: the game's map never shows them, and no list counts them */
    readonly scenes: readonly number[];
    /** how many floors each half's map takes, as its rooms lie over each other: a build of any other count fails */
    readonly floors: Readonly<Record<Half, number>>;
}

/** The two sides of a world, each a set of rooms over the same ground. */
export type Half = 'aether' | 'dark';

export const PRIME2_WORLDS: readonly Prime2World[] = [
    {
        mlvl: 0x3bfa3eff,
        id: 'temple-grounds',
        name: 'Temple Grounds',
        darkName: 'Sky Temple Grounds',
        pak: 'Metroid1.pak',
        rooms: 63,
        lifts: { 9: 'great-temple', 24: 'agon-wastes', 30: 'torvus-bog', 32: 'great-temple', 42: 'great-temple', 51: 'sanctuary-fortress', 54: 'great-temple' },
        mapStations: [6, 43], scenes: [41, 47, 50, 53, 56, 58],
        floors: { aether: 2, dark: 1 },
    },
    { mlvl: 0x863fcd72, id: 'great-temple', name: 'Great Temple', darkName: 'Sky Temple', pak: 'Metroid2.pak', rooms: 12, lifts: { 0: 'temple-grounds', 6: 'temple-grounds', 8: 'temple-grounds' }, mapStations: [], scenes: [], floors: { aether: 2, dark: 2 } },
    { mlvl: 0x42b935e4, id: 'agon-wastes', name: 'Agon Wastes', darkName: 'Dark Agon Wastes', pak: 'Metroid3.pak', rooms: 72, lifts: { 0: 'temple-grounds', 19: 'torvus-bog', 45: 'sanctuary-fortress' }, mapStations: [3], scenes: [44], floors: { aether: 2, dark: 2 } },
    { mlvl: 0x3dfd2249, id: 'torvus-bog', name: 'Torvus Bog', darkName: 'Dark Torvus Bog', pak: 'Metroid4.pak', rooms: 70, lifts: { 0: 'temple-grounds', 33: 'agon-wastes', 69: 'sanctuary-fortress' }, mapStations: [18], scenes: [49], floors: { aether: 4, dark: 4 } },
    {
        mlvl: 0x1baa96c2,
        id: 'sanctuary-fortress',
        name: 'Sanctuary Fortress',
        darkName: 'Ing Hive',
        pak: 'Metroid5.pak',
        rooms: 67,
        lifts: { 0: 'temple-grounds', 19: 'agon-wastes', 25: 'torvus-bog', 54: 'sanctuary-fortress', 65: 'sanctuary-fortress' },
        mapStations: [9], scenes: [62],
        floors: { aether: 2, dark: 2 },
    },
];

/** The world of that id; undefined for the title's and the multiplayer arenas'. */
export const findPrime2World = (mlvl: number): Prime2World | undefined => PRIME2_WORLDS.find(w => w.mlvl === mlvl);

/** How many rooms the list of rooms has: all but the cutscenes'. */
export const LISTED_ROOMS = PRIME2_WORLDS.reduce((sum, w) => sum + w.rooms - w.scenes.length, 0);
