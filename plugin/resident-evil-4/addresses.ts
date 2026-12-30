/*! Derived from st4rwhx/Resident-Evil-4-Native-Port (CC0-1.0): the retail addresses in game_addr_table.inc */

/*
 * Where the US version's program (both discs carry the same main.dol) keeps what the pack reads.
 *
 * The addresses are the table's for a main.dol with this disc's own sha1. The decompilation is of
 * an earlier debug build, so each field was found again in the retail program: every load and store
 * made through these addresses was listed, and the save block's fields lie 0xC further on than the
 * debug build's, one for one, with the same widths. README.md says how each was checked, and what a
 * running game has shown of them.
 */

/** GameCube MEM1, as the guest addresses it. */
export const MEM1_START = 0x80000000;
export const MEM1_END = 0x81800000;

export const RE4_SYMBOLS = {
    /** a pointer to the game's one block of globals, null until it is made */
    global: 0x802b2280,
    /** a pointer to the player's object, null while there is none */
    player: 0x802b3044,
    /** the item manager's own storage */
    items: 0x802138e0,
    /** the room manager's own storage */
    rooms: 0x80289b00,
} as const;

export const RE4_SIZES = {
    /** an item in the case */
    item: 0xe,
    /** a room's record in the save */
    roomRecord: 0xd8,
    takenFlags: 0x20,
    storyFlags: 0x20,
    doorFlags: 0x8,
    roomFlags: 0x4,
    roomTakenFlags: 0x10,
    furnitureFlags: 0x80,
} as const;

export const RE4_OFFSETS = {
    /* the globals */
    g_step: 0x20,
    g_save: 0x4f94,
    g_chapter: 0x4f96,
    g_playTime: 0x4fa0,
    g_pesetas: 0x4fa4,
    g_room: 0x4fa8,
    g_health: 0x4fb0,
    g_healthMax: 0x4fb2,
    g_partnerHealth: 0x4fb4,
    g_partnerHealthMax: 0x4fb6,
    g_character: 0x4fc4,
    g_taken: 0x51a8,
    g_story: 0x51c8,
    g_doors: 0x51e8,
    g_frame: 0x51f0,
    g_saveEnd: 0x51f4,
    /* the player's object */
    p_position: 0x94,
    p_turnY: 0xa4,
    /* the item manager */
    im_list: 0x14,
    im_count: 0x1c,
    /* an item */
    i_id: 0x0,
    i_count: 0x2,
    i_flags: 0x4,
    i_owner: 0x5,
    /** the rounds in a gun, in the low 13 bits */
    i_loaded: 0x8,
    /* the room manager */
    rm_count: 0x2,
    rm_records: 0x18,
    /* a room's record */
    r_room: 0x0,
    r_entered: 0x2,
    r_flags: 0x4,
    r_taken: 0x8,
    r_furniture: 0x28,
} as const;

/** The step the game's own task is at (`g_step`). */
export const RE4_STEP = { start: 0, enter: 1, prepare: 2, play: 3, leave: 4, ending: 5, options: 6 } as const;
