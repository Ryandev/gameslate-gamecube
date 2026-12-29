/*! Derived from PrimeDecomp/prime (CC0-1.0): the globals from config/GM8E01_00/symbols.txt, the offsets as tools/probes/prime-probe.mjs printed them */

/*
 * Where the US disc's first revision (GM8E01, rev 0) keeps what the pack reads. The decomp's target
 * main.dol for GM8E01_00 is byte for byte this disc's, and addresses.test.ts compares every number
 * here with the probe. Two fixed addresses lead to all of it: the pointer to CGameState (the save:
 * items, energy, each world's relays and explored rooms) and CStateManager itself (the world being
 * played), which is static.
 */

/** GameCube MEM1, as the guest addresses it. */
export const MEM1_START = 0x80000000;
export const MEM1_END = 0x81800000;

export const PRIME_SYMBOLS = {
    /** a CGameState*, null until the game has made one */
    gpGameState: 0x805a8c40,
    /** CStateManager's own storage (a TOneStatic); all zero, or left over, outside play */
    stateManager: 0x8045a1a8,
} as const;

export const PRIME_SIZES = {
    CGameState: 0x230,
    CPlayerState: 0x198,
    CPowerUp: 0x8,
    SHintState: 0xc,
    CWorldState: 0x18,
    CMapWorldInfo: 0x3c,
    CStateManager: 0xf98,
    vector: 0x10,
    bitVector: 0x14,
} as const;

export const PRIME_OFFSETS = {
    /* rstl::vector and rstl::bit_vector */
    vec_count: 0x4,
    vec_items: 0xc,
    bits_count: 0x0,
    bits_words: 0x4,
    /* CGameState */
    gs_world: 0x84,
    gs_worldStates: 0x88,
    gs_playerState: 0x98,
    gs_playTime: 0xa0,
    /* CHintOptions: how far the game's own hints have got, a vector of SHintState */
    gs_hints: 0x1f8,
    /* CPlayerState */
    ps_beam: 0x8,
    ps_health: 0xc,
    ps_visor: 0x14,
    ps_suit: 0x20,
    ps_powerups: 0x24,
    /* CWorldState */
    ws_world: 0x0,
    ws_area: 0x4,
    ws_mailbox: 0x8,
    ws_mapInfo: 0xc,
    /* CMapWorldInfo */
    mi_visited: 0x0,
    mi_mapped: 0x14,
    mi_station: 0x38,
    /* CStateManager */
    sm_player: 0x84c,
    sm_world: 0x850,
    sm_playerState: 0x8b8,
    sm_nextArea: 0x8cc,
    sm_updateFrame: 0x8d8,
    sm_initPhase: 0xb3c,
    /* CWorld */
    w_phase: 0x4,
    w_id: 0x8,
    w_curArea: 0x68,
    /* CActor's transform: 3 × 4 floats, row by row */
    p_transform: 0x34,
} as const;

export const PRIME_CONSTANTS = {
    /** kPW: the power-ups CPlayerState keeps, each {amount, capacity} */
    itemCount: 41,
    /** CWorld's phase once its first area is in */
    worldDone: 5,
    /** CStateManager's init phase once play runs */
    initDone: 2,
} as const;
