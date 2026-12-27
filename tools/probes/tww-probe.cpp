/*
 * offsetof / sizeof probe for The Wind Waker (GZLE01.00), compiled against zeldaret/tww's own
 * headers for PowerPC big-endian (tools/probes/tww-probe.mjs runs it). Each constant becomes a
 * `.long` in the assembly; the runner reads them back by name. Only names from the decomp's
 * headers appear here, no decomp code.
 */
#include "d/d_com_inf_game.h"
#include "d/d_kankyo.h"
#include "f_op/f_op_actor.h"
#include "f_pc/f_pc_name.h"
#include "SSystem/SComponent/c_list.h"
#include "SSystem/SComponent/c_tag.h"

#define O(n, t, m) extern "C" const unsigned long n = __builtin_offsetof(t, m);
#define Z(n, t) extern "C" const unsigned long n = sizeof(t);
#define K(n, v) extern "C" const long n = (long)(v);

/* the sizes the decomp states (STATIC_ASSERT and the symbol's size): a probe that disagrees was
 * compiled with other packing rules than the game's */
Z(size_dComIfG_inf_c, dComIfG_inf_c)
Z(size_dSv_info_c, dSv_info_c)
Z(size_dSv_save_c, dSv_save_c)
Z(size_dSv_player_c, dSv_player_c)
Z(size_dSv_player_status_a_c, dSv_player_status_a_c)
Z(size_dSv_player_collect_c, dSv_player_collect_c)
Z(size_dStage_startStage_c, dStage_startStage_c)
Z(size_fopAc_ac_c, fopAc_ac_c)
Z(size_dSv_memBit_c, dSv_memBit_c)
Z(size_dSv_ocean_c, dSv_ocean_c)
Z(size_dSv_event_c, dSv_event_c)
Z(size_create_tag_class, create_tag_class)
Z(size_dSv_player_bag_item_c, dSv_player_bag_item_c)
Z(size_dSv_player_bag_item_record_c, dSv_player_bag_item_record_c)
Z(size_dSv_player_map_c, dSv_player_map_c)
Z(size_dScnKy_env_light_c, dScnKy_env_light_c)
Z(size_GB_WIND_INFLUENCE, GB_WIND_INFLUENCE)

O(off_info_player, dComIfG_inf_c, save.mSavedata.mPlayer)
O(off_play, dComIfG_inf_c, play)
O(off_savedMemory, dComIfG_inf_c, save.mSavedata.mMemory)
O(off_ocean, dComIfG_inf_c, save.mSavedata.mOcean)
O(off_event, dComIfG_inf_c, save.mSavedata.mEvent)
O(off_memory, dComIfG_inf_c, save.mMemory)
O(off_danStageNo, dComIfG_inf_c, save.mDan.mStageNo)

O(off_tbox, dSv_memBit_c, mTbox)
O(off_itemBits, dSv_memBit_c, mItem)
O(off_dungeonItem, dSv_memBit_c, mDungeonItem)

O(off_statusA, dSv_player_c, mPlayerStatusA)
O(off_items, dSv_player_c, mPlayerItem.mItems)
O(off_itemsGot, dSv_player_c, mGetItem.mItemFlags)
O(off_itemRecord, dSv_player_c, mItemRecord)
O(off_itemMax, dSv_player_c, mItemMax)
O(off_collect, dSv_player_c, mCollect)
O(off_bagItem, dSv_player_c, mBagItem)
O(off_getBagItem, dSv_player_c, mGetBagItem)
O(off_bagItemRecord, dSv_player_c, mBagItemRecord)
O(off_map, dSv_player_c, mMap)

O(off_beast, dSv_player_bag_item_c, mBeast)
O(off_bait, dSv_player_bag_item_c, mBait)
O(off_reserve, dSv_player_bag_item_c, mReserve)
O(off_reserveGot, dSv_player_get_bag_item_c, mReserveFlags)
O(off_beastGot, dSv_player_get_bag_item_c, mBeastFlags)
O(off_beastNum, dSv_player_bag_item_record_c, mBeastNum)
O(off_baitNum, dSv_player_bag_item_record_c, mBaitNum)
O(off_mapGet, dSv_player_map_c, field_0x0[1])
O(off_mapComplete, dSv_player_map_c, field_0x0[3])
O(off_mapTriforce, dSv_player_map_c, field_0x81)

O(off_maxLife, dSv_player_status_a_c, mMaxLife)
O(off_life, dSv_player_status_a_c, mLife)
O(off_rupee, dSv_player_status_a_c, mRupee)
O(off_selectItem, dSv_player_status_a_c, mSelectItem)
O(off_walletSize, dSv_player_status_a_c, mWalletSize)
O(off_maxMagic, dSv_player_status_a_c, mMaxMagic)
O(off_magic, dSv_player_status_a_c, mMagic)

O(off_arrowNum, dSv_player_item_record_c, mItemRecord2.mArrowNum)
O(off_bombNum, dSv_player_item_record_c, mItemRecord2.mBombNum)
O(off_arrowMax, dSv_player_item_max_c, mItemMax2.mArrowNum)
O(off_bombMax, dSv_player_item_max_c, mItemMax2.mBombNum)

O(off_collectBits, dSv_player_collect_c, mCollect)
O(off_tact, dSv_player_collect_c, mTact)
O(off_triforce, dSv_player_collect_c, mTriforce)
O(off_symbol, dSv_player_collect_c, mSymbol)

O(off_curStage, dComIfG_play_c, mCurStage)
O(off_playerPtr, dComIfG_play_c, mpPlayerPtr)
O(off_stageName, dStage_startStage_c, mName)
O(off_stageRoom, dStage_startStage_c, mRoomNo)
O(off_stageLayer, dStage_startStage_c, mLayer)

O(off_procId, fopAc_ac_c, base.base.mBsPcId)
O(off_procName, fopAc_ac_c, base.base.mProcName)
O(off_actorTag, fopAc_ac_c, actor_tag)
O(off_pos, fopAc_ac_c, current.pos)
O(off_roomNo, fopAc_ac_c, current.roomNo)
O(off_shapeAngle, fopAc_ac_c, shape_angle)
O(off_param, fopAc_ac_c, base.base.mParameters)
O(off_maxHealth, fopAc_ac_c, max_health)
O(off_health, fopAc_ac_c, health)

O(off_wind, dScnKy_env_light_c, mWind)
O(off_windVec, GB_WIND_INFLUENCE, mWindVec)
O(off_windPower, GB_WIND_INFLUENCE, mWindPower)

O(off_listHead, node_list_class, mpHead)
O(off_listSize, node_list_class, mSize)
O(off_nodeNext, create_tag_class, mNode.mpNextNode)
O(off_tagData, create_tag_class, mpTagData)

K(const_PLAYER, fpcNm_PLAYER_e)
