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
    /** Game::GameStat's alivePikis and mePikis: a pointer, then a count for each of seven colours */
    alive: 0x805125ec,
    seeds: 0x8051260c,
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
    p_inside: 0xa8 + 0x04,
    p_found: 0xb0,
    p_pod: 0xb8,
    p_sprays: 0xc0,
    p_berries: 0xc8,
    p_courses: 0xd8,
    p_ground: 0xdc,
    p_caves: 0xe0,
    p_pokos: 0xe8,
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
    n_full: 0x27c + 0x9b8 + 0x18,
    /* Navi */
    a_bytes: 0x320,
    a_facing: 0x1fc,
    a_position: 0x20c,
    a_pad: 0x278,
    a_health: 0x2a0,
} as const;

/** GameSystemMode */
export const STORY_MODE = 0;
/** SingleGame::StateID */
export const STATE = { file: 0, select: 1, load: 2, area: 3, cave: 4, dayEnd: 5, caveDayEnd: 6, areaResult: 7, caveResult: 8, film: 9, log: 10, ending: 11 } as const;
/** PlayData's story mark: the debt is paid (STORY_DebtPaid) */
export const DEBT_PAID = 1;
/** PlayData's bits for an area */
export const COURSE = { open: 1, visited: 4 } as const;
/** KindCounter: the ship has it */
export const EARNED = 2;
/** The first of the two marks that say the ship makes a spray (DEMO_SPICY_ENABLED) */
export const FIRST_SPRAY_TOLD = 55;
