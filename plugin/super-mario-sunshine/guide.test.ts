import { evaluate, findNextStep, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { flagsOf, stateWith, steps, story } from './fixtures/story.js';
import { whereEpisode, whereNext } from './fixtures/where.js';
import { isTraded, SHINES, visitedFlag } from './flags.js';
import { FOUND } from './found.js';
import { COURSES } from './guide/courses.js';
import { missions, TRADES } from './guide/missions.js';
import { allChasesWon, walkthrough } from './guide/walkthrough.js';
import { catalogue } from './pack.js';
import { shineOf } from './shines.js';
import { AREA } from './stages.js';

const isShown = (when: Condition | undefined, state: GameState): boolean => when === undefined || evaluate(when, state) === 'met';

describe('the Shine Sprites the guide tells', () => {
    it('SUNSHINE-17: each of the 120 once, those for blue coins as one job', () => {
        const told = [...steps, ...missions].flatMap(t => flagsOf(t.done)).filter(no => no < SHINES).sort((a, b) => a - b);
        const all = Array.from({ length: SHINES }, (_, no) => no);
        expect(told).toEqual(all.filter(no => !isTraded(no)));
        expect(all.filter(isTraded)).toHaveLength(TRADES);
        expect(missions.filter(m => m.progress?.target === TRADES)).toHaveLength(1);
    });

    it('SUNSHINE-17: and each is counted in one place', () => {
        expect(FOUND.flatMap(f => f.shines).sort((a, b) => a - b)).toEqual(Array.from({ length: SHINES }, (_, no) => no));
    });
});

describe('Next', () => {
    it('SUNSHINE-18: goes one step at a time to the end, never back', () => {
        expect(story.map(({ state }) => findNextStep(walkthrough, state, {})?.step.id)).toEqual(steps.map(s => s.id));
        expect(findNextStep(walkthrough, stateWith([visitedFlag(AREA.plaza), ...steps.flatMap(s => flagsOf(s.done))]), {})).toBeNull();
    });

    it.each(story.map(s => [s.step.id, s] as const))('SUNSHINE-23: %s names a place the game is in while it is Next', (id, { step, state }) => {
        expect(whereNext(id, state).map(w => w.place)).toContain(step.locationId);
    });

    it.each(COURSES.flatMap(c => [...c.episodes.map((e, i) => ({ ...e, episode: i + 1 })), ...c.extras].map(e => [c.id, e.episode, e.spot?.[0] ?? c.id] as const)))('SUNSHINE-23: %s, episode %i, is told at %s', (course, episode, place) => {
        expect(whereEpisode(course, episode).map(w => w.place)).toContain(place);
    });

    it('SUNSHINE-18: an episode won ahead of the guide’s order is not asked for', () => {
        const ahead = [visitedFlag(AREA.plaza), ...steps.slice(0, 5).flatMap(s => flagsOf(s.done)), visitedFlag(AREA.bianco)];
        expect(findNextStep(walkthrough, stateWith([...ahead, shineOf(0, 1), shineOf(1, 1)]), {})?.step.id).toBe('bianco-hills-2');
    });

    it('SUNSHINE-18: the mountain waits for every course’s chase', () => {
        const chases = flagsOf(allChasesWon);
        expect(chases).toHaveLength(7);
        for (const missing of chases) expect(evaluate(allChasesWon, stateWith(chases.filter(c => c !== missing)))).toBe('unmet');
        expect(evaluate(allChasesWon, stateWith(chases))).toBe('met');
    });
});

describe('the Manual', () => {
    const page = (id: string) => catalogue.reference.find(s => s.id === id)?.entries ?? [];

    it('SUNSHINE-22: has the pad, the nozzles and the enemies, each with how it is beaten', () => {
        expect(catalogue.manual?.sections.map(s => s.id)).toEqual(['controls', 'nozzles', 'enemies']);
        const pressed = new Set(page('how_to_play').flatMap(e => e.rows ?? []).flatMap(r => r.buttons ?? []));
        for (const b of ['A', 'B', 'X', 'Y', 'Z', 'L', 'R', 'stick', 'cstick', 'start']) expect([...pressed]).toContain(b);
        expect(page('nozzles').map(e => e.id)).toEqual(['squirt', 'hover', 'rocket', 'turbo', 'yoshi']);
        expect(page('enemies').filter(e => !e.summary || !e.where).map(e => e.id)).toEqual([]);
    });
});

describe('what a new player reads', () => {
    /** Everything a page shows in a save, found or not, below the level that shows all. */
    const shownIn = (state: GameState): string[] => {
        const hidden = new Set((catalogue.missionSections ?? []).filter(s => !isShown(s.revealWhen, state)).map(s => s.section));
        return [
            ...missions.filter(m => isShown(m.revealWhen, state) && !hidden.has(m.section ?? '')).flatMap(m => [m.title, String(m.detail ?? '')]),
            ...catalogue.reference.flatMap(s => s.entries).filter(e => isShown(e.revealWhen, state)).flatMap(e => [e.title, e.summary ?? '', e.where ?? '', ...(e.notes ?? [])]),
            ...catalogue.counters.filter(c => isShown(c.revealWhen, state)).map(c => c.label),
            ...catalogue.items.filter(i => isShown(i.revealWhen, state)).map(i => i.label),
            ...walkthrough.chapters.filter(c => isShown(c.revealWhen, state)).flatMap(c => c.steps).filter(s => s.revealWhen && isShown(s.revealWhen, state)).map(s => s.title),
        ];
    };
    const reached = (id: string): number => steps.findIndex(s => s.id === id);

    it.each([
        ['Yoshi', 'pinna-beach-5'],
        ['Turbo Nozzle', 'rocket-nozzle'],
        ['Bowser and his son', 'finish'],
        ['King Boo', 'sirena-beach-5'],
        ['Petey', 'bianco-hills-2'],
        ['Eely-Mouth', 'noki-bay-4'],
        ['Corona Mountain', 'enter-corona'],
        ['Bianco Hills', 'bianco-hills-1'],
        ['Pianta Village', 'pianta-village-1'],
        ['casino', 'sirena-beach-2'],
    ])('SUNSHINE-19: %s is not named before %s', (name, step) => {
        const early = story.slice(0, reached(step)).flatMap(({ state, step: at }) => shownIn(state).filter(t => t.includes(name)).map(t => `${at.id}: ${t}`));
        expect(early).toEqual([]);
        expect(shownIn(stateWith([visitedFlag(AREA.corona), ...steps.flatMap(s => flagsOf(s.done))])).some(t => t.includes(name))).toBe(true);
    });

    it('SUNSHINE-19: a Shine Sprite is named once it can be had, and no course before it is entered', () => {
        const atFirst = story[0];
        expect(missions.filter(m => isShown(m.revealWhen, atFirst?.state ?? stateWith([])))).toEqual([]);
        for (const m of missions) expect(m.availableWhen, m.id).toEqual(m.revealWhen);
    });
});
