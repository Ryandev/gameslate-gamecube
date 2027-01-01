/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the retail US symbols (config/G8ME01/symbols.txt) and the structs' fields (include/mario/mario.h, mario_pouch.h, mariost.h) */

/*
 * Where the US version's program keeps what the pack reads. The decompilation builds this disc's own
 * program byte for byte, and each place was found again in that program: README.md says how, and
 * what the running game has shown of them.
 */

export const TTYD_SYMBOLS = {
    /** what the game is doing: TTYD_SEQUENCE */
    sequence: 0x80415190,
    /** a pointer to the player, null until the game has made it */
    player: 0x8041e900,
    /** a pointer to what Mario carries, null until the game has made it */
    pouch: 0x8041eb00,
    /** a pointer to the save's own block */
    save: 0x80415fd0,
    /** a pointer to the battle's own block, 0 outside one */
    battle: 0x8041eb90,
    /** the room's characters: how many, how many at most, and a pointer to them */
    characters: 0x8041e8b4,
    /** two pointers to those out with him, null for nobody */
    followers: 0x8041ead8,
    /** the table of what a character can be, people and foes */
    characterKinds: 0x803316d0,
} as const;

export const TTYD_OFFSETS = {
    /* the save's block, up to the job's count */
    s_retraces: 0x1c,
    s_map: 0x12c,
    /** a pointer to the fight he ran into */
    s_fight: 0x168,
    s_story: 0x174,
    s_flags: 0x178,
    /** the scripts' own small numbers, a byte each: the job in hand is 1420, its count 1469 */
    s_job: 0xb04,
    s_jobWork: 0xb35,
    s_end: 0xb36,
    /* the player */
    p_position: 0x8c,
    p_direction: 0x1a0,
    /** what he is doing, a number of the game's own (`MarioMotion`) */
    p_motion: 0x2e,
    /** a pointer to that motion's own record; the plane's starts with its flags */
    p_motionWork: 0x294,
    /** which of the two followers is his partner, -1 for none; then, in a follower, who it is */
    p_partner: 0x245,
    f_member: 0x31,
    /* the battle's block, then one of those who fight in it */
    b_units: 0x20,
    u_kind: 0x8,
    u_side: 0xc,
    u_position: 0x3c,
    u_hpMax: 0x108,
    u_hp: 0x10c,
    u_fp: 0x112,
    u_end: 0x114,
    /* what Mario carries */
    c_partners: 0x0,
    c_hp: 0x70,
    c_hpMax: 0x72,
    c_fp: 0x74,
    c_fpMax: 0x76,
    c_coins: 0x78,
    /** Star Power, a hundred to each star */
    c_sp: 0x7a,
    c_spMax: 0x7c,
    c_level: 0x8a,
    c_bp: 0x92,
    c_bpMax: 0x94,
    c_starPoints: 0x96,
    c_starPieces: 0x9a,
    c_shineSprites: 0x9c,
    c_keyItems: 0xa0,
    c_items: 0x192,
    c_badges: 0x1fa,
    c_worn: 0x38a,
    c_end: 0x51a,
} as const;

/** Folded into a plane: his own direction then stays what it was at the panel. */
export const TTYD_PLANE = { motion: 0x18, flagRight: 1 } as const;

/** Those who fight: the places there are, Mario's kind, his partners' (by their own numbers, from 1), and the side of his foes. */
export const TTYD_FIGHTERS = { places: 64, mario: 0xde, partners: [0xe0, 0xe1, 0xe5, 0xe2, 0xe3, 0xe4, 0xe6], foes: 1 } as const;

/** One of a room's characters. */
export const TTYD_CHARACTER = {
    /* the list of them */
    listMax: 0x4,
    listEntries: 0xc,
    listEnd: 0x10,
    /** more than the game ever makes room for */
    places: 64,
    bytes: 0x340,
    /* one of them, which starts with its flags */
    inUse: 0x1,
    enemy: 0x8,
    /** not drawn, or hidden */
    unseen: 0x880,
    name: 0x8,
    nameBytes: 0x20,
    kind: 0x28,
    position: 0x8c,
    /** the script it runs when spoken to */
    talk: 0x128,
    /** the group of foes its fight is with */
    fight: 0x248,
    kindBytes: 84,
    /** in the fight he ran into: whom */
    metAs: 0x8,
} as const;

export const TTYD_SIZES = {
    mapName: 0x10,
    /** a partner's record; the first is nobody's */
    partner: 0xe,
    /** where that record has the full and the present Heart Points, and the rank: 0, then 1 and 2 */
    partnerHpMax: 0x2,
    partnerHp: 0x6,
    partnerRank: 0xc,
    keyItems: 121,
    items: 20,
    badges: 200,
} as const;

export const TTYD_SEQUENCE = { logo: 0, title: 1, play: 2, mapChange: 3, battle: 4, gameOver: 5, load: 6, demo: 7 } as const;
