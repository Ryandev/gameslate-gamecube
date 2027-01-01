/*! Derived from doldecomp/sms (CC0-1.0): the game's stage numbers and which area each counts for (src/System/StageUtil.cpp), how a way names where it leads (TMarDirector::setNextStage) and which scene of an inside each episode opens (src/System/MarDirectorDirect.cpp) */
import { guard } from '@mabelguide/sdk';

/*
 * The game's stages. A stage has a number and, for each of its episodes, a file: which one, the
 * player's disc says (tools/scene.ts). The same two numbers in memory say where the player is.
 */

export const SUNSHINE_US_BUILD = 'GMSE01.00';
/** Where he is while no game is played. */
export const SUNSHINE_MENUS_ID = 'menus';

/** The ten areas the save keeps a "been here" flag for; blue coins are counted by the same number. */
export const AREA = { airstrip: 0, plaza: 1, bianco: 2, ricco: 3, gelato: 4, pinna: 5, sirena: 6, pianta: 7, noki: 8, corona: 9 } as const;

export interface Place {
    readonly id: string;
    readonly name: string;
    readonly area: number;
    readonly stage: number;
    /** the numbers it is under, where the stage is another place in the rest, or a film */
    readonly only?: (episode: number) => boolean;
    /** the player chooses its episode, and the stage counts them as the course does */
    readonly chosen?: true;
    /** an inside numbers its own scenes: the course's episodes each is for, from 0 */
    readonly playedIn?: readonly (readonly number[])[];
    /** the episode whose looks the Map draws: the place as it is once its trouble is over */
    readonly drawn: number;
    /** a fight, or what the story keeps to its end: its name waits */
    readonly secret?: boolean;
    /** a small place on its own: the page shows all of it */
    readonly small?: boolean;
    /** how far past what it holds the page goes, where the usual margin cuts the place */
    readonly margin?: number;
}

/* the plaza's one episode under water: a drawing of its own, as the whole place stands lower there */
const FLOODED = 9;
const LAST = 7;

const course = (area: number, name: string, stage: number, n: number, id: string): Place => ({ id: `${id}-secret-${n}`, name: `${name}: secret course ${n}`, area, stage, drawn: 0, small: true });
const fight = (area: number, name: string, stage: number, id: string): Place => ({ id: `${id}-arena`, name: `${name}: the arena`, area, stage, drawn: 0, secret: true, small: true });

export const PLACES: readonly Place[] = [
    { id: 'delfino-airstrip', name: 'Delfino Airstrip', area: AREA.airstrip, stage: 0, drawn: 1, margin: 4500 },
    { id: 'delfino-plaza', name: 'Delfino Plaza', area: AREA.plaza, stage: 1, only: e => e !== FLOODED, drawn: 8 },
    { id: 'delfino-plaza-flooded', name: 'Delfino Plaza, under water', area: AREA.plaza, stage: 1, only: e => e === FLOODED, drawn: FLOODED, secret: true },
    { id: 'bianco-hills', name: 'Bianco Hills', area: AREA.bianco, stage: 2, chosen: true, drawn: 5 },
    { id: 'ricco-harbor', name: 'Ricco Harbor', area: AREA.ricco, stage: 3, chosen: true, drawn: LAST },
    { id: 'gelato-beach', name: 'Gelato Beach', area: AREA.gelato, stage: 4, chosen: true, drawn: LAST },
    { id: 'pinna-beach', name: 'Pinna Beach', area: AREA.pinna, stage: 5, chosen: true, drawn: LAST },
    { id: 'pinna-park', name: 'Pinna Park', area: AREA.pinna, stage: 13, only: e => e <= LAST, playedIn: [[0], [2], [4], [5], [6], [7], [0], [0]], drawn: LAST },
    { id: 'sirena-beach', name: 'Sirena Beach', area: AREA.sirena, stage: 6, chosen: true, drawn: LAST },
    { id: 'hotel-delfino', name: 'Hotel Delfino', area: AREA.sirena, stage: 7, playedIn: [[1], [2], [3, 4], [6], [7]], drawn: 4 },
    { id: 'casino-delfino', name: 'Casino Delfino', area: AREA.sirena, stage: 14, playedIn: [[3], [4]], drawn: 1 },
    { id: 'pianta-village', name: 'Pianta Village', area: AREA.pianta, stage: 8, chosen: true, drawn: LAST },
    { id: 'noki-bay', name: 'Noki Bay', area: AREA.noki, stage: 9, chosen: true, drawn: LAST },
    { id: 'noki-depths', name: 'Noki Bay: the depths', area: AREA.noki, stage: 16, drawn: 0 },
    { id: 'corona-mountain', name: 'Corona Mountain', area: AREA.corona, stage: 52, drawn: 0, secret: true },
    { ...course(AREA.airstrip, 'Delfino Airstrip', 20, 1, 'airstrip'), small: false, margin: 2500 },
    course(AREA.plaza, 'Delfino Plaza', 21, 1, 'plaza'),
    course(AREA.plaza, 'Delfino Plaza', 22, 2, 'plaza'),
    course(AREA.plaza, 'Delfino Plaza', 23, 3, 'plaza'),
    course(AREA.plaza, 'Delfino Plaza', 24, 4, 'plaza'),
    course(AREA.plaza, 'Delfino Plaza', 29, 5, 'plaza'),
    course(AREA.bianco, 'Bianco Hills', 46, 1, 'bianco'),
    course(AREA.bianco, 'Bianco Hills', 47, 2, 'bianco'),
    course(AREA.ricco, 'Ricco Harbor', 30, 1, 'ricco'),
    course(AREA.ricco, 'Ricco Harbor', 48, 2, 'ricco'),
    course(AREA.gelato, 'Gelato Beach', 32, 1, 'gelato'),
    course(AREA.gelato, 'Gelato Beach', 33, 2, 'gelato'),
    course(AREA.pinna, 'Pinna Park', 50, 1, 'pinna'),
    course(AREA.pinna, 'Pinna Park', 41, 2, 'pinna'),
    course(AREA.sirena, 'Sirena Beach', 51, 1, 'sirena'),
    course(AREA.sirena, 'Sirena Beach', 40, 2, 'sirena'),
    course(AREA.pianta, 'Pianta Village', 42, 1, 'pianta'),
    course(AREA.noki, 'Noki Bay', 31, 1, 'noki'),
    course(AREA.noki, 'Noki Bay', 44, 2, 'noki'),
    fight(AREA.bianco, 'Bianco Hills', 55, 'bianco'),
    fight(AREA.ricco, 'Ricco Harbor', 59, 'ricco'),
    fight(AREA.pinna, 'Pinna Park', 58, 'pinna'),
    fight(AREA.sirena, 'Hotel Delfino', 56, 'sirena'),
    fight(AREA.noki, 'Noki Bay', 57, 'noki'),
    fight(AREA.corona, 'Corona Mountain', 60, 'corona'),
];

/** The course's episodes a scene is played in, from 0; undefined where the player chooses none: the plaza's own steps, a secret course. */
export function episodesOf(place: Place, scene: number): readonly number[] | undefined {
    if (place.playedIn) return place.playedIn[scene];
    return place.chosen ? [scene] : undefined;
}

/** Whether it is where its area is first walked into, so the save's "been here" flag is about it. */
export const isWayIn = (place: Place): boolean => PLACES.find(p => p.area === place.area) === place;

const isPlayed = (p: Place, episode: number): boolean => p.only?.(episode) ?? true;
/** The episodes a place is, of all the stage has. */
export const episodesIn = (place: Place, stageHas: number): number[] => Array.from({ length: stageHas }, (_, e) => e).filter(e => isPlayed(place, e));

/** The place a stage and episode are; undefined for the menus and the stages no game reaches. */
export const findPlace = (stage: number, episode: number): Place | undefined => PLACES.find(p => p.stage === stage && isPlayed(p, episode));

/** Where a way leads: a stage alone, or one more than it and an episode in the low byte. */
export function placeOfWay(to: number): Place | undefined {
    const EPISODE_GIVEN = 0x100;
    guard(to >= 0 && to <= 0xffff, () => `a way leads to ${to}`);
    const stage = to >= EPISODE_GIVEN ? (to >> 8) - 1 : to;
    return PLACES.find(p => p.stage === stage);
}
