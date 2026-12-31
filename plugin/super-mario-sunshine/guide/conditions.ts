/*! Derived from doldecomp/sms (CC0-1.0): what each of the save's flags stands for and which Shine Sprite opens what (include/System/FlagManagerFlags.hpp, src/System/MarDirectorSetupObjects.cpp, MarDirectorDirect.cpp) */
import type { Condition } from '@mabelguide/sdk';
import { flagSet, NOZZLE, nozzleFlag, visitedFlag, YOSHI } from '../flags.js';
import { shineOf } from '../shines.js';
import { AREA } from '../stages.js';

/* What the guide asks of the save: a Shine Sprite held, a place been to, a step of the plaza's story done. */

export const shine = (no: number): Condition => flagSet(no);
export const beenTo = (area: number): Condition => flagSet(visitedFlag(area));

/** An episode can be chosen once the one before it has given its Shine Sprite. */
export const episodeOpen = (course: number, area: number, episode: number): Condition => (episode === 1 ? beenTo(area) : shine(shineOf(course, episode - 1)));

const PLAZA_STEP = { squareCleaned: 0x384, firstChase: 0x385, boathouseCleaned: 0x386, lighthouseCleaned: 0x387 } as const;
export const squareCleaned = flagSet(PLAZA_STEP.squareCleaned);
export const firstChaseWon = flagSet(PLAZA_STEP.firstChase);
export const boathouseCleaned = flagSet(PLAZA_STEP.boathouseCleaned);
export const lighthouseCleaned = flagSet(PLAZA_STEP.lighthouseCleaned);
export const yoshiFound = flagSet(YOSHI);
export const plazaTurbo = flagSet(nozzleFlag(AREA.plaza, NOZZLE.turbo));
export const plazaRocket = flagSet(nozzleFlag(AREA.plaza, NOZZLE.rocket));

export const shinesHeld = (least: number): Condition => ({ counter: 'shines', gte: least });

/** The save allows it somewhere, so a box of it has turned solid for this player. */
export const nozzleMet = (nozzle: keyof typeof NOZZLE): Condition => ({ any: Object.values(AREA).filter(a => a !== AREA.airstrip).map(a => flagSet(nozzleFlag(a, NOZZLE[nozzle]))) });
