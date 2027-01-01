/*
 * offsetof / sizeof probe for Metroid Prime 2: Echoes (G2ME01.00), compiled against the headers of
 * its decompilation for PowerPC big-endian (tools/probes/prime2-probe.mjs runs it). Each constant
 * becomes a `.long` in the assembly; the runner reads them back by name. Only names from the
 * decomp's headers appear here, no decomp code.
 */
#include "types.h"
/* its operator* on a pointer to void is a reference to void, which clang refuses */
#include "rstl/single_ptr.hpp"
namespace rstl {
template <>
class single_ptr< void > {
    void* mPtr;
};
}
/* the decomp states its structs' sizes and some offsets, but only its own compiler checks them:
 * here clang does too, so a struct packed otherwise than the game's doesn't compile */
#undef CHECK_SIZEOF
#undef NESTED_CHECK_SIZEOF
#undef CHECK_OFFSETOF
#define CHECK_SIZEOF(cls, size) static_assert(sizeof(cls) == (size), #cls);
#define NESTED_CHECK_SIZEOF(parent, cls, size) static_assert(sizeof(parent::cls) == (size), #parent "::" #cls);
#define CHECK_OFFSETOF(cls, member, offset) static_assert(__builtin_offsetof(cls, member) == (offset), #cls "." #member);

#include "MetroidPrime/CMapWorldInfo.hpp"
#include "MetroidPrime/CMemoryCard.hpp"
#include "MetroidPrime/CSaveWorldMemory.hpp"
#include "MetroidPrime/CScriptMailbox.hpp"
#include "MetroidPrime/CStateManager.hpp"
#include "MetroidPrime/CWorld.hpp"
#include "MetroidPrime/Player/CGameState.hpp"
#include "MetroidPrime/Player/CPlayer.hpp"
#include "MetroidPrime/Player/CPlayerState.hpp"
#include "MetroidPrime/Player/CWorldState.hpp"

#define O(n, t, m) extern "C" const unsigned long n = __builtin_offsetof(t, m);
#define Z(n, t) extern "C" const unsigned long n = sizeof(t);
#define K(n, v) extern "C" const long n = (long)(v);

Z(size_CGameState, CGameState)
Z(size_CPlayerState, CPlayerState)
Z(size_CPowerUp, CPlayerState::CPowerUp)
Z(size_CWorldState, CWorldState)
Z(size_SHintState, CHintOptions::SHintState)
Z(size_CMapWorldInfo, CMapWorldInfo)
Z(size_CScriptMailbox, CScriptMailbox)
Z(size_CStateManager, CStateManager)
Z(size_CWorld, CWorld)
Z(size_CActor, CActor)
Z(size_CPlayer, CPlayer)

/* rstl containers, as every read walks them */
typedef rstl::vector< int > IntVector;
typedef rstl::bit_vector<> BitVector;
typedef rstl::ncrc_ptr< CPlayerState > PlayerStatePtr;
typedef rstl::reserved_vector< PlayerStatePtr, 4 > PlayerStatePtrs;
Z(size_vector, IntVector)
O(off_vec_count, IntVector, mCount)
O(off_vec_items, IntVector, mItems)
Z(size_bitVector, BitVector)
O(off_bits_count, BitVector, mSize)
O(off_bits_words, BitVector, mData)
Z(size_sharedPtr, PlayerStatePtr)
Z(size_playerStatePtrs, PlayerStatePtrs)

O(off_gs_world, CGameState, mWorldId)
O(off_gs_worldStates, CGameState, mWorldStates)
O(off_gs_playerStates, CGameState, mPlayerStates)
O(off_gs_playTime, CGameState, mTotalPlayTime)
O(off_gs_hints, CGameState, mHintOptions)

O(off_ps_beam, CPlayerState, mCurrentBeam)
O(off_ps_health, CPlayerState, mHealth.mHealth)
O(off_ps_visor, CPlayerState, mCurrentVisor)
O(off_ps_suit, CPlayerState, mCurrentSuit)
O(off_ps_powerups, CPlayerState, mPowerups)
O(off_ps_scans, CPlayerState, mPersistentState.mScanStates)
O(off_ps_logDone, CPlayerState, mScanCompletionRateFirst)
O(off_pu_amount, CPlayerState::CPowerUp, mAmount)
O(off_pu_capacity, CPlayerState::CPowerUp, mCapacity)

O(off_ws_world, CWorldState, mWorldId)
O(off_ws_area, CWorldState, mAreaId)
O(off_ws_mailbox, CWorldState, mMailbox)
O(off_ws_mapInfo, CWorldState, mMapWorldInfo)
O(off_mb_relays, CScriptMailbox, mRelays)

O(off_mi_visited, CMapWorldInfo, mVisitedAreas)
O(off_mi_mapped, CMapWorldInfo, mMappedAreas)
O(off_mi_station, CMapWorldInfo, mMapStationUsed)

O(off_sm_players, CStateManager, mPlayers)
O(off_sm_playerStates, CStateManager, mPlayerStates)
O(off_sm_world, CStateManager, mWorld)
O(off_sm_nextArea, CStateManager, mNextAreaId)
O(off_sm_updateFrame, CStateManager, mUpdateFrameIdx)
O(off_sm_initPhase, CStateManager, mInitPhase)

O(off_w_phase, CWorld, mLoadPhase)
O(off_w_id, CWorld, mMlvlId)
O(off_w_curArea, CWorld, mCurAreaId)

O(off_p_transform, CPlayer, mTransform)

K(const_itemCount, CPlayerState::kIT_Max)
K(const_worldDone, CWorld::kP_Done)
K(const_initDone, CStateManager::kIP_Done)
