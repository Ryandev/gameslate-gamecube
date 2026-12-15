/*
 * Which of the values the Wind Waker decoder reads ship as tracked. A group ships only once the
 * README's Verification names its evidence on the GameCube's route (memory-offsets.md, GameCube:
 * shared saves first): the value matching the game's own screen in three snapshots from at least
 * two saves, one of them a change the game made itself. Until then `twwState` leaves the group's
 * fields out of the state (unknown, never false or 0), and the README's "Untracked" table says
 * what run would lift it. The phase and the place aren't a group: a state has to name them, so
 * the pack ships once its runs confirm them (README, Verification). Turn a group on by adding it to `TWW_TRACKED` in the change that records
 * its evidence.
 */

export const TWW_EVIDENCE_GROUPS = [
    /* hearts and heart containers (dSv_player_status_a_c mLife, mMaxLife): the HUD's hearts */
    'hearts',
    /* rupees (mRupee): the HUD's counter */
    'rupees',
    /* the magic meter (mMagic, mMaxMagic): the HUD's green bar */
    'magic',
    /* the 21 item slots (mPlayerItem.mItems): only the X/Y/Z buttons show any outside the menu */
    'items',
    /* sword, shield, bracelets and charms (mCollect.mCollect): the menu's equipment row */
    'equipment',
    /* Wind Waker songs (mCollect.mTact): the menu's song list */
    'songs',
    /* Triforce shards and goddess pearls (mTriforce, mSymbol): the file select shows both */
    'quest',
    /* arrows held (mItemRecord2.mArrowNum): the count beside the bow on its button */
    'arrows',
    /* bombs held (mBombNum): the count beside the bombs on their button */
    'bombs',
    /* the quiver's, the bomb bag's and the wallet's capacity (mItemMax2, mWalletSize): no screen
     * shows the first two, and the HUD's rupee digits tell only the smallest wallet from the others */
    'capacities',
    /* Link's position, heading and room (his actor's current.pos, shape_angle): the map's pin */
    'position',
] as const;

export type TwwEvidenceGroup = (typeof TWW_EVIDENCE_GROUPS)[number];

export const TWW_TRACKED: ReadonlySet<TwwEvidenceGroup> = new Set<TwwEvidenceGroup>([
    'hearts',
    'rupees',
    'magic',
    'arrows',
    'bombs',
    'position',
]);

/** Every group on: for decoder tests, and for the evidence runs that will lift them. */
export const TWW_ALL_GROUPS: ReadonlySet<TwwEvidenceGroup> = new Set(TWW_EVIDENCE_GROUPS);
