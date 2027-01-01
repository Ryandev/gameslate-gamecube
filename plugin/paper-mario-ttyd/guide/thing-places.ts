/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): what each counter sells (rels/, goods_list; src/event/evt_badgeshop.c) and the flag of each thing that lies in a room (rels/) */
import { ROOMS } from '../rooms.js';
import { REACHED_AT } from './reached.js';
import { STAR_TAKEN } from './story.js';

/*
 * Where a thing is had: what the counters sell, and the pins of the rooms it lies in, by the game's own numbers.
 * Each source says from which step of the story it may be told.
 */

export interface PinAt {
    readonly locationId: string;
    readonly pinId: string;
    /** the flag that says it was taken; a counter has none */
    readonly flag?: number;
}

export interface Source {
    readonly at: number;
    /** a whole sentence, or a place that is joined with the others of its kind: where it is sold, where it lies */
    readonly told?: string;
    readonly sold?: string;
    readonly lies?: string;
    readonly pin?: PinAt;
}

interface Counter {
    readonly at: number;
    readonly where: string;
    readonly room: string;
    readonly pinId?: string;
    readonly stock: readonly number[];
}

const SHOP_PIN = 'shop_0';
export const COUNTERS: readonly Counter[] = [
    { at: 7, where: 'in Rogueport’s main square', room: 'gor_01', pinId: SHOP_PIN, stock: [148, 154, 153, 132, 138, 162] },
    { at: 26, where: 'in Petalburg', room: 'nok_00', pinId: SHOP_PIN, stock: [132, 139, 143, 147, 154, 148] },
    { at: 98, where: 'in the Great Tree', room: 'mri_07', pinId: SHOP_PIN, stock: [144, 131, 163, 146, 154, 148] },
    { at: 122, where: 'on Rogueport’s west side', room: 'gor_03', pinId: SHOP_PIN, stock: [149, 135, 152, 151, 141, 128] },
    { at: 127, where: 'in Glitzville', room: 'tou_01', pinId: SHOP_PIN, stock: [133, 128, 142, 136, 161, 149] },
    { at: 178, where: 'in the street under Rogueport', room: 'tik_00', pinId: SHOP_PIN, stock: [157, 158, 150, 156] },
    { at: 185, where: 'in Twilight Town', room: 'usu_01', pinId: SHOP_PIN, stock: [129, 177, 140, 155, 149, 151] },
    { at: 233, where: 'on Keelhaul Key', room: 'muj_01', pinId: SHOP_PIN, stock: [131, 132, 138, 162, 154, 149] },
    { at: 283, where: 'on the Excess Express', room: 'rsh_03', stock: [129, 163, 134, 153, 155, 149] },
    { at: 354, where: 'in Fahr Outpost', room: 'bom_02', pinId: SHOP_PIN, stock: [130, 131, 137, 140, 155, 149] },
];

interface Stall {
    readonly at: number;
    readonly told: string;
    readonly stock: readonly number[];
}
const HOWZ = 'On the shelf of the badge shop in Rogueport’s main square, now and then.';
/* the badge shop has more after each star; the two traders and the parlor change what is out */
const STALLS: readonly Stall[] = [
    { at: 9, told: HOWZ, stock: [250, 240, 324, 325, 297, 272, 273, 294, 258] },
    { at: STAR_TAKEN.diamond, told: HOWZ, stock: [299, 300, 245] },
    { at: STAR_TAKEN.emerald, told: HOWZ, stock: [321, 302, 268] },
    { at: STAR_TAKEN.gold, told: HOWZ, stock: [244, 253, 269] },
    { at: STAR_TAKEN.ruby, told: HOWZ, stock: [246, 251, 276] },
    { at: STAR_TAKEN.sapphire, told: HOWZ, stock: [259, 277, 252] },
    { at: STAR_TAKEN.garnet, told: HOWZ, stock: [319] },
    { at: 13, told: 'Dazzle, under Rogueport, trades it for Star Pieces.', stock: [318, 320, 301, 292, 294, 293, 314, 311, 312, 309, 308, 281, 282, 260, 261] },
    { at: STAR_TAKEN.diamond, told: 'Charlieton, in Rogueport’s main square, has it out now and then.', stock: [130, 133, 134, 136, 140, 150, 156, 152, 288, 289, 290, 317, 323, 266, 310, 328] },
    { at: 122, told: 'A prize of the Pianta Parlor on Rogueport’s west side.', stock: [149, 172, 258, 305] },
    { at: 122, told: 'A prize of the Pianta Parlor on Rogueport’s west side, for whoever has one of its cards.', stock: [155, 240, 278, 280, 247, 279, 241, 249, 268, 243, 269, 248, 313, 150, 156] },
];

/* the chests of the pit, one to every ten floors; the fifth holds the sack */
const PIT_OPENS = 178;
const PIT_CHESTS = [245, 252, 287, 306, undefined, 254, 255, 322, 303, 291];
/* whatever has a dish's number comes out of the cook's pot */
const DISHES = { from: 179, to: 235, at: 122 } as const;
const BY_HAND: readonly Stall[] = [
    { at: 25, told: 'In the field with the long pipe in Petal Meadows: hammer the nearer of the two blue stumps with eyes, at the right end, ten times.', stock: [175] },
    { at: 27, told: 'In one of the bushes in the east of Petalburg, another one each visit.', stock: [174] },
    { at: 89, told: 'Petuni, in the Great Tree, gives you one on each visit if you answer her four questions: first, second, second, first.', stock: [168] },
    { at: 128, told: 'The stand in Glitzville sells it for 10 coins.', stock: [159] },
    { at: 195, told: 'In a tree beside Creepy Steeple: hammer it.', stock: [169] },
    { at: 213, told: 'From the fight in the entrance hall of Creepy Steeple.', stock: [326] },
    { at: 232, told: 'Hit the blue creature on the landing place of Keelhaul Key: it leaves one each time, eight in all.', stock: [165] },
    { at: 234, told: 'In a tree in Keelhaul Key’s jungle: hammer it.', stock: [166, 170] },
    { at: 335, told: 'The souvenir shop in Poshley Heights sells it.', stock: [171] },
    { at: 361, told: 'A prize of the crane game in the X-Naut Fortress.', stock: [285, 286] },
];

/** What lies in a room: the thing's number, the room, its pin there and the flag that says it was taken. */
export const LYING: readonly (readonly [number, string, string, number])[] = [
    [7, 'mri_10', 'chest_0', 2854], [8, 'eki_05', 'chest_0', 3728], [11, 'gor_01', 'chest_0', 1195], [15, 'gon_12', 'chest_0', 1507], [16, 'mri_04', 'item_0', 2839],
    [17, 'mri_09', 'chest_0', 2852], [20, 'dou_04', 'item_0', 2977], [28, 'aji_02', 'chest_0', 4176], [32, 'aji_05', 'chest_0', 4178], [32, 'aji_12', 'chest_0', 4179],
    [36, 'dou_07', 'item_1', 2987], [36, 'gon_07', 'chest_0', 1494], [36, 'tik_04', 'item_0', 1337], [37, 'las_26', 'chest_0', 4361], [48, 'las_11', 'chest_0', 4362],
    [48, 'las_12', 'chest_0', 4363], [48, 'las_13', 'chest_0', 4364], [48, 'las_14', 'chest_0', 4365], [48, 'las_15', 'chest_0', 4366], [48, 'las_16', 'chest_0', 4367],
    [48, 'las_17', 'chest_0', 4368], [48, 'las_18', 'chest_0', 4369], [48, 'las_24', 'chest_0', 4370], [60, 'jin_05', 'chest_0', 2235], [63, 'win_00', 'item_0', 2675],
    [72, 'dou_02', 'item_0', 2975], [73, 'muj_05', 'item_0', 3143], [108, 'gon_13', 'chest_0', 1510], [129, 'eki_03', 'brick_0', 3754], [129, 'las_19', 'block_0', 4387],
    [129, 'mri_05', 'item_0', 2844], [129, 'muj_03', 'block_0', 3147], [130, 'las_02', 'block_0', 4371], [130, 'las_25', 'item_1', 4392], [131, 'tou_08', 'item_0', 2524],
    [132, 'hei_01', 'block_0', 1785], [132, 'hei_06', 'block_0', 1795], [132, 'tik_15', 'block_1', 1363], [133, 'gra_03', 'block_0', 2084], [134, 'las_04', 'brick_0', 4384],
    [134, 'usu_01', 'item_2', 1936], [135, 'moo_01', 'item_0', 4036], [135, 'win_03', 'item_0', 2679], [136, 'las_20', 'block_0', 4388], [137, 'dou_00', 'item_0', 2990],
    [137, 'moo_06', 'item_0', 4038], [138, 'aji_05', 'block_0', 4212], [138, 'win_00', 'item_2', 2685], [139, 'hei_02', 'block_0', 1787], [139, 'hei_04', 'item_0', 1801],
    [140, 'las_01', 'item_0', 4383], [140, 'moo_00', 'item_0', 4035], [141, 'mri_16', 'item_0', 2869], [142, 'moo_02', 'item_1', 4037], [142, 'mri_02', 'item_0', 2831],
    [142, 'mri_20', 'item_0', 2875], [143, 'moo_07', 'item_0', 4039], [143, 'muj_02', 'block_1', 3150], [144, 'aji_12', 'block_0', 4214], [146, 'muj_03', 'item_1', 3155],
    [147, 'jin_08', 'chest_1', 2240], [148, 'gon_12', 'chest_1', 1508], [148, 'hei_00', 'block_0', 1780], [148, 'hei_00', 'item_1', 1778], [148, 'mri_13', 'item_0', 2862],
    [148, 'tik_15', 'block_0', 1362], [149, 'aji_02', 'block_0', 4211], [149, 'gra_01', 'brick_0', 2087], [150, 'aji_13', 'item_0', 4215], [150, 'las_06', 'block_0', 4372],
    [150, 'las_26', 'block_0', 4385], [150, 'las_30', 'chest_0', 4393], [150, 'mri_04', 'chest_0', 2837], [151, 'gon_08', 'item_0', 1505], [151, 'las_20', 'block_1', 4389],
    [151, 'las_22', 'block_0', 4378], [151, 'las_25', 'item_0', 4379], [151, 'usu_01', 'item_1', 1935], [154, 'gon_12', 'chest_2', 1509], [154, 'win_00', 'item_1', 2676],
    [156, 'las_07', 'block_0', 4374], [156, 'las_26', 'block_1', 4386], [156, 'las_30', 'chest_1', 4394], [156, 'muj_03', 'brick_0', 3153], [156, 'usu_01', 'item_3', 1937],
    [157, 'tik_18', 'block_0', 1365], [158, 'tik_18', 'block_1', 1366], [161, 'las_24', 'brick_0', 4391], [163, 'hei_01', 'item_1', 1784], [164, 'bom_02', 'item_1', 3892],
    [164, 'hei_06', 'item_0', 1806], [164, 'muj_04', 'item_1', 3158], [164, 'pik_04', 'item_1', 3279], [164, 'tou_01', 'item_4', 2533], [164, 'usu_01', 'item_4', 1939],
    [164, 'win_01', 'item_0', 2687], [170, 'muj_02', 'item_0', 3152], [173, 'tou_01', 'item_5', 2528], [174, 'nok_01', 'item_1', 1629], [177, 'muj_05', 'item_2', 3157],
    [183, 'gor_01', 'item_4', 1202], [201, 'bom_02', 'item_2', 3890], [214, 'pik_01', 'item_0', 3278], [217, 'usu_01', 'item_5', 1938], [219, 'dou_04', 'item_2', 2991],
    [241, 'hei_10', 'block_0', 1796], [242, 'gon_02', 'block_0', 1502], [243, 'jin_10', 'block_0', 2241], [244, 'mri_16', 'chest_0', 2885], [246, 'tik_00', 'chest_0', 1354],
    [248, 'win_02', 'block_0', 2677], [249, 'gra_04', 'block_0', 2086], [251, 'muj_02', 'block_0', 3146], [253, 'jin_05', 'chest_1', 2237], [254, 'gor_02', 'chest_0', 1248],
    [255, 'bom_00', 'brick_0', 3891], [256, 'mri_09', 'item_0', 2853], [257, 'tou_06', 'item_1', 2523], [259, 'win_05', 'chest_0', 2684], [260, 'jin_08', 'chest_0', 2239],
    [261, 'tou_01', 'chest_0', 2519], [262, 'eki_04', 'item_0', 3747], [263, 'las_07', 'block_1', 4376], [264, 'las_03', 'block_0', 4375], [267, 'nok_01', 'item_0', 1628],
    [270, 'dou_07', 'item_0', 2985], [271, 'win_02', 'brick_0', 2683], [272, 'tou_04', 'item_0', 2520], [273, 'gon_05', 'item_1', 1503], [274, 'tik_20', 'item_0', 1367],
    [274, 'usu_01', 'chest_0', 1934], [275, 'dou_05', 'chest_0', 2986], [275, 'tik_01', 'chest_0', 1355], [276, 'tik_03', 'item_0', 1356], [277, 'mri_06', 'block_0', 2845],
    [278, 'eki_03', 'item_0', 3746], [278, 'gon_01', 'item_0', 1501], [279, 'bom_04', 'block_0', 3887], [279, 'tou_06', 'item_0', 2521], [280, 'mri_00', 'item_0', 2825],
    [280, 'tik_17', 'chest_0', 1364], [281, 'jin_06', 'chest_0', 2238], [282, 'tik_07', 'chest_0', 1359], [283, 'muj_04', 'item_0', 3148], [284, 'tik_21', 'chest_0', 1368],
    [292, 'hei_13', 'item_0', 1798], [293, 'tik_04', 'chest_0', 1357], [295, 'gor_00', 'chest_0', 1247], [296, 'pik_00', 'chest_0', 3276], [299, 'hei_13', 'block_0', 1797],
    [300, 'eki_00', 'item_0', 3745], [301, 'tik_04', 'brick_0', 1358], [315, 'gon_06', 'item_0', 1504], [316, 'gor_01', 'item_3', 1201], [327, 'pik_03', 'item_0', 3277],
];

/** What some foe or other leaves behind, as an ordinary fight draws it. */
export const DROPPED: ReadonlySet<number> = new Set([
    128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158,
    161, 162, 163, 177, 240, 241, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 256, 257, 258, 259, 260, 261, 262, 263, 264, 266, 267, 268, 269,
    270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 289, 290, 292, 293, 294, 296, 297, 299, 300, 301, 302, 303, 305, 306, 311, 312, 313,
    314,
]);

/* rooms no step of the story is set in: told once the way to them is */
const SIDE_ROOMS: ReadonlyMap<string, number> = new Map([['gon_13', 53], ['jin_05', 208], ['moo_01', 358], ['moo_06', 359], ['moo_07', 359], ['tik_17', 178], ['tik_18', 178], ['tik_20', 178], ['tik_21', 178]]);
const INSIDE: Readonly<Record<string, string>> = { chest: ' (a chest)', block: ' (a block)', brick: ' (a brick)' };

/** From when a room may be spoken of. */
export function toldOf(room: string): number {
    const at = REACHED_AT.get(room) ?? SIDE_ROOMS.get(room);
    if (at === undefined) throw new RangeError(`nothing says when ${room} may be told of`);
    return at;
}

const roomName = (room: string): string => (ROOMS.find(r => r.id === room)?.name ?? room).replace(': ', ', ');

/** Every source of a thing, by its number, in the order the story comes to them. */
export function sourcesOf(no: number): Source[] {
    const lying = LYING.filter(([thing]) => thing === no).map(([, room, pinId, flag]): Source => ({ at: toldOf(room), lies: `${roomName(room)}${INSIDE[pinId.slice(0, pinId.indexOf('_'))] ?? ''}`, pin: { locationId: room, pinId, flag } }));
    const sold = COUNTERS.filter(c => c.stock.includes(no)).map(({ at, where, room, pinId }): Source => ({ at, sold: where, ...(pinId === undefined ? {} : { pin: { locationId: room, pinId } }) }));
    const stalls = [...STALLS, ...BY_HAND].filter(s => s.stock.includes(no)).map(({ at, told }): Source => ({ at, told }));
    const tenth = PIT_CHESTS.indexOf(no) + 1;
    const pit = tenth > 0 ? [{ at: PIT_OPENS, told: `In a chest ${tenth * 10} floors down in the Pit of 100 Trials.` }] : [];
    const cooked = no >= DISHES.from && no <= DISHES.to ? [{ at: DISHES.at, told: 'Zess T. cooks it: what goes in is under Missions, Dishes.' }] : [];
    return [...lying, ...sold, ...stalls, ...pit, ...cooked].sort((a, b) => a.at - b.at);
}
