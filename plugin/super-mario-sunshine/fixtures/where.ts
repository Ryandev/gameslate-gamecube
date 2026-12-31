/*! Derived from doldecomp/sms (CC0-1.0): which scene of the plaza and of an inside the game opens (decideNextScenario and TMarDirector::moveStage, src/System/MarDirectorDirect.cpp) */
import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { beenTo, boathouseCleaned, lighthouseCleaned, squareCleaned, firstChaseWon, shine } from '../guide/conditions.js';
import { COURSES } from '../guide/courses.js';
import { shineOf } from '../shines.js';
import { AREA, findPlace, PLACES } from '../stages.js';

/* Where the game itself is while a step is Next, worked out apart from the guide, which only says so. */

/** A place, in one of the scenes the game has for it. */
export interface Where {
    readonly place: string;
    readonly scene: number;
}

const PLAZA_STAGE = 1;
const CHASE = 7;
const BOAT_SHINES = 10;
const met = (c: Condition, s: GameState): boolean => evaluate(c, s) === 'met';
const at = (stage: number, scene: number): Where => ({ place: findPlace(stage, scene)?.id ?? `stage ${stage}`, scene });

/** The plaza's scenes a save can have: one, but for the visit whose film turns it into the next. */
function plazaScenes(s: GameState): readonly number[] {
    if (met(beenTo(AREA.corona), s)) return [2];
    if (COURSES.every(c => met(shine(shineOf(c.course, CHASE)), s))) return [9];
    if (met(boathouseCleaned, s) && met(lighthouseCleaned, s)) return (s.counters?.['shines'] ?? 0) >= BOAT_SHINES ? [7, 8] : [6];
    if (met(firstChaseWon, s)) return [5];
    return [met(squareCleaned, s) ? 1 : 0];
}

/** Where an episode is played, from 1: the course and the insides it opens, or the one it goes straight into. */
export function whereEpisode(course: string, episode: number): Where[] {
    const scene = episode - 1;
    /* this one opens on a film in the bay, whose script goes on into the bottle */
    if (course === 'noki-bay' && episode === 3) return [at(44, 0)];
    const area = PLACES.find(p => p.id === course)?.area;
    const insides = PLACES.filter(p => p.area === area).flatMap(p => (p.playedIn ?? []).flatMap((on, i) => (on.includes(scene) ? [{ place: p.id, scene: i }] : [])));
    return [{ place: course, scene }, ...insides];
}

/** Where the game can be while a step of the guide is Next in this save. */
export function whereNext(step: string, s: GameState): Where[] {
    if (step === 'airstrip') return [at(0, 0)];
    if (step === 'finish') return [at(52, 0), at(60, 0)];
    const [, course, episode] = /^(.+)-(\d)$/.exec(step) ?? [];
    return course && episode ? whereEpisode(course, Number(episode)) : plazaScenes(s).map(scene => at(PLAZA_STAGE, scene));
}
