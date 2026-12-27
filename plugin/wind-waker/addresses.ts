/*! Derived from zeldaret/tww (CC0-1.0): probed offsets and sizes, GZLE01 symbols.txt globals */

/*
 * Where The Wind Waker (GZLE01.00, the US disc's first revision) keeps what the pack reads.
 *
 * Source: zeldaret/tww at ebb9a6cca231f82e3f9addea9b058f2d1b68b88e. Its GZLE01 target `main.dol`
 * sha1 (8d28bab68bb5078c38e43f29206f0bd01f7e7a67, config.yml) matches the DOL read from the
 * maintainer's disc on the PC (2026-12-14, sha1 of the disc's boot DOL), but no build was recorded, so these
 * are leads (memory-offsets.md, "Target hashes are not a build"), each confirmed on the game's
 * own screen before its group ships (evidence.ts, the README's Verification).
 *
 * Offsets and sizes: tools/probes/tww-probe.cpp, compiled with clang for powerpc-eabi against the
 * decomp's headers (tools/probes/tww-probe.mjs). Every size below but dStage_startStage_c's
 * equals the decomp's STATIC_ASSERT (read by hand: under clang the macro is empty); that one and
 * dComIfG_play_c are bounded only by dComIfG_inf_c's, which equals g_dComIfG_gameInfo's size in symbols.txt (0x1D1C8),
 * so the probe packed the structs as the game does. plugin/wind-waker/addresses.test.ts reruns
 * the probe when TWW_DECOMP and TWW_CLANG are set and fails on any difference.
 */

/** Globals, from config/GZLE01/symbols.txt. */
export const TWW_SYMBOLS = {
    /* dComIfG_inf_c: the save (dSv_info_c) first, then the play state */
    g_dComIfG_gameInfo: 0x803c4c08,
    /* counter_class: mCounter0 (u32, offset 0) counts game frames (cCt_Counter, every frame) */
    g_Counter: 0x803e8140,
    /* dStage_roomControl_c::mStayNo, s8: the room Link is in (on the sea, the island's) */
    mStayNo: 0x803f6a78,
    /* node_list_class: every actor's actor_tag, in the order they were created (f_op_actor_tag.cpp) */
    g_fopAcTg_Queue: 0x80372028,
    /* dScnKy_env_light_c: the light, weather and wind the game draws with */
    g_env_light: 0x803e4ab4,
} as const;

/** sizeof, as probed. */
export const TWW_SIZES = {
    dComIfG_inf_c: 0x1d1c8,
    dSv_info_c: 0x12a0,
    dSv_save_c: 0x778,
    dSv_player_c: 0x380,
    dSv_player_status_a_c: 0x18,
    dSv_player_collect_c: 0xd,
    dStage_startStage_c: 0xc,
    fopAc_ac_c: 0x290,
    dSv_memBit_c: 0x24,
    dSv_ocean_c: 0x64,
    dSv_event_c: 0x100,
    create_tag_class: 0x14,
    dSv_player_bag_item_c: 0x18,
    dSv_player_bag_item_record_c: 0x18,
    dSv_player_map_c: 0x84,
    dScnKy_env_light_c: 0xc9c,
    GB_WIND_INFLUENCE: 0x34,
} as const;

/** offsetof, as probed; each named by its struct and field. */
export const TWW_OFFSETS = {
    /* dComIfG_inf_c */
    info_player: 0x0 /* save.mSavedata.mPlayer: dSv_player_c */,
    play: 0x12a0 /* play: dComIfG_play_c */,
    savedMemory: 0x380 /* save.mSavedata.mMemory[16]: each save table's dSv_memBit_c */,
    ocean: 0x5c0 /* save.mSavedata.mOcean: u16 a sea sector, its salvage bits */,
    event: 0x624 /* save.mSavedata.mEvent: dSv_event_c mFlags[0x100], the event bits and registers */,
    memory: 0x778 /* save.mMemory: the stage's own table while Link is in it (getSave, putSave) */,
    danStageNo: 0x79c /* save.mDan.mStageNo, s8: the save table mMemory was taken from */,
    /* dSv_memBit_c */
    tbox: 0x0 /* mTbox, u32: chest i opened is bit i */,
    itemBits: 0x14 /* mItem: field item i taken is bit i of word i >> 5 (isItem) */,
    dungeonItem: 0x21 /* mDungeonItem, u8: bit STAGE_BOSS_ENEMY (3) the stage's boss beaten (isStageBossEnemy) */,
    /* dSv_player_c */
    statusA: 0x0 /* mPlayerStatusA */,
    items: 0x3c /* mPlayerItem.mItems[21] */,
    itemsGot: 0x51 /* mGetItem.mItemFlags[21]: a byte a slot, bit n its nth item ever got */,
    itemRecord: 0x66 /* mItemRecord */,
    itemMax: 0x6e /* mItemMax */,
    collect: 0xb4 /* mCollect */,
    bagItem: 0x76 /* mBagItem: dSv_player_bag_item_c */,
    getBagItem: 0x90 /* mGetBagItem: dSv_player_get_bag_item_c */,
    bagItemRecord: 0x9c /* mBagItemRecord: dSv_player_bag_item_record_c */,
    map: 0xc4 /* mMap: dSv_player_map_c */,
    /* dSv_player_status_a_c */
    maxLife: 0x0 /* mMaxLife, u16, quarter hearts */,
    life: 0x2 /* mLife, u16, quarter hearts */,
    rupee: 0x4 /* mRupee, u16 */,
    selectItem: 0x9 /* mSelectItem[5]: the X, Y, Z buttons' item slots */,
    walletSize: 0x12 /* mWalletSize, u8: 0 → 200, 1 → 1000, 2 → 5000 */,
    maxMagic: 0x13 /* mMaxMagic, u8 */,
    magic: 0x14 /* mMagic, u8 */,
    /* dSv_player_item_record_c, dSv_player_item_max_c */
    arrowNum: 0x3 /* mItemRecord2.mArrowNum */,
    bombNum: 0x4 /* mItemRecord2.mBombNum */,
    arrowMax: 0x1 /* mItemMax2.mArrowNum */,
    bombMax: 0x2 /* mItemMax2.mBombNum */,
    /* dSv_player_collect_c */
    collectBits: 0x0 /* mCollect[8]: sword, shield, bracelets, pirate's charm, hero's charm … */,
    tact: 0x9 /* mTact: songs, bit i = item 0x6D + i */,
    triforce: 0xa /* mTriforce: shards, bit i = shard i + 1 */,
    symbol: 0xb /* mSymbol: pearls, bit 0 Nayru's, 1 Din's, 2 Farore's */,
    /* dSv_player_bag_item_c: each bag's eight slots, a dItemNo each (0xFF empty) */
    beast: 0x0 /* mBeast[8]: the Spoils Bag */,
    bait: 0x8 /* mBait[8]: the Bait Bag */,
    reserve: 0x10 /* mReserve[8]: the Delivery Bag */,
    /* dSv_player_get_bag_item_c */
    reserveGot: 0x0 /* mReserveFlags, u32: delivery i ever received is bit i (isReserve) */,
    beastGot: 0x4 /* mBeastFlags, u8: spoil i ever got is bit i (isBeast) */,
    /* dSv_player_bag_item_record_c */
    beastNum: 0x0 /* mBeastNum[8]: each spoil's count, by dBeastIdx (not by slot) */,
    baitNum: 0x8 /* mBaitNum[8]: each bait slot's count */,
    /* dSv_player_map_c: field_0x0[4][4], four 128-bit sets of collect-map numbers (bit n - 1) */
    mapGet: 0x10 /* field_0x0[1]: charts held (isGetMap) */,
    mapComplete: 0x30 /* field_0x0[3]: a chart's treasure salvaged (isCompleteMap, d_a_salvage) */,
    mapTriforce: 0x81 /* field_0x81: Triforce Charts deciphered (isTriforce), bit n - 1 */,
    /* dComIfG_play_c */
    curStage: 0x3e94 /* mCurStage: dStage_startStage_c */,
    playerPtr: 0x48ac /* mpPlayerPtr[3]: 0 Link, 1 partner, 2 the ship */,
    /* dStage_startStage_c */
    stageName: 0x0 /* mName[8] */,
    stageRoom: 0xa /* mRoomNo, s8 */,
    stageLayer: 0xb /* mLayer, s8 */,
    /* fopAc_ac_c */
    procId: 0x4 /* base.base.mBsPcId: the process's own id */,
    procName: 0x8 /* base.base.mProcName, s16 */,
    actorTag: 0xc4 /* actor_tag: create_tag_class, its node in g_fopAcTg_Queue */,
    pos: 0x1f8 /* current.pos: cXyz, three f32 */,
    roomNo: 0x20a /* current.roomNo, s8 */,
    shapeAngle: 0x20c /* shape_angle: csXyz, s16 x, y, z */,
    param: 0xb0 /* base.mParameters, u32: what it was spawned with */,
    maxHealth: 0x284 /* max_health, s8: 0 for an actor with none */,
    health: 0x285 /* health, s8 */,
    /* dScnKy_env_light_c, GB_WIND_INFLUENCE */
    wind: 0x97c /* mWind */,
    windVec: 0x0 /* mWindVec: cXyz, the way the wind blows now */,
    windPower: 0x1c /* mWindPower, f32 */,
    /* node_list_class, create_tag_class (its node_class first) */
    listHead: 0x0 /* mpHead */,
    listSize: 0x8 /* mSize */,
    nodeNext: 0x8 /* mNode.mpNextNode */,
    tagData: 0xc /* mpTagData: the actor the tag is part of */,
} as const;

/** Constants, as probed. */
export const TWW_CONSTANTS = {
    /* f_pc_name.h: the process name Link's actor carries */
    fpcNm_PLAYER_e: 0xa9,
} as const;

/** MEM1, where the GameCube's cached addresses point (the core reads only this). */
export const MEM1_START = 0x80000000;
export const MEM1_END = 0x81800000;
