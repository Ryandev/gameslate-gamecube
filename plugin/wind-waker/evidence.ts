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
    /* the items no two saves' menus showed both held and not (TWW_UNSEEN_ITEMS): with the rest
     * of the inventory tracked, these ids are left off it and their slots drawn not tracked */
    'unseen',
    /* chests opened (each save table's dSv_memBit_c mTbox): the chests' pins */
    'chests',
    /* field items taken (mItem): the pins of Pieces of Heart lying on the ground */
    'fieldItems',
    /* sunken treasure salvaged (dSv_ocean_c): the sea's treasure pins */
    'salvage',
    /* each dungeon's boss beaten (its save table's mDungeonItem, STAGE_BOSS_ENEMY): the boss
     * steps in Missions */
    'bosses',
    /* the enemies and characters loaded (g_fopAcTg_Queue's actors): their live tokens */
    'actors',
    /* the Nintendo Gallery's figurines (dSv_event_c's figurine registers, figurines.ts): the
     * gallery's halls show each one made. The set streams whole; only TWW_VERIFIED_FIGURINES get
     * a condition, and the count waits for all of them */
    'figurines',
    /* the charts held, the Triforce Charts deciphered and the charts' treasure salvaged
     * (dSv_player_map_c): the pause menu's chart screen */
    'charts',
    /* the Spoils, Bait and Delivery Bags' slots and counts (dSv_player_bag_item_c and its
     * record): each bag's own screen in the pause menu */
    'bags',
] as const;

export type TwwEvidenceGroup = (typeof TWW_EVIDENCE_GROUPS)[number];

export const TWW_TRACKED: ReadonlySet<TwwEvidenceGroup> = new Set<TwwEvidenceGroup>([
    'hearts',
    'rupees',
    'magic',
    'arrows',
    'bombs',
    'position',
    /* the pause menus of the shared saves (README, Verification: ww14 to ww18 and ww28), each
     * slot and bit seen set in one save and clear in another (memory-offsets.md, GameCube, the
     * maintainer's 2026-12-15 decision): all but TWW_UNSEEN_ITEMS */
    'items',
    'equipment',
    'songs',
    'quest',
    /* runs pins-6 and pins-7 (README, Verification): Tetra beside Link and following him, the
     * Helmaroc King's head lunging at him in the water, each where the queue had them */
    'actors',
    /* runs col-chest2A, col-chest2B and col-open1 (README, Verification): a chest open with its
     * bit set and shut with it clear in one save edited two ways, then opened by Link, its bit
     * going 0 to 1 */
    'chests',
    /* runs col-itemA and col-itemB, and take-1 (README, Verification): a red rupee lying there
     * with its bit clear and gone with it set in one save edited two ways, then picked up by Link
     * in the save's own state, its bit going 0 to 1. A Piece of Heart on the ground is saved in
     * the same mItem word; bits past it (mVisitedRoom's) get no condition (tools/pins.ts) */
    'fieldItems',
    /* runs fd2-A-even to fd2-G-odd (README, Verification): only TWW_VERIFIED_FIGURINES read
     * their bit; the count waits for all 134 */
    'figurines',
    /* runs <boss>-set and <boss>-clear (README, Verification): each boss's room empty with its
     * warp on the save's own bit, the boss there and fighting with only its bit cleared, for all
     * six dungeon bosses */
    'bosses',
]);

/**
 * Inventory ids no two saves' pause menus showed held in one and not in the other (README,
 * Untracked): the decoder reads them, but leaves them off the inventory unless `unseen` is on.
 */
export const TWW_UNSEEN_ITEMS: ReadonlySet<string> = new Set([
    /* held in every save the runs loaded */
    'wind-waker',
    /* which arrows the bow slot held was never recorded */
    'magic-arrows',
    'light-arrows',
    /* bottle contents no menu showed (blue potions, fairies and an empty bottle were seen) */
    'red-potion',
    'green-potion',
    'half-soup',
    'soup',
    'water',
    'firefly',
    'forest-water',
]);

/** Every group on: for decoder tests, and for the evidence runs that will lift them. */
export const TWW_ALL_GROUPS: ReadonlySet<TwwEvidenceGroup> = new Set(TWW_EVIDENCE_GROUPS);

/**
 * The figurines whose bit a run has seen set and clear against the gallery's own halls (README,
 * Verification). The rest read not tracked even with `figurines` on: the checklist gives them no
 * condition, and the count of figurines made is streamed only once every one is here.
 */
export const TWW_VERIFIED_FIGURINES: ReadonlySet<number> = new Set<number>([
    /* runs fd2-<hall>-even and fd2-<hall>-odd (README, Verification): each one seen on its stand
     * in its own save, recognisably its subject, and its stand empty in the other save, in one
     * frame where no nearer stand covered it */
    /* The Great Sea hall */
    0x29, 0x2a, 0x2b, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33, 0x34, 0x38, 0x3a, 0x3e, 0x3f,
    /* Windfall Island hall */
    0x0e, 0x15, 0x16, 0x18, 0x19, 0x1a, 0x1b, 0x21, 0x22, 0x23, 0x24,
    /* Outset Island hall */
    0x00, 0x01, 0x02, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d,
    /* Bosses hall */
    0x75, 0x76, 0x77, 0x78, 0x79, 0x7d, 0x80, 0x81, 0x82, 0x83, 0x85,
    /* Enemies hall */
    0x65, 0x66, 0x67, 0x69, 0x6b,
    /* Dragon Roost Island hall */
    0x42, 0x44, 0x45, 0x46, 0x48, 0x4a, 0x4b, 0x4c, 0x4e, 0x4f, 0x50, 0x51, 0x52,
    /* Forest Haven hall */
    0x53, 0x54, 0x5d, 0x5f, 0x60,
]);
