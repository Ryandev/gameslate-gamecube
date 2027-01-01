/*! Derived from PrimeDecomp/echoes (CC0-1.0): the globals from config/G2ME01/symbols.txt, the offsets as tools/probes/prime2-probe.mjs printed them */

/*
 * Where the US disc's first revision (G2ME01, rev 0) keeps what the pack reads. The decomp's target
 * main.dol for G2ME01 is byte for byte this disc's, and addresses.test.ts compares every number here
 * with the probe. As in the first game, two fixed addresses lead to all of it: the pointer to
 * CGameState (the save) and CStateManager itself (the world being played), which is static.
 */
export const PRIME2_SYMBOLS = {
    /** a CGameState*, null until the game has made one */
    gpGameState: 0x80418eb8,
    /** CStateManager's own storage; all zero, or left over, outside play */
    stateManager: 0x803db6e0,
} as const;

export const PRIME2_SIZES = {
    CGameState: 0x2f0,
    CPlayerState: 0x634,
    CPowerUp: 0xc,
    CWorldState: 0x24,
    SHintState: 0xc,
    CMapWorldInfo: 0x4c,
    CScriptMailbox: 0x804,
    CStateManager: 0x2950,
    /** a counted pointer is {object, count}: its first word is the object's address */
    sharedPtr: 0x8,
} as const;

export const PRIME2_OFFSETS = {
    /* CGameState; its players' states are a list of up to four counted pointers, the count first */
    gs_world: 0x0,
    gs_worldStates: 0x8,
    gs_playerStates: 0x18,
    gs_hints: 0xc4,
    /* CPlayerState; its power-ups are a list too, the count first */
    ps_health: 0x14,
    ps_powerups: 0x58,
    pu_amount: 0x0,
    pu_capacity: 0x4,
    /* how many of the log book's scans are complete; every scan of the disc and how far it has got, a byte */
    ps_logDone: 0x578,
    ps_scans: 0x59c,
    /* CWorldState */
    ws_world: 0x0,
    ws_area: 0x4,
    ws_mailbox: 0x8,
    ws_mapInfo: 0x10,
    /* CMapWorldInfo */
    mi_visited: 0x0,
    mi_mapped: 0x14,
    mi_station: 0x48,
    /* CStateManager; both lists are of four plain pointers, the first the one-player game's */
    sm_players: 0x14fc,
    sm_playerStates: 0x150c,
    sm_world: 0x1604,
    sm_nextArea: 0x16a0,
    sm_updateFrame: 0x16ac,
    sm_initPhase: 0x16f0,
    /* CWorld */
    w_phase: 0x4,
    w_id: 0x8,
    /* CActor's transform: 3 × 4 floats, row by row */
    p_transform: 0x24,
} as const;

export const PRIME2_CONSTANTS = {
    /** the power-ups CPlayerState keeps, each {amount, capacity, time left} */
    itemCount: 109,
    /** CWorld's phase once its first area is in */
    worldDone: 4,
    /** CStateManager's init phase once play runs */
    initDone: 3,
} as const;
