/*! Derived from doldecomp/sms (CC0-1.0): what each of the save's flags stands for and which Shine Sprite opens what (include/System/FlagManagerFlags.hpp, src/System/MarDirectorSetupObjects.cpp, MarDirectorDirect.cpp) */
import type { Condition } from '@mabelguide/sdk';
import { flagSet, NOZZLE, nozzleFlag, visitedFlag, YOSHI } from '../flags.js';
import { shineOf } from '../shines.js';
import { AREA } from '../stages.js';

/* What the guide asks of the save: a Shine Sprite held, a place been to, a step of the plaza's story done. */

export const shine = (no: number): Condition => flagSet(no);
export const beenTo = (area: number): Condition => flagSet(visitedFlag(area));

const LAST_EPISODE = 8;
/** An episode can be chosen once the one before it has given its Shine Sprite. A later one's says so as well: a course gives them in this order, and no single mark is trusted alone. */
export function episodeOpen(course: number, area: number, episode: number): Condition {
    const from = Math.max(1, episode - 1);
    const won = Array.from({ length: LAST_EPISODE - from + 1 }, (_, i) => shine(shineOf(course, from + i)));
    return { any: [...(episode === 1 ? [beenTo(area)] : []), ...won] };
}

const PLAZA_STEP = { squareCleaned: 0x384, firstChase: 0x385, boathouseCleaned: 0x386, lighthouseCleaned: 0x387 } as const;
export const squareCleaned = flagSet(PLAZA_STEP.squareCleaned);
export const firstChaseWon = flagSet(PLAZA_STEP.firstChase);
export const boathouseCleaned = flagSet(PLAZA_STEP.boathouseCleaned);
export const lighthouseCleaned = flagSet(PLAZA_STEP.lighthouseCleaned);
export const yoshiFound = flagSet(YOSHI);
export const plazaTurbo = flagSet(nozzleFlag(AREA.plaza, NOZZLE.turbo));
export const plazaRocket = flagSet(nozzleFlag(AREA.plaza, NOZZLE.rocket));


/*
 * When a thing has been told or can be had, for what hangs on a step of the plaza's: its own mark, or
 * any that only comes later. The game can take a mark back, and no page may close over that.
 */
const COURSE_AREAS: readonly number[] = [AREA.bianco, AREA.ricco, AREA.gelato, AREA.pinna, AREA.sirena, AREA.noki, AREA.pianta];
const A_COURSE = 10;
const LAST_CHASE = 7;
/** What the last fight gives. */
export const LAST_SHINE = 0x77;
const courseShines = (course: number): Condition[] => Array.from({ length: A_COURSE }, (_, i) => shine(course * A_COURSE + i));
/** He has set foot in an area: its own mark, a Shine Sprite had there, or for the plaza any other area. */
export function sinceIn(area: number): Condition {
    const course = COURSE_AREAS.indexOf(area);
    if (course >= 0) return { any: [beenTo(area), ...courseShines(course)] };
    return { any: [beenTo(area), ...(area === AREA.corona ? [shine(LAST_SHINE)] : COURSE_AREAS.map(beenTo))] };
}
export const sinceChase: Condition = { any: [firstChaseWon, ...COURSE_AREAS.map(beenTo)] };
export const sinceSquare: Condition = { any: [squareCleaned, firstChaseWon, ...COURSE_AREAS.map(beenTo)] };
export const sinceLighthouse: Condition = { any: [lighthouseCleaned, sinceIn(AREA.gelato)] };
export const sinceBoathouse: Condition = { any: [boathouseCleaned, sinceIn(AREA.ricco)] };
/* the next courses of the story can't be entered, or not got far in, without him */
export const sinceYoshi: Condition = { any: [yoshiFound, sinceIn(AREA.sirena)] };
export const sinceEverySeventh: Condition = { any: [{ all: COURSE_AREAS.map((_, course) => shine(shineOf(course, LAST_CHASE))) }, sinceIn(AREA.corona)] };

export const shinesHeld = (least: number): Condition => ({ counter: 'shines', gte: least });

/* this episode of the harbor is the first that asks for it */
const ROCKET_FIRST_ASKED = 3;
/** The save allows it somewhere, so a box of it has turned solid for this player, or the story asks for it. */
export const nozzleMet = (nozzle: keyof typeof NOZZLE): Condition => ({
    any: [...Object.values(AREA).filter(a => a !== AREA.airstrip).map(a => flagSet(nozzleFlag(a, NOZZLE[nozzle]))), ...(nozzle === 'rocket' ? [episodeOpen(COURSE_AREAS.indexOf(AREA.ricco), AREA.ricco, ROCKET_FIRST_ASKED)] : [])],
});

/* the courses he races in, by the game's own count of them, and the episode of each */
const [GELATO, NOKI, PIANTA] = [2, 5, 6];
/** He who races Mario has shown himself. */
export const RACED: Condition = { any: [episodeOpen(GELATO, AREA.gelato, 5), episodeOpen(NOKI, AREA.noki, 5), episodeOpen(PIANTA, AREA.pianta, 2)] };
