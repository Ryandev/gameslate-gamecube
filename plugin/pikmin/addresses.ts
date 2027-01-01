/*! Derived from projectPiki/pikmin (CC0-1.0): the US second print's symbols (config/GPIE01_01/symbols.txt) and the classes' fields (include/gameflow.h, FlowController.h, PlayerState.h, ResultFlags.h, GameStat.h, Creature.h, Navi.h, Generator.h, RadarInfo.h, Pellet.h, Boss.h, teki.h, ObjectMgr.h, BuildingItem.h, WorkObject.h, system.h) */

/*
 * Where the game keeps what the pack reads. The decompilation builds this disc's own program byte
 * for byte, and every field was found again in the functions of that program which load it:
 * README.md, "Verification", says which.
 */

export const PIKMIN_SYMBOLS = {
    /** the game's flow itself, not a pointer */
    gameflow: 0x8039d7b8,
    /** the flow between areas itself */
    flowCont: 0x8039db20,
    /** the Pikmin in the onions: for each colour its leaves, buds and flowers */
    onions: 0x803d1df0,
    /** the Pikmin outside today: a count for each colour, list after list */
    stats: 0x803d1e58,
    system: 0x803e7b0c,
    map: 0x803e7c20,
    /** where the ship's parts are that still lie in the area, as its radar shows them */
    radar: 0x803e7c48,
    player: 0x803e7c8c,
    works: 0x803e7d40,
    /** what is kept of the areas he has left */
    kept: 0x803e7db8,
    items: 0x803e7dcc,
    captains: 0x803e7e40,
    /** the creatures of the area */
    creatures: 0x803e7e80,
    /** those the game runs as bosses, a list for each */
    bigOnes: 0x803e7e88,
} as const;

export const PIKMIN_OFFSETS = {
    /* the game's flow */
    f_settings: 0x20,
    /* the results of the card's best games: five of the parts and days, then five of the Pikmin alive at the end, then five of those lost */
    f_best: 0xbc,
    /* a bit for each area that is open to him */
    f_open: 0x1c8,
    f_movies: 0x1dc,
    f_dayEnd: 0x1e4,
    f_section: 0x1ec,
    f_screen: 0x1f4,
    f_challenge: 0x2b4,
    f_ticks: 0x2bc,
    f_hourSeconds: 0x2d8,
    f_hour: 0x2f0,
    f_day: 0x2fc,
    /* its settings: the hours a day starts and ends */
    s_startHour: 0x10,
    s_endHour: 0x20,
    /* the film player */
    m_active: 0x124,
    /* the flow between areas */
    c_area: 0xa8,
    /* an area */
    a_stage: 0x26,
    /* the counts of the day, from the first */
    n_formation: 0x18,
    n_free: 0x24,
    n_work: 0x30,
    n_me: 0x3c,
    /* the system */
    y_loading: 0x260,
    /* the player's progress */
    /* a bit for each thing he has been told: the parts he has come near from 32 on */
    p_told: 0x5c,
    /* two bits for each page his log may get: 1 is met that day, 2 told of in the log or, for a few kinds, beaten */
    p_pages: 0x78,
    p_count: 0x174,
    p_parts: 0x178,
    p_onions: 0x184,
    p_firstDay: 0x185,
    /* a ship part */
    u_id: 0x8,
    u_got: 0xdc,
    /* the walls, onions and the ship, in a list of their own under the items */
    i_fixed: 0x68,
    /* the captains */
    v_list: 0x28,
    v_count: 0x30,
    /* anything that stands in an area */
    t_health: 0x58,
    t_position: 0x94,
    t_facing: 0xa0,
    /** its size: 0 while it isn't out */
    t_size: 0x7c,
    t_kind: 0x6c,
    t_settings: 0x224,
    /* the captain's settings: his health when well */
    h_full: 0x3c8,
    /* a creature: who it is, and in that the part it holds */
    e_who: 0x2c8,
    e_holds: 0x28,
    /* which kind it is, and what is so of it now */
    e_kind: 0x320,
    e_marks: 0x410,
    MARK_SHADOW: 0x2,
    MARK_GAUGE: 0x4,
    MARK_ALIVE: 0x10,
    /* the list of creatures: the things, how many there is room for, a state for each; the settings of each kind, and in them its numbers, the first of which is its full health */
    q_things: 0x28,
    q_most: 0x2c,
    q_states: 0x34,
    q_settings: 0x4c,
    q_numbers: 0x84,
    q_floats: 0x4,
    /* the lists of the big ones: how long one is, and its first link */
    q_big: 0x38,
    q_bigBytes: 0x18,
    q_bigFirst: 0x10,
    /* a big one: the part it holds */
    g_holds: 0x31c,
    g_alive: 0x2b8,
    g_visible: 0x2ba,
    /* it casts a shadow */
    g_shadow: 0x2be,
    g_left: 0x2c4,
    g_full: 0x2c8,
    /* a thing to carry: where it lay at first, and what it is */
    l_from: 0x444,
    l_what: 0x55c,
    l_id: 0x2c,
    /* a wall */
    w_stages: 0x440,
    w_stage: 0x444,
    /* a list the game keeps as a chain of links: the first link, and in each the next and its thing */
    o_first: 0x38,
    o_next: 0xc,
    o_thing: 0x14,
    /* the parts still lying about: the first link, and in each the next and its thing */
    r_first: 0x10,
    r_next: 0xc,
    r_thing: 0x14,
    /* the areas he has left: the first, where their bytes are, and in each the next, which area, where in the bytes it begins and how long each part of it is */
    k_first: 0x10,
    k_bytes: 0x70,
    k_next: 0xc,
    k_stage: 0x14,
    k_at: 0x18,
    k_total: 0x1c,
    k_sizes: 0x20,
    k_counts: 0x2c,
    /* a bridge: two joints a stretch, and the shape that shows a joint once its stretch is built */
    b_joints: 0x3d4,
    b_count: 0x404,
    b_shape: 0x408,
    j_index: 0x14,
    d_shown: 0x38,
    /* a box */
    x_to: 0x40c,
    x_state: 0x43c,
} as const;

/** What tells a box from a bridge: the address of the functions each answers with. */
export const BOX_FUNCTIONS = 0x802b1438;
export const BRIDGE_FUNCTIONS = 0x802b123c;

/** The numbers the game gives what it runs (gameflow's section) and the screen of a story (its one-player section). */
export const SECTION = { titles: 1, story: 4 } as const;
export const SCREEN = { files: 1, opening: 5, areas: 6, area: 7 } as const;
/** What a thing is (EObjType). */
export const KIND = { firstWall: 22, lastWall: 25, ship: 30, firstBig: 39, lastBig: 50, thing: 52, captain: 54, creature: 55 } as const;
/** A box's state once it is where it is pushed to. */
export const BOX_IN_PLACE = 2;
/** How many bytes the game has for all the areas he has left. */
export const KEPT_BYTES = 0x6c00;
export const PART_COUNT = 30;
/** Which page of his log a creature has, by its place in the game's list of pages (ResultFlags::flagTable), as this disc's own program has it. */
export const PAGE = { progg: 30, puffstool: 32, longLegs: 36, snagret: 38, emperor: 39, goolix: 40, mamuta: 41, breadbug: 45 } as const;
export const PAGE_BYTES = 38;
