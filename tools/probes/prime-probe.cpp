/*
 * offsetof / sizeof probe for Metroid Prime (GM8E01.00), compiled against PrimeDecomp/prime's own
 * headers for PowerPC big-endian (tools/probes/prime-probe.mjs runs it). Each constant becomes a
 * `.long` in the assembly; the runner reads them back by name. Only names from the decomp's
 * headers appear here, no decomp code.
 */
#include "Prime/MetroidPrime/CGameArea.hpp"
#include "Prime/MetroidPrime/CMapWorldInfo.hpp"
#include "Prime/MetroidPrime/CScriptMailbox.hpp"
#include "Prime/MetroidPrime/CStateManager.hpp"
#include "Prime/MetroidPrime/CWorld.hpp"
#include "Prime/MetroidPrime/Player/CGameState.hpp"
#include "Prime/MetroidPrime/Player/CPlayerState.hpp"
#include "Prime/MetroidPrime/Player/CWorldState.hpp"

/* clang puts a derived class's first field in its base's tail padding, the game's compiler doesn't:
 * CPlayer comes out short by that much, so its own check is left out here and its own fields are
 * read from its first (CPLAYER_OWN) on */
#undef CHECK_CHILD_SIZEOF
#define CHECK_CHILD_SIZEOF(cls, parent, partial) DECLARE_SIZES_FOR(cls, parent, partial);
#include "Prime/MetroidPrime/Player/CPlayer.hpp"

#define O(n, t, m) extern "C" const unsigned long n = __builtin_offsetof(t, m);
#define Z(n, t) extern "C" const unsigned long n = sizeof(t);
#define K(n, v) extern "C" const long n = (long)(v);

/* sizes the decomp states (CHECK_SIZEOF, or the symbol's size): a probe that disagrees was
 * compiled with other packing rules than the game's */
Z(size_CGameState, CGameState)
Z(size_CPlayerState, CPlayerState)
Z(size_CPowerUp, CPlayerState::CPowerUp)
Z(size_CWorldState, CWorldState)
Z(size_CMapWorldInfo, CMapWorldInfo)
Z(size_CScriptMailbox, CScriptMailbox)
Z(size_CScriptLayerManager, CScriptLayerManager)
Z(size_CStateManager, CStateManager)
Z(size_CWorld, CWorld)
Z(size_CGameArea, CGameArea)
Z(size_CPlayer, CPlayer)
Z(size_CPhysicsActor, CPhysicsActor)
K(const_CPlayer_FULL_SIZE, CPlayer_FULL_SIZE)

/* rstl containers, as every read walks them */
typedef rstl::vector< int > IntVector;
typedef rstl::bit_vector<> BitVector;
Z(size_vector, IntVector)
O(off_vec_count, IntVector, mCount)
O(off_vec_items, IntVector, mItems)
Z(size_bitVector, BitVector)
O(off_bits_words, BitVector, mData)
O(off_bits_count, BitVector, mSize)

O(off_gs_world, CGameState, mMlvlId)
O(off_gs_worldStates, CGameState, mWorldStates)
O(off_gs_playerState, CGameState, mPlayerState)
O(off_gs_playTime, CGameState, mPlayTime)
O(off_gs_saveIdx, CGameState, mSaveIdx)
O(off_gs_hints, CGameState, mHintOptions)
Z(size_SHintState, CHintOptions::SHintState)

O(off_ps_enabled, CPlayerState, mEnabledItems)
O(off_ps_beam, CPlayerState, mCurrentBeam)
O(off_ps_health, CPlayerState, mHealth.mHealth)
O(off_ps_visor, CPlayerState, mCurrentVisor)
O(off_ps_suit, CPlayerState, mCurrentSuit)
O(off_ps_powerups, CPlayerState, mPowerups)
O(off_ps_scanTimes, CPlayerState, mScanTimes)
O(off_ps_scansDone, CPlayerState, mScanCompletionRateFirst)
O(off_ps_scansAll, CPlayerState, mScanCompletionRateSecond)

O(off_ws_world, CWorldState, mWorldId)
O(off_ws_area, CWorldState, mAreaId)
O(off_ws_mailbox, CWorldState, mMailbox)
O(off_ws_mapInfo, CWorldState, mMapWorldInfo)
O(off_ws_layers, CWorldState, mLayerState)

O(off_mi_visited, CMapWorldInfo, mVisitedAreas)
O(off_mi_mapped, CMapWorldInfo, mMappedAreas)
O(off_mi_doors, CMapWorldInfo, mVisitedDoors)
O(off_mi_station, CMapWorldInfo, mMapStationUsed)

O(off_sm_player, CStateManager, mPlayer)
O(off_sm_world, CStateManager, mWorld)
O(off_sm_playerState, CStateManager, mPlayerState)
O(off_sm_mailbox, CStateManager, mMailbox)
O(off_sm_mapInfo, CStateManager, mMapWorldInfo)
O(off_sm_layers, CStateManager, mWorldLayerState)
O(off_sm_nextArea, CStateManager, mNextAreaId)
O(off_sm_updateFrame, CStateManager, mUpdateFrameIdx)
O(off_sm_gameState, CStateManager, mGameState)
O(off_sm_initPhase, CStateManager, mInitPhase)

O(off_w_phase, CWorld, mPhase)
O(off_w_id, CWorld, mMlvlId)
O(off_w_areas, CWorld, mAreas)
O(off_w_curArea, CWorld, mCurAreaId)
O(off_a_mrea, CGameArea, mMrea)
O(off_a_self, CGameArea, mSelfIdx)

O(off_p_transform, CPlayer, mTransform)
O(off_p_area, CPlayer, mAreaId)
O(off_p_own, CPlayer, mMovementState)
O(off_p_ball, CPlayer, mMorphBallState)

K(const_itemCount, CPlayerState::kIT_Max)
K(const_worldDone, CWorld::kP_Done)
K(const_initDone, CStateManager::kIP_Done)
