import type { Condition } from '@mabelguide/sdk';
import { past } from './story.js';

/*
 * The rooms the story can't have come this far without: a save already under way shows them, though
 * the page never saw them entered. Each row is a step of the game's own counter and the rooms it is
 * set in, or that have to be crossed to get there. A room with a way round it, and one that is only
 * worth a look, is not here: it stays hidden until it is entered.
 */
const REACHED: readonly (readonly [number, string])[] = [
    [7, 'gor_00 gor_01'], [9, 'gor_02'], [12, 'tik_01'], [13, 'tik_15 tik_04'], [15, 'tik_19'], [16, 'tik_05'], [23, 'tik_02 hei_00'],
    [25, 'hei_13 hei_01'], [26, 'nok_00'], [27, 'nok_01'], [29, 'hei_02 hei_03'], [30, 'hei_04 hei_05'], [31, 'hei_06 hei_07'], [32, 'hei_08 hei_09 hei_10 hei_11 hei_12'],
    [35, 'gon_00 gon_01'], [38, 'gon_02 gon_03'], [40, 'gon_04'], [43, 'gon_05 gon_06 gon_07'], [50, 'gon_08 gon_12'], [53, 'gon_09'], [56, 'gon_10 gon_11'],
    [57, 'aji_16'], [58, 'aji_15'], [59, 'aji_01 aji_17'], [67, 'tik_03'], [71, 'win_06'], [74, 'win_00 win_01 mri_00'], [77, 'win_02 win_03 win_04 win_05'],
    [89, 'mri_01'], [91, 'mri_02 mri_03 mri_04 mri_20'], [97, 'mri_05 mri_06 mri_19'], [98, 'mri_08 mri_09'], [102, 'mri_11 mri_12 mri_17'], [105, 'mri_10'],
    [108, 'mri_13 mri_14 mri_16 mri_18'], [110, 'mri_15'], [116, 'kpa_02'],
    [122, 'gor_03'], [127, 'gor_04 tou_01'], [128, 'tou_02 tou_03'], [131, 'tou_04 tou_05'], [134, 'tou_10'], [138, 'tou_08'], [148, 'tou_06'], [156, 'tou_12'],
    [158, 'tou_07'], [160, 'tou_13'], [167, 'aji_09'], [168, 'aji_10'],
    [178, 'tik_00 tik_07 tik_08 usu_00'], [179, 'usu_01'], [184, 'gra_00 gra_01 gra_02'], [189, 'gra_03 gra_04'], [190, 'gra_05'], [193, 'gra_06'], [194, 'jin_00'],
    [195, 'jin_06'], [196, 'jin_07'], [200, 'jin_03 jin_04'], [208, 'jin_09 jin_10 jin_11'], [209, 'jin_08'], [217, 'kpa_03 kpa_04'],
    [232, 'muj_00'], [233, 'muj_01'], [234, 'muj_02 muj_03 muj_04'], [235, 'muj_05'], [243, 'dou_00'], [244, 'dou_01'], [245, 'dou_02 dou_03 dou_05 dou_12'],
    [246, 'dou_04 dou_06 dou_07 dou_08 dou_09 dou_13'], [249, 'dou_10'], [250, 'dou_11'], [251, 'muj_10'], [252, 'muj_11'], [253, 'muj_12'], [263, 'aji_06'], [264, 'aji_11'],
    [282, 'rsh_01 rsh_02'], [283, 'rsh_03 rsh_04'], [293, 'rsh_00'], [299, 'rsh_05'], [310, 'hom_00'], [313, 'eki_00 eki_01'], [314, 'eki_02'], [316, 'eki_03 eki_04'],
    [317, 'eki_05 eki_06'], [332, 'rsh_06'], [334, 'pik_00'], [335, 'pik_01 pik_04'], [336, 'pik_02'], [338, 'pik_03'], [343, 'kpa_05 kpa_06'],
    [352, 'bom_00'], [353, 'bom_01 bom_03 bom_04'], [354, 'bom_02'], [358, 'moo_00'], [359, 'moo_02'], [360, 'aji_19'], [361, 'aji_00'], [362, 'aji_02'], [366, 'aji_04'],
    [369, 'aji_05 aji_12 aji_18'], [370, 'aji_13'], [373, 'aji_14'], [377, 'aji_07'],
    [382, 'las_00'], [383, 'las_01 las_02 las_03 las_04 las_05'], [387, 'las_06 las_07 las_08 las_09'], [388, 'las_19 las_21 las_23 las_25 las_26'], [389, 'las_10'],
    [390, 'las_11 las_12 las_13 las_14 las_15 las_16 las_17 las_18'], [394, 'las_22'], [395, 'las_20'], [397, 'las_24'], [400, 'las_27 las_28'], [401, 'las_29 las_30'],
];

export const REACHED_AT: ReadonlyMap<string, number> = new Map(REACHED.flatMap(([step, rooms]) => rooms.split(' ').map(room => [room, step] as const)));

/** When a save shows that a room has been entered, for a room it can show that of. */
export function reachedWhen(room: string): Condition | undefined {
    const step = REACHED_AT.get(room);
    return step === undefined ? undefined : past(step);
}
