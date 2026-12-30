/*
 * The rooms of the main story, by the game's own number: the stage (1 the village, 2 the castle, 3
 * the island), then the room. The names are ours, for the game gives its rooms none; each says what
 * the place is, never what happens there, and a room's name waits until it has been entered.
 */

export interface Room {
    readonly no: number;
    readonly name: string;
}

const VILLAGE: ReadonlyArray<readonly [number, string]> = [
    [0x100, 'Forest road'],
    [0x101, 'Village'],
    [0x102, 'Tunnel to the church'],
    [0x103, 'Farm'],
    [0x104, 'Valley'],
    [0x105, "Village chief's house"],
    [0x106, 'Ravine and house'],
    [0x107, 'Path under the house'],
    [0x108, 'Church and graveyard'],
    [0x109, 'Quarry'],
    [0x10a, 'Swamp'],
    [0x10b, 'Lake'],
    [0x10c, 'Waterfall'],
    [0x10d, 'Hut on the water'],
    [0x10e, 'Underground landing'],
    [0x10f, 'Cable cars'],
    [0x111, 'Village, by night'],
    [0x112, 'Tunnel to the church, by night'],
    [0x113, 'Farm, by night'],
    [0x117, 'Inside the church'],
    [0x118, 'Church and graveyard, by night'],
    [0x119, 'Quarry, by night'],
    [0x11a, 'Swamp, by night'],
    [0x11b, 'Lake, by night'],
    [0x11c, 'Cabin and bridge'],
    [0x11d, 'Left-hand path'],
    [0x11e, 'Right-hand path'],
    [0x11f, 'Barn'],
];

const CASTLE: ReadonlyArray<readonly [number, string]> = [
    [0x200, 'Castle gate'],
    [0x201, 'Castle hall'],
    [0x202, 'Ramparts'],
    [0x203, 'Audience hall'],
    [0x204, 'Chandelier hall'],
    [0x205, 'Castle sewer'],
    [0x206, 'Wall hall'],
    [0x207, 'Rampart house'],
    [0x208, 'Hall of water'],
    [0x209, 'Gallery and halls'],
    [0x20a, 'Way to the garden'],
    [0x20b, 'Hedge maze'],
    [0x20c, 'Dining rooms'],
    [0x20d, 'Library'],
    [0x20e, 'Rooms behind the library'],
    [0x20f, 'Red halls'],
];

const CASTLE_BELOW: ReadonlyArray<readonly [number, string]> = [
    [0x210, 'Castle railway, first platform'],
    [0x211, 'Hall of two statues'],
    [0x212, 'Room of four switches'],
    [0x213, 'Drawbridge hall'],
    [0x214, 'Clock tower approach'],
    [0x215, 'Throne room'],
    [0x216, 'Knights’ hall'],
    [0x217, 'Clock tower'],
    [0x218, 'Tower corridor'],
    [0x219, 'Castle railway, second platform'],
    [0x21a, 'Underground ruins'],
    [0x21b, 'Mine railway'],
    [0x21d, 'Caves of the seals'],
    [0x220, 'Mine lift'],
    [0x221, 'Drains'],
    [0x222, 'Dragon hall'],
    [0x223, 'Mine'],
    [0x224, 'Furnace'],
    [0x225, 'Way out of the mine'],
    [0x226, 'Statue bridge'],
    [0x227, 'Tower lift'],
    [0x228, 'Top of the tower'],
    [0x229, 'Lower drains'],
    [0x22a, 'Castle harbour'],
    [0x22c, 'Shooting range'],
];

const ISLAND: ReadonlyArray<readonly [number, string]> = [
    [0x300, 'Island landing'],
    [0x301, 'Island cliffs'],
    [0x303, 'Kitchen'],
    [0x304, 'Monitor room'],
    [0x305, 'Shutter hall'],
    [0x306, 'Laboratory corridors'],
    [0x307, 'Operating room'],
    [0x308, 'Freezer'],
    [0x309, 'Research room'],
    [0x30a, 'Communications tower'],
    [0x30b, 'Waste disposal'],
    [0x30c, 'Cells'],
    [0x30d, 'Island tunnels'],
    [0x30e, 'Storage corridors'],
    [0x30f, 'Lorry tunnel'],
    [0x310, 'Crate halls'],
    [0x311, 'Wrecking hall'],
    [0x312, 'Island store room'],
    [0x315, 'House in the tunnel'],
    [0x316, 'Furnace rooms'],
    [0x317, 'Lift shaft'],
    [0x318, 'Laser corridor'],
    [0x31a, 'Lift, upper floor'],
    [0x31b, 'Hanging cages'],
    [0x31c, 'Ruins'],
    [0x31d, 'Way to the ruins'],
    [0x320, 'Island camp'],
    [0x321, 'Camp, inner yard'],
    [0x325, 'Island chapel'],
    [0x326, 'Prison'],
    [0x327, 'Prison yard'],
    [0x329, 'Laboratory'],
    [0x330, 'Laboratory tunnels'],
    [0x331, 'Shore under the tower'],
    [0x332, 'Building site'],
    [0x333, 'Sea cave'],
];

export const ROOMS: readonly Room[] = [...VILLAGE, ...CASTLE, ...CASTLE_BELOW, ...ISLAND].map(([no, name]) => ({ no, name }));

/** Rooms with no ground of their own to draw: this one is seen from a lorry on the move. */
export const WITHOUT_MAP: ReadonlySet<number> = new Set([0x30f]);

/** Rooms that take more than one map (tools/layers.ts): in these the reader says which few metres
 * the player is in, in place of the room's number. The discs' test holds the list to the discs. */
export const SEVERAL_MAPS: ReadonlySet<number> = new Set([
    0x100, 0x101, 0x104, 0x105, 0x107, 0x108, 0x10a, 0x10c, 0x10d, 0x10e, 0x10f, 0x118, 0x11a, 0x11b, 0x11c, 0x11f,
    0x201, 0x202, 0x204, 0x207, 0x208, 0x209, 0x20b, 0x20d, 0x210, 0x213, 0x214, 0x217, 0x219, 0x21a, 0x21b, 0x222, 0x227, 0x228,
    0x300, 0x301, 0x304, 0x30a, 0x316, 0x317, 0x31b, 0x31c, 0x31d, 0x320, 0x327, 0x329,
]);

/** The game's number for a room as its files write it: `r10a`. */
export const roomId = (no: number): string => `r${no.toString(16).padStart(3, '0')}`;

export const findRoom = (no: number): Room | undefined => ROOMS.find(r => r.no === no);

/** The flag that a room has been entered, as the game's own save has it. */
export const enteredFlag = (no: number): string => `entered.${roomId(no)}`;

/** The set of the game's taken items, and a room's own, both in the game's bit order. */
export const TAKEN_SET = 'items.taken';
export const roomTakenSet = (no: number): string => `items.${roomId(no)}`;

/** What a room's own script has marked: each room numbers its own. */
export const roomFlagsSet = (no: number): string => `marks.${roomId(no)}`;

/** What was done to a room's furniture: two bytes for each piece, by its number. */
export const furnitureSet = (no: number): string => `furniture.${roomId(no)}`;

/** That a medallion was shot: the lowest bit of its piece's two bytes. */
export const shotBit = (piece: number): { index: number; mask: number } => ({ index: piece * 2 + 1, mask: 1 });

/** Where a flag's bit is in its set: the game counts from the top bit of the first byte. */
export const flagBit = (flag: number): { index: number; mask: number } => ({ index: flag >> 3, mask: 0x80 >> (flag & 7) });

/** The stage a room is in; the fifth (4) is the side games'. */
export const stageOf = (no: number): number => no >> 8;

/** The US version's build, which both of its discs carry. */
export const RE4_US_BUILD = 'G4BE08.00';
/** The second disc carries the same program, and Mabel names a disc after the first apart. */
export const RE4_US_DISC_2 = `${RE4_US_BUILD}.d2`;

/** The rooms that lead into a room with no way back to them, which its own doors don't tell. */
export const WAYS_IN: ReadonlyMap<number, readonly number[]> = new Map([
    [0x104, [0x106]],
    [0x117, [0x108]],
    [0x11b, [0x10b]],
    [0x220, [0x22b]],
    [0x226, [0x225]],
    [0x227, [0x226]],
    [0x229, [0x215]],
    [0x300, [0x22a]],
    [0x30f, [0x312]],
    [0x311, [0x312]],
    [0x315, [0x30f]],
    [0x333, [0x331]],
]);
