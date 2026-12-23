/*! Derived from zeldaret/tww (CC0-1.0): process names (f_pc_name.h), the stage's object names (d_stage.cpp's l_objectName) and which actors are enemies and characters (each actor file's own heading, d/actor/d_a_*.cpp) */

/*
 * Which of The Wind Waker's actors the map pins and draws live: its enemies (hostile, outlined
 * red) and its characters (friendly, outlined green), by process name (fopAc_ac_c's mProcName,
 * which the stage's object names spawn: dStage_actorCreate). The kinds follow the decomp's own
 * heading for each actor ("Enemy", "Mini-Boss", "Boss" or "NPC", and Medli, Makar and the Servants
 * of the Tower, whose heading is "Player"), or for an actor file with no heading, its process name
 * (fpcNm_NPC_*: the townsfolk, the auction's bidders); the labels are ours. Left out:
 * actors the decomp doesn't name, the ambient animals (seagulls, crabs, birds), a cutscene's
 * stand-ins and a boss's parts. `actors.test.ts` checks every id here against the decomp when
 * TWW_DECOMP is set.
 */

export type TwwActorKind = 'enemy' | 'npc';

export interface TwwActor {
    readonly label: string;
    readonly kind: TwwActorKind;
    /** the stage files' object names that spawn it (l_objectName) */
    readonly names: readonly string[];
}

export const TWW_ACTORS: ReadonlyMap<number, TwwActor> = new Map<number, TwwActor>([
    [0x0076, { label: 'Deku Tree', kind: 'npc', names: ['De1'] }],
    [0x0077, { label: 'Rat Shopkeeper', kind: 'npc', names: ['NpcNz'] }],
    [0x0078, { label: 'Fishman', kind: 'npc', names: ['NpcSo'] }],
    [0x0079, { label: 'Floormaster', kind: 'enemy', names: ['Fmaster', 'Fmastr1', 'Fmastr2'] }],
    [0x0089, { label: 'Blade Trap', kind: 'enemy', names: ['Trap'] }],
    [0x00ab, { label: 'Ivan', kind: 'npc', names: ['Mk', 'Mk2'] }],
    [0x00b4, { label: 'Warship', kind: 'enemy', names: ['Oship'] }],
    [0x00b6, { label: 'Kargaroc', kind: 'enemy', names: ['Bb'] }],
    [0x00bd, { label: 'Moblin', kind: 'enemy', names: ['mo2'] }],
    [0x00be, { label: 'Bokoblin', kind: 'enemy', names: ['Bk'] }],
    [0x00bf, { label: 'Stalfos', kind: 'enemy', names: ['Stal'] }],
    [0x00c0, { label: 'Darknut', kind: 'enemy', names: ['Tn'] }],
    [0x00c7, { label: 'Rat', kind: 'enemy', names: ['nezumi'] }],
    [0x00c8, { label: 'Rat Hole', kind: 'enemy', names: ['nezuana'] }],
    [0x00cb, { label: 'Armos Knight', kind: 'enemy', names: ['amos'] }],
    [0x00cc, { label: 'Armos', kind: 'enemy', names: ['amos2'] }],
    [0x00cd, { label: 'Mothula', kind: 'enemy', names: ['gmos', 'gmos_g', 'gmos_f'] }],
    [0x00ce, { label: 'Morth', kind: 'enemy', names: ['kuro_s', 'kuro_t'] }],
    [0x00cf, { label: 'ChuChu', kind: 'enemy', names: ['c_green', 'c_red', 'c_blue', 'c_black', 'c_kiiro'] }],
    [0x00d0, { label: 'Bubble', kind: 'enemy', names: ['bable', 'bable_r'] }],
    [0x00d1, { label: 'Wizzrobe', kind: 'enemy', names: ['wiz_r', 'wiz_s', 'wiz_m', 'wiz_o'] }],
    [0x00d2, { label: 'Peahat', kind: 'enemy', names: ['p_hat', 'sea_hat'] }],
    [0x00d3, { label: 'Princess Zelda', kind: 'npc', names: ['p_zelda'] }],
    [0x00d4, { label: 'Jalhalla', kind: 'enemy', names: ['big_pow'] }],
    [0x00d5, { label: 'Poe', kind: 'enemy', names: ['pow'] }],
    [0x00d7, { label: 'Boko Baba', kind: 'enemy', names: ['bbaba'] }],
    [0x00d8, { label: 'Keese', kind: 'enemy', names: ['keeth', 'Fkeeth'] }],
    [0x00d9, { label: 'Magtail', kind: 'enemy', names: ['magtail'] }],
    [0x00da, { label: 'Molgera', kind: 'enemy', names: ['Bwd'] }],
    [0x00db, { label: 'Molgera Larva', kind: 'enemy', names: ['Bwds'] }],
    [0x00dd, { label: 'Pig', kind: 'npc', names: ['Pig'] }],
    [0x00df, { label: 'Valoo', kind: 'npc', names: ['dragon'] }],
    [0x00e1, { label: 'ReDead', kind: 'enemy', names: ['Rdead1', 'Rdead2'] }],
    [0x00e2, { label: 'Big Octo', kind: 'enemy', names: ['Daiocta'] }],
    [0x00e4, { label: 'Octorok', kind: 'enemy', names: ['Oq', 'Oqw'] }],
    [0x00e5, { label: 'Gyorg', kind: 'enemy', names: ['Gy'] }],
    [0x00ea, { label: 'Beamos', kind: 'enemy', names: ['Hmos1', 'Hmos2', 'Hmos3'] }],
    [0x00eb, { label: 'Gohma', kind: 'enemy', names: ['Btd'] }],
    [0x00ec, { label: 'Kalle Demos', kind: 'enemy', names: ['Bkm'] }],
    [0x00f0, { label: 'Helmaroc King', kind: 'enemy', names: ['Bdk'] }],
    [0x00f2, { label: 'Gohdan', kind: 'enemy', names: ['Bst'] }],
    [0x00f3, { label: 'Phantom Ganon', kind: 'enemy', names: ['Fganon'] }],
    [0x00f5, { label: 'Puppet Ganon', kind: 'enemy', names: ['Bgn'] }],
    [0x00f6, { label: 'Puppet Ganon', kind: 'enemy', names: [] }],
    [0x00f7, { label: 'Puppet Ganon', kind: 'enemy', names: [] }],
    [0x00f8, { label: 'Ganondorf', kind: 'enemy', names: ['Gnd'] }],
    [0x00f9, { label: 'Miniblin', kind: 'enemy', names: ['Puti'] }],
    [0x00fb, { label: 'Moblin Statue', kind: 'enemy', names: ['moZOU'] }],
    [0x00fe, { label: 'Dexivine', kind: 'enemy', names: ['Sss'] }],
    [0x0100, { label: 'Blade Trap', kind: 'enemy', names: ['Hkikai1'] }],
    [0x013d, { label: 'Mesa or Abe', kind: 'npc', names: ['Ym1'] }],
    [0x013e, { label: 'Mesa or Abe', kind: 'npc', names: ['Ym2'] }],
    [0x013f, { label: 'Sue-Belle', kind: 'npc', names: ['Yw1'] }],
    [0x013c, { label: 'Servant of the Tower', kind: 'npc', names: ['Os', 'Os1', 'Os2'] }],
    [0x0140, { label: 'Orca', kind: 'npc', names: ['Ji1'] }],
    [0x0141, { label: 'Joel or Zill', kind: 'npc', names: ['Ko1'] }],
    [0x0142, { label: 'Joel or Zill', kind: 'npc', names: ['Ko2'] }],
    [0x0143, { label: 'Aryll', kind: 'npc', names: ['Ls1'] }],
    [0x0144, { label: 'Pirate', kind: 'npc', names: ['P1a', 'P1b', 'P1c'] }],
    [0x0145, { label: 'Pirate', kind: 'npc', names: ['P2a', 'P2b', 'P2c'] }],
    [0x0146, { label: 'Loot', kind: 'npc', names: ['Sarace'] }],
    [0x0147, { label: 'Tingle', kind: 'npc', names: ['Tc'] }],
    [0x0148, { label: 'Rito', kind: 'npc', names: ['Bm1'] }],
    [0x0149, { label: 'Rito', kind: 'npc', names: ['Bm2'] }],
    [0x014a, { label: 'Rito', kind: 'npc', names: ['Bm3'] }],
    [0x014b, { label: 'Rito', kind: 'npc', names: ['Bm4'] }],
    [0x014c, { label: 'Rito', kind: 'npc', names: ['Bm5'] }],
    [0x014d, { label: 'Rose', kind: 'npc', names: ['Ob1'] }],
    [0x014e, { label: 'Sturgeon', kind: 'npc', names: ['Aj1'] }],
    [0x014f, { label: 'Mila', kind: 'npc', names: ['Km1'] }],
    [0x0150, { label: 'Makar', kind: 'npc', names: ['Cb1'] }],
    [0x0151, { label: "Link's Grandma", kind: 'npc', names: ['Ba1'] }],
    [0x0152, { label: 'Korok', kind: 'npc', names: ['Bj1'] }],
    [0x0153, { label: 'Korok', kind: 'npc', names: ['Bj2'] }],
    [0x0154, { label: 'Korok', kind: 'npc', names: ['Bj3'] }],
    [0x0155, { label: 'Korok', kind: 'npc', names: ['Bj4'] }],
    [0x0156, { label: 'Korok', kind: 'npc', names: ['Bj5'] }],
    [0x0157, { label: 'Korok', kind: 'npc', names: ['Bj6'] }],
    [0x0158, { label: 'Korok', kind: 'npc', names: ['Bj7'] }],
    [0x0159, { label: 'Korok', kind: 'npc', names: ['Bj8'] }],
    [0x015a, { label: 'Korok', kind: 'npc', names: ['Bj9'] }],
    [0x015b, { label: 'Beedle', kind: 'npc', names: ['Bs1', 'Bs2'] }],
    [0x015c, { label: 'Willi or Obli', kind: 'npc', names: ['Bmcon1', 'Bmcon2'] }],
    [0x015d, { label: 'Bomb-Master Cannon', kind: 'npc', names: ['Bms1', 'Bms2'] }],
    [0x015e, { label: 'Koboli', kind: 'npc', names: ['Bmsw'] }],
    [0x015f, { label: 'Baito', kind: 'npc', names: ['Btsw'] }],
    [0x0161, { label: 'Doc Bandam', kind: 'npc', names: ['Ds1'] }],
    [0x0162, { label: 'Zunari', kind: 'npc', names: ['Rsh1'] }],
    [0x0163, { label: 'Mila', kind: 'npc', names: ['Kk1'] }],
    [0x0164, { label: 'Maggie', kind: 'npc', names: ['Pm1'] }],
    [0x0165, { label: 'Maggie', kind: 'npc', names: ['Kp1'] }],
    [0x0166, { label: 'Maggie\'s Father', kind: 'npc', names: ['Pf1'] }],
    [0x0167, { label: 'Maggie\'s Father', kind: 'npc', names: ['Gp1'] }],
    [0x0168, { label: 'Jabun', kind: 'npc', names: ['Jb1'] }],
    [0x0169, { label: 'Mila\'s Father', kind: 'npc', names: ['Kf1'] }],
    [0x016b, { label: 'Auction bidder', kind: 'npc', names: ['Auc7', 'Auc1', 'Auc2', 'Auc3', 'Auc4', 'Auc5', 'Auc6', 'Auc0'] }],
    [0x016c, { label: 'Salvatore', kind: 'npc', names: ['Kg1'] }],
    [0x016d, { label: 'Salvatore', kind: 'npc', names: ['Kg2'] }],
    [0x016e, { label: 'Tott', kind: 'npc', names: ['Tt'] }],
    [0x016f, { label: 'Zephos or Cyclos', kind: 'npc', names: ['Hr', 'Hr2'] }],
    [0x0170, { label: 'Mrs. Marie', kind: 'npc', names: ['Ho'] }],
    [0x0171, { label: 'Medli', kind: 'npc', names: ['Md1'] }],
    [0x0172, { label: 'Jin, Jan or Jun-Roberto', kind: 'npc', names: ['UkB', 'UkC', 'UkD', 'UkB2', 'UkC2', 'UkD2'] }],
    [0x0173, { label: 'Great Fairy', kind: 'npc', names: ['BigElf'] }],
    [0x0174, { label: 'Prince Komali', kind: 'npc', names: ['Co1'] }],
    [0x0175, { label: 'Rito Chieftain', kind: 'npc', names: ['Zk1'] }],
    [0x0176, { label: 'Traveling Merchant', kind: 'npc', names: ['RotenA', 'RotenB', 'RotenC'] }],
    [0x0177, { label: 'Townsperson', kind: 'npc', names: ['Uo1', 'Uo2', 'Uo3', 'Ub1', 'Ub2', 'Ub3', 'Ub4', 'Uw1', 'Uw2', 'Um1', 'Um2', 'Um3', 'Sa1', 'Sa2', 'Sa3', 'Sa4', 'Sa5', 'Ug1', 'Ug2'] }],
    [0x0178, { label: 'Mila\'s Father', kind: 'npc', names: ['Gk1'] }],
    [0x0179, { label: 'Lenzo', kind: 'npc', names: ['Po'] }],
    [0x017a, { label: 'Prince Komali', kind: 'npc', names: ['Ac1'] }],
    [0x017b, { label: 'King of Hyrule', kind: 'npc', names: ['Hi1'] }],
    [0x017c, { label: 'Salvage Corp. member', kind: 'npc', names: ['Sv0', 'Sv1', 'Sv2', 'Sv3'] }],
    [0x017d, { label: 'Carlov', kind: 'npc', names: ['Mt'] }],
    [0x017e, { label: 'Manny', kind: 'npc', names: ['Mn'] }],
    [0x017f, { label: 'Old Man Ho Ho', kind: 'npc', names: ['Ah'] }],
    [0x01ad, { label: 'Tetra', kind: 'npc', names: ['Zl1'] }],
]);

/** The processes the map's collectible pins come from, and the object names that spawn them. */
export const TWW_COLLECTIBLE_PROCS = {
    /* fpcNm_TBOX_e: a treasure chest */
    chest: { proc: 0x0126, names: ['takara', 'takara2', 'takara3', 'takara4', 'takara5', 'takara6', 'takara7', 'takara8', 'takaraK', 'takaraI', 'takaraM', 'tkrASw', 'tkrAGc', 'tkrAKd', 'tkrAIk', 'tkrBMs', 'tkrCTf', 'tkrAOc', 'tkrAOs'] },
    /* fpcNm_ITEM_e: an item lying on the ground */
    fieldItem: { proc: 0x0101, names: ['item', 'itemFLY'] },
    /* fpcNm_TAG_KB_ITEM_e: where a pig digs something up */
    dugItem: { proc: 0x01a4, names: ['TagKb'] },
    /* fpcNm_Salvage_e: a spot on the sea the grappling hook salvages from */
    salvage: { proc: 0x0194, names: ['Salvage', 'SwSlvg', 'Salvag2', 'SalvagN', 'SalvagE', 'SalvFM'] },
} as const;

const BY_NAME: ReadonlyMap<string, number> = new Map(
    [...TWW_ACTORS].flatMap(([proc, a]) => a.names.map((n): [string, number] => [n, proc])),
);

/** The enemy or character a stage file's object name spawns; undefined for any other actor. */
export function findActorByName(name: string): TwwActor | undefined {
    const proc = BY_NAME.get(name);
    return proc === undefined ? undefined : TWW_ACTORS.get(proc);
}
