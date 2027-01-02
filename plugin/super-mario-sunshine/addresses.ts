/*! Derived from doldecomp/sms (CC0-1.0): the retail US symbols (config/GMSE01/symbols.txt) and the classes' fields (include/System/Application.hpp, MarDirector.hpp, FlagManager.hpp, include/Player/Mario.hpp, WaterGun.hpp, Yoshi.hpp, NozzleBase.hpp) */

/*
 * Where the US version's program keeps what the pack reads. The decompilation builds this disc's own
 * program byte for byte, and every place and field below was found again in the functions of that
 * program which load it: README.md says which. README.md, "Verification", has the runs of the game they were read in.
 */

export { MEM1_END, MEM1_START } from '../gamecube/mem1.js';

export const SUNSHINE_SYMBOLS = {
    /** the application itself, not a pointer */
    application: 0x803e9700,
    /** a pointer to Mario, null until the first stage makes him */
    mario: 0x8040e0e8,
    /** a pointer to the flags, the save's and the stage's */
    flags: 0x8040e160,
    /** a pointer to what runs a stage, null between stages */
    director: 0x8040e178,
    /** a pointer to what keeps the stage's creatures */
    conductor: 0x8040d110,
    /** counts up with every picture shown */
    retraces: 0x8040e8d0,
} as const;

export const SUNSHINE_OFFSETS = {
    /* the application */
    a_state: 0x8,
    a_stage: 0xe,
    a_episode: 0xf,
    /* what runs a stage */
    d_stage: 0x7c,
    d_episode: 0x7d,
    d_ready: 0x260,
    /* the flags */
    f_saved: 0x0,
    /* the save's numbers, one after the other: the lives are among them, and the best results */
    f_numbers: 0x78,
    f_lives: 0x7c,
    f_shines: 0xd0,
    f_blueCoins: 0xd4,
    f_coins: 0xd8,
    f_redCoins: 0xf4,
    f_end: 0xf8,
    /* Mario */
    m_position: 0x10,
    m_facing: 0x96,
    m_state: 0x118,
    m_health: 0x120,
    m_tank: 0x3e4,
    m_yoshi: 0x3f0,
    /* the tank on his back */
    t_nozzles: 0x1c68,
    t_water: 0x1c80,
    t_nozzle: 0x1c84,
    /* the one the X button swaps to */
    t_second: 0x1c85,
    /* Yoshi: the juice a fruit gives, and what is left of it */
    y_juiceMax: 0x8,
    y_juice: 0xc,
    /* a nozzle */
    n_waterMax: 0xcc,
    /* what keeps the creatures: the managers of those to fight, and the creatures that have none */
    k_enemies: 0x20,
    k_alone: 0x30,
    /* a list: a count, then a ring of nodes; a node is next, before, what it holds */
    l_ring: 0x8,
    l_value: 0x8,
    /* a manager */
    g_count: 0x14,
    g_array: 0x18,
    g_settings: 0x38,
    /* its settings: the hit points each starts with */
    s_hits: 0x7c,
    /* a creature */
    c_position: 0x10,
    c_marks: 0xf0,
    c_hits: 0x13c,
    /* what a boss counts of its own */
    b_broken: 0x150,
    b_teeth: 0x16c,
    b_split: 0x18c,
    t_points: 0x70,
    /* Shadow Mario: his own record, a Mario like the player's */
    e_own: 0x150,
    r_doing: 0x4292,
    /* whose looks he has, when not his own */
    r_look: 0x42dc,
    r_settings: 0x430c,
    r_waterMost: 0x40,
} as const;

/** What the application runs. The choice of an episode is what the decompilation calls TITLE; the game's own title is a stage. */
export const APP_STATE = { boot: 2, logo: 3, done: 4, play: 5, movie: 6, quit: 7, episodes: 8, testMenu: 9 } as const;
/** The stage number of the screen where a file is chosen. */
export const FILE_STAGE = 15;
/** The bit of Mario's state that says he has the tank on. */
export const WEARS_TANK = 0x8000;
/** The nozzles by the game's own numbers; the third is never given, and while he rides Yoshi both are Yoshi's. */
export const NOZZLES = { squirt: 0, rocket: 1, underwater: 2, yoshi: 3, hover: 4, turbo: 5 } as const;
export const NOZZLE_COUNT = 6;
/** The life meter's eight parts. */
export const HEALTH_MAX = 8;
/** A creature's marks that say it isn't there to be met: gone, unseen (one that passes for a flower too), taken out of the stage. */
export const UNSEEN = 0x43;
/** What Shadow Mario does while he isn't there: hiding, leaving for good or through a gate, waiting for the next film. */
export const RUNNER = { away: new Set([0x7, 0x9, 0xa, 0x18, 0x1a, 0x1b]) } as const;
