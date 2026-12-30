/*! Derived from zeldaret/tww (CC0-1.0): where the Tingle Statues are saved (d_a_npc_tc.cpp's dComIfGs_isStageTbox(STAGE_DRC … STAGE_ET, 0xF); d_save.h's dSv_save_c stage numbers) */
import type { CollectibleSet } from '@mabelguide/sdk';
import { TINGLE_STATUE_REWARD, TINGLE_STATUE_RULE, TINGLE_STATUES } from './guide/tingle-statues.js';
import { chestPinId } from './pin-ids.js';
import { chestCollectedBy } from './save-flags.js';

/*
 * The five Tingle Statues. Each lies in a chest numbered 15 in its dungeon's save table, which is
 * all the game keeps of it (their item functions set nothing; Tingle counts them by those five
 * chest bits, d_a_npc_tc.cpp). So a statue reads taken from that chest's opened bit, the bit the
 * map's chests read (verified on screen, README), and its row points at the chest's pin. The
 * gated disc test holds that each dungeon's stage file puts its statue (TINGLE_STATUE_n) in chest
 * 15.
 */

export const TINGLE_STATUE_CHEST = 15;

/** Each statue's save table (dSv_save_c's STAGE_*), by its number. */
export const TINGLE_STATUE_TABLES: ReadonlyMap<number, number> = new Map([
    [1, 3 /* STAGE_DRC: Dragon Roost Cavern */],
    [2, 4 /* STAGE_FW: the Forbidden Woods */],
    [3, 5 /* STAGE_TOTG: the Tower of the Gods */],
    [4, 6 /* STAGE_ET: the Earth Temple */],
    [5, 7 /* STAGE_WT: the Wind Temple */],
]);

export function getTingleStatueTable(no: number): number {
    const table = TINGLE_STATUE_TABLES.get(no);
    if (table === undefined) throw new Error(`wind-waker: no Tingle Statue ${no}`);
    return table;
}

/** How many statues the chests' bits say are taken, from the `tbox` set (4 bytes a table). */
export function tingleStatuesTaken(tbox: readonly number[]): number {
    const TBOX_BYTES = 4;
    return TINGLE_STATUES.filter(s => {
        const byte = tbox[getTingleStatueTable(s.no) * TBOX_BYTES + (TINGLE_STATUE_CHEST >> 3)];
        if (byte === undefined) throw new Error('wind-waker: the chest set is shorter than its tables');
        return (byte & (1 << (TINGLE_STATUE_CHEST & 7))) !== 0;
    }).length;
}

export function tingleStatueChecklist(): CollectibleSet {
    return {
        id: 'tingle-statues',
        title: 'Tingle Statues',
        noun: 'Tingle Statue',
        icon: 'tingle-statue',
        counter: 'tingleStatues',
        entries: TINGLE_STATUES.map(s => ({
            id: s.id,
            name: s.name,
            locationName: s.dungeon,
            pinId: chestPinId(getTingleStatueTable(s.no), TINGLE_STATUE_CHEST),
            collectedBy: chestCollectedBy(getTingleStatueTable(s.no), TINGLE_STATUE_CHEST),
            where: `${s.where} ${TINGLE_STATUE_RULE}`,
            reward: [...TINGLE_STATUE_REWARD],
            needItems: [...s.needItems],
            icon: 'tingle-statue',
        })),
    };
}
