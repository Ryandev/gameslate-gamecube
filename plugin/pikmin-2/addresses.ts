/*! Derived from projectPiki/pikmin2 (CC0-1.0): the addresses of config/GPVE01/symbols.txt and the fields its headers name */

/** Where the game keeps each of these: every one is a pointer but the counts. */
export const PIKMIN2_SYMBOLS = {
    /** Game::gameSystem */
    system: 0x80515a68,
    /** Game::playData, what the save holds */
    play: 0x80515b10,
    /** Game::naviMgr, the two captains */
    captains: 0x80515960,
    /** Game::mapMgr */
    map: 0x80515988,
    /** Game::moviePlayer */
    movies: 0x805161d4,
    /** Game::PelletOtakara::mgr: there from the choice of files on, and gone at the titles */
    treasures: 0x80515ba0,
    /** Game::generatorCache, what is kept of the areas he has left, and what places the things of the one he is in */
    kept: 0x80515b40,
    /** Game::generalEnemyMgr, which has a manager for each kind of creature about, and lifeGaugeMgr, which has each creature's gauge */
    foes: 0x80515860,
    gauges: 0x80515888,
    /** Game::GameStat's alivePikis and mePikis: a pointer, then a count for each of seven colours */
    alive: 0x805125ec,
    seeds: 0x8051260c,
    /** sys, which has what a memory card keeps beside its three saves */
    card: 0x8051616c,
} as const;

/** The functions every SingleGameSection points at first: the story, and not the battle or the challenge. */
export const STORY_FUNCTIONS = 0x804b1350;

export const PIKMIN2_OFFSETS = {
    /* GameSystem */
    s_time: 0x40,
    s_mode: 0x44,
    s_cave: 0x48,
    s_ticks: 0x50,
    s_section: 0x58,
    /* TimeMgr: a setting's value is 0x18 into it */
    t_endHour: 0x18 + 0x34 + 0x18,
    t_daySeconds: 0x18 + 0x5c + 0x18,
    t_hour: 0x20c,
    t_day: 0x218,
    /* SingleGameSection */
    g_course: 0x22c,
    g_caveId: 0x230,
    g_level: 0x248,
    g_state: 0x250,
    /* FSMState, CourseInfo, MoviePlayer */
    m_state: 0x04,
    c_index: 0x48,
    v_state: 0x18,
    /* PlayData */
    p_onions: 0x2c,
    p_met: 0x2e,
    p_story: 0x2f,
    p_told: 0x30,
    /* TekiStat::Mgr: where it keeps an Info for each kind of creature, and for how many */
    p_foes: 0x40,
    p_foeCount: 0x44,
    p_inside: 0xa8 + 0x04,
    p_found: 0xb0,
    p_pod: 0xb8,
    p_sprays: 0xc0,
    p_berries: 0xc8,
    p_courses: 0xd8,
    p_ground: 0xdc,
    p_caves: 0xe0,
    p_pokos: 0xe8,
    /* TekiStat::Info: how many of its kind he has beaten, and how many Pikmin it has cost him */
    y_beaten: 0x00,
    y_cost: 0x04,
    y_bytes: 0x0c,
    /* PelletCropMemory: a count, then where a byte for each thing is */
    k_treasure: 0x04,
    k_kit: 0x0c,
    k_bytes: 0x04,
    /* CaveOtakara */
    o_bytes: 0x0c,
    o_count: 0x00,
    o_found: 0x04,
    o_visits: 0x08,
    /* NaviMgr, a MonoObjectMgr */
    n_most: 0x24,
    n_list: 0x28,
    n_free: 0x2c,
    n_settings: 0xc8,
    n_full: 0x9b8 + 0x18,
    /* Navi */
    a_bytes: 0x320,
    a_facing: 0x1fc,
    a_position: 0x20c,
    a_pad: 0x278,
    a_health: 0x2a0,
    /* CNode, a link in a chain */
    l_next: 0x04,
    l_first: 0x10,
    /* GeneralEnemyMgr: its chain of managers, each a link with its kind and where the manager is */
    q_first: 0x20 + 0x10,
    q_kind: 0x1c,
    /* LifeGaugeMgr: two chains, of gauges that show and gauges that don't, and in each gauge whose it is */
    j_hidden: 0x48,
    j_next: 0x1c,
    j_whose: 0x20,
    /* EnemyBase */
    b_manager: 0x180,
    b_position: 0x18c,
    b_marks: 0x1e0,
    b_left: 0x200,
    b_full: 0x204,
    /* UmiMushi::Obj: which of the two bloysters it is */
    b_bloyster: 0x39c,
    /* GeneratorCache: the areas he has left hang on it, and the placers of the one he is in on its own Generator */
    h_bytes: 0x7c,
    h_placers: 0x8c + 0x10,
    /* CourseCache, an area he has left */
    h_course: 0x18,
    h_at: 0x1c,
    h_total: 0x20,
    h_placerCount: 0x24,
    h_placerBytes: 0x28,
    h_thingCount: 0x2c,
    h_thingBytes: 0x30,
    /* Generator, which places one thing */
    e_object: 0x18,
    e_id: 0x1c,
    e_keeps: 0x5c,
    e_thing: 0x6c,
    e_deaths: 0x74,
    e_position: 0x94,
    e_offset: 0xa0,
    e_bytes: 0xb4,
    /* GenItem, then ItemGate, ItemBridge, ItemDownFloor and Creature */
    i_kind: 0x34,
    w_gateDown: 0x20c,
    w_gateParts: 0x210,
    w_bridgeBuilt: 0x218,
    w_bridgeParts: 0x21c,
    w_bagPressed: 0x1fc,
    w_bagType: 0x228,
    /* System, PlayCommonData and Highscore */
    r_common: 0x60,
    r_marks: 0x00,
    r_paid: 0x04,
    r_all: 0x08,
    r_challenge: 0x0c,
    r_ranks: 0x04,
    r_count: 0x08,
    r_bytes: 0x0c,
    /* PlayChallengeGameData: for how many levels, a CourseState for each, which starts with its marks, and its own marks */
    c_count: 0x00,
    c_levels: 0x04,
    c_marks: 0x08,
    c_bytes: 0x1c,
} as const;

/** GameSystemMode */
export const STORY_MODE = 0;
/** SingleGame::StateID */
export const STATE = { file: 0, select: 1, load: 2, area: 3, cave: 4, dayEnd: 5, caveDayEnd: 6, areaResult: 7, caveResult: 8, film: 9, log: 10, ending: 11 } as const;
/** PlayData's story mark: the debt is paid (STORY_DebtPaid) */
export const DEBT_PAID = 1;
/** PlayCommonData's mark: the debt was paid in one of the card's saves (CommonData_DebtRepayed). The High Scores screen is empty before. */
export const CARD_DEBT_PAID = 1;
/** Challenge Mode's own mark, that it can be played, then a level's: open, cleared, and cleared without losing a Pikmin (CSF_IsKunsho) */
export const LEVEL = { playable: 1, open: 1, cleared: 2, pink: 4 } as const;
/** GAME_HIGHSCORE_COUNT, and how many ranks each has */
export const BEST = { kinds: 16, ranks: 3 } as const;
/** PlayData's bits for an area */
export const COURSE = { open: 1, visited: 4 } as const;
/** KindCounter: the ship has it */
export const EARNED = 2;
/** The first of the two marks that say the ship makes a spray (DEMO_SPICY_ENABLED) */
export const FIRST_SPRAY_TOLD = 55;
/** A Generator's own kind of thing: an item of the area, and not a creature or a treasure */
export const PLACES_ITEM = 0x6974656d;
/** The functions each kind of item's manager points at first */
export const WORK_KINDS = { gate: 0x804b6784, electricGate: 0x804b6564, bridge: 0x804bb39c, bag: 0x804bc578, clog: 0x804bccb4 } as const;
/** GENERATOR_CACHE_HEAP_SIZE */
export const KEPT_BYTES = 0xa000;
/** EnemyBase's marks: it lives, its gauge shows, it is not to be seen, and no spray can touch it (EB_Alive, EB_LifegaugeVisible, EB_ModelHidden, EB_BitterImmune) */
export const MARK = { alive: 0x10000000, gauge: 0x800, unseen: 0x40000000, untouched: 0x400000 } as const;
/** The kind both bloysters' manager goes by (EnemyID_UmiMushiBase) */
export const BLOYSTERS = 100;
/** EnemyID_COUNT */
export const FOE_KINDS = 102;
