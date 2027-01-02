/*! Derived from projectPiki/pikmin2 (CC0-1.0): the areas' numbers and folders (Stages, CourseInfo), the caves' ids (ogObjAnaDemo's list) and the colours' order (EPikiKind) */

/** The disc's build id: the US version. */
export const PIKMIN2_US_BUILD = 'GPVE01.00';

export interface Cave {
    readonly id: string;
    readonly name: string;
    /** the game's own four letters for it */
    readonly code: string;
    readonly treasures: number;
}

export interface Area {
    readonly id: string;
    readonly name: string;
    /** the game's own number of it */
    readonly course: number;
    /** the folder of its files, under user/Kando/map and user/Abe/map */
    readonly folder: string;
    /** in the game's own order, which its memory counts by */
    readonly caves: readonly Cave[];
    /** treasures above ground */
    readonly ground: number;
}

const cave = (code: string, id: string, name: string, treasures: number): Cave => ({ id, name, code, treasures });

export const AREAS: readonly Area[] = [
    {
        id: 'valley-of-repose',
        name: 'Valley of Repose',
        course: 0,
        folder: 'tutorial',
        caves: [cave('t_01', 'emergence-cave', 'Emergence Cave', 3), cave('t_02', 'subterranean-complex', 'Subterranean Complex', 16), cave('t_03', 'frontier-cavern', 'Frontier Cavern', 15)],
        ground: 7,
    },
    {
        id: 'awakening-wood',
        name: 'Awakening Wood',
        course: 1,
        folder: 'forest',
        caves: [cave('f_01', 'hole-of-beasts', 'Hole of Beasts', 6), cave('f_02', 'white-flower-garden', 'White Flower Garden', 7), cave('f_03', 'bulblax-kingdom', 'Bulblax Kingdom', 10), cave('f_04', 'snagret-hole', 'Snagret Hole', 15)],
        ground: 7,
    },
    {
        id: 'perplexing-pool',
        name: 'Perplexing Pool',
        course: 2,
        folder: 'yakushima',
        caves: [cave('y_01', 'citadel-of-spiders', 'Citadel of Spiders', 11), cave('y_02', 'gluttons-kitchen', 'Glutton’s Kitchen', 14), cave('y_03', 'shower-room', 'Shower Room', 14), cave('y_04', 'submerged-castle', 'Submerged Castle', 13)],
        ground: 7,
    },
    {
        id: 'wistful-wild',
        name: 'Wistful Wild',
        course: 3,
        folder: 'last',
        caves: [cave('l_01', 'cavern-of-chaos', 'Cavern of Chaos', 17), cave('l_02', 'hole-of-heroes', 'Hole of Heroes', 13), cave('l_03', 'dream-den', 'Dream Den', 21)],
        ground: 5,
    },
];

export const areaOfCourse = (course: number): Area | undefined => AREAS.find(a => a.course === course);

/** Every colour he can keep, in the game's own order; the first three have an Onion, the others live in the ship. */
export const COLOURS = ['blue', 'red', 'yellow', 'purple', 'white'] as const;
export type Colour = (typeof COLOURS)[number];
/** Bulbmin come after them in the game's lists: they are only met in caves, and never kept. */
export const BULBMIN = 5;
export const ONION_COLOURS: readonly Colour[] = ['blue', 'red', 'yellow'];
export type ShipColour = 'purple' | 'white';

/** An area is all one room. */
export const ONLY_ROOM = 0;
