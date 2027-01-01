import { getRoom, ROOMS } from '../rooms.js';

/*
 * The places on the painted map of the game's own journal: what each is called, the room a tap opens, and the
 * rooms it stands for. Where each lies on it, and from when it is shown, is the disc's (tools/world-map.ts).
 */
export const WORLD_MAP = 'world-map';

export interface WorldPlace {
    /** the journal's own word for it */
    readonly area: string;
    readonly label: string;
    readonly opens: string;
    readonly rooms: readonly string[];
}

/* a tap opens the first room of a place, or the one he comes to first */
const OPENS: readonly (readonly [string, string])[] = [
    ['gor', 'gor_01'], ['tik', 'tik_01'], ['hei', 'hei_00'], ['nok', 'nok_00'], ['gon', 'gon_00'], ['win', 'win_00'], ['mri', 'mri_00'], ['hou', 'win_04'], ['tou', 'tou_01'],
    ['usu', 'usu_00'], ['gra', 'gra_00'], ['jin', 'jin_00'], ['muj', 'muj_00'], ['dou', 'dou_00'], ['eki', 'eki_00'], ['pik', 'pik_00'], ['sin', 'pik_02'], ['bom', 'bom_00'],
    ['moo', 'moo_00'], ['aji', 'aji_00'], ['las', 'las_00'],
];
/* two that are part of another area to the disc's files */
const NAMED: Readonly<Record<string, string>> = { hou: 'House in the woods', sin: 'Poshley Sanctum' };

/* rooms the journal counts to another place than their files' */
const MOVED: Readonly<Record<string, string>> = {
    pik_02: 'sin', pik_03: 'sin', win_04: 'hou', win_05: 'hou', hom_00: 'eki', gra_06: 'jin', muj_10: 'dou', muj_11: 'dou', muj_12: 'dou',
    jon_00: 'tik', jon_01: 'tik', jon_02: 'tik', jon_03: 'tik', jon_04: 'tik', jon_05: 'tik', jon_06: 'tik', yuu_00: 'gor', yuu_01: 'gor', yuu_02: 'gor', yuu_03: 'gor',
};
const areaOf = (room: string): string => MOVED[room] ?? room.slice(0, room.indexOf('_'));

export const WORLD_PLACES: readonly WorldPlace[] = OPENS.map(([area, opens]) => ({
    area,
    label: NAMED[area] ?? getRoom(opens).name.split(':')[0] ?? '',
    opens,
    rooms: ROOMS.map(r => r.id).filter(id => areaOf(id) === area && id !== opens),
}));

/** What the painter adds to the map from chapter to chapter: the place, and the number of the picture it is first on. */
export const PAINTED_LATER: readonly (readonly [string, number])[] = [
    ['gon', 1], ['mri', 2], ['tou', 3], ['jin', 4], ['dou', 5], ['sin', 6], ['aji', 7],
];
export const worldPin = (area: string): string => `world_${area}`;
export const worldIcon = (area: string): string => `world-${area}`;
