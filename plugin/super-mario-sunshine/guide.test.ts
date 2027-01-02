import { evaluate, findNextStep, actorFilterEntryProblems, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { flagsOf, stateWith, steps, story } from './fixtures/story.js';
import { whereEpisode, whereNext } from './fixtures/where.js';
import { isTraded, NOZZLE, nozzleFlag, SHINES, visitedFlag } from './flags.js';
import { FOUND } from './found.js';
import { CREATURE_LIST, creatureFacts } from './guide/creature-notes.js';
import { COURSES } from './guide/courses.js';
import { STEP_EXTRAS } from './guide/step-extras.js';
import { missions, sideMissions, storyGoals, TRADES } from './guide/missions.js';
import { allChasesWon, walkthrough } from './guide/walkthrough.js';
import { catalogue } from './pack.js';
import { shineOf } from './shines.js';
import { AREA } from './stages.js';

const isShown = (when: Condition | undefined, state: GameState): boolean => when === undefined || evaluate(when, state) === 'met';

describe('the Shine Sprites the guide tells', () => {
    it('SUNSHINE-17: each of the 120 once, those for blue coins as one job', () => {
        const told = [...steps, ...sideMissions].flatMap(t => flagsOf(t.done)).filter(no => no < SHINES).sort((a, b) => a - b);
        const all = Array.from({ length: SHINES }, (_, no) => no);
        expect(told).toEqual(all.filter(no => !isTraded(no)));
        expect(all.filter(isTraded)).toHaveLength(TRADES);
        expect(missions.filter(m => m.progress?.target === TRADES)).toHaveLength(1);
    });

    it('SUNSHINE-39: the story is eight things to do, done in turn, and the last ends it', () => {
        const done = (state: GameState) => storyGoals.filter(m => evaluate(m.done, state) === 'met').length;
        const counts = story.map(({ state }) => done(state));
        expect(counts.every((n, i) => n - (counts[i - 1] ?? 0) >= 0 && n - (counts[i - 1] ?? 0) <= 1)).toBe(true);
        expect(counts.at(-1)).toBe(storyGoals.length - 1);
        expect(done(stateWith([visitedFlag(AREA.plaza), ...steps.flatMap(s => flagsOf(s.done))]))).toBe(8);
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
        expect(catalogue.manual?.sections.map(s => s.id)).toEqual(['story', 'people', 'controls', 'moves', 'on_screen', 'screen_sometimes', 'nozzles', 'ways_on', 'enemies']);
        const pressed = new Set(page('how_to_play').flatMap(e => e.rows ?? []).flatMap(r => r.buttons ?? []));
        for (const b of ['A', 'B', 'X', 'Y', 'Z', 'L', 'R', 'stick', 'cstick', 'start']) expect([...pressed]).toContain(b);
        expect(page('nozzles').map(e => e.id)).toEqual(['squirt', 'hover', 'rocket', 'turbo', 'yoshi']);
        for (const id of ['story', 'before', 'people', 'screen_sometimes', 'ways_on']) expect(page(id).filter(e => !e.summary).map(e => e.id), id).toEqual([]);
    });

    it('SUNSHINE-46: the enemies can be picked by place, where he is first, and the bosses by themselves', () => {
        expect(actorFilterEntryProblems(CREATURE_LIST.filters, { actors: creatureFacts() })).toEqual([]);
        const facts = Object.values(creatureFacts());
        expect(facts.filter(c => (c.filters?.place ?? []).length === 0).map(c => c.name)).toEqual([]);
        expect(facts.filter(c => c.filters?.kind)).toHaveLength(13);
        const [place] = CREATURE_LIST.filters ?? [];
        expect(place?.startsOnHere).toBe(true);
        expect(place?.choices.filter(c => isShown(c.revealWhen, stateWith([]))).map(c => c.label)).toEqual(['Delfino Plaza']);
    });

    it('SUNSHINE-46: what came before the game is told from the start', () => {
        expect(page('before').filter(e => e.revealWhen === undefined).map(e => e.title)).toEqual(['An island in the sun']);
    });

    it('SUNSHINE-44: each move shows its buttons, and its words don’t say them again', () => {
        const moves = page('moves');
        expect(moves.length).toBeGreaterThan(5);
        expect(moves.filter(m => !(m.sequence ?? []).some(step => /(Button|Control Stick)/.test(step))).map(m => m.title)).toEqual([]);
        expect(moves.filter(m => /Button|Stick|press/i.test(m.summary ?? '')).map(m => m.title)).toEqual([]);
    });
});

describe('what a new player reads', () => {
    /** Everything a page shows in a save, found or not, below the level that shows all. */
    const shownIn = (state: GameState): string[] => {
        const hidden = new Set((catalogue.missionSections ?? []).filter(s => !isShown(s.revealWhen, state)).map(s => s.section));
        return [
            ...missions.filter(m => isShown(m.revealWhen, state) && !hidden.has(m.section ?? '')).flatMap(m => [m.title, String(m.detail ?? '')]),
            ...catalogue.reference.flatMap(s => s.entries).filter(e => isShown(e.revealWhen, state)).flatMap(e => [e.title, e.summary ?? '', e.where ?? '', ...(e.notes ?? [])]),
            ...Object.values(creatureFacts()).filter(c => isShown(c.seenWhen, state)).flatMap(c => [c.name ?? '', c.tip ?? '', ...(c.where ?? [])]),
            ...catalogue.counters.filter(c => isShown(c.revealWhen, state)).map(c => c.label),
            ...catalogue.items.filter(i => isShown(i.revealWhen, state)).map(i => i.label),
            ...walkthrough.chapters.filter(c => isShown(c.revealWhen, state)).flatMap(c => c.steps).filter(s => s.revealWhen && isShown(s.revealWhen, state)).map(s => s.title),
        ];
    };
    const reached = (id: string): number => steps.findIndex(s => s.id === id);

    const FIRST_NAMED: readonly (readonly [name: string, step: string])[] = [
        ['Yoshi', 'pinna-beach-5'],
        ['Turbo Nozzle', 'rocket-nozzle'],
        ['Mecha Bowser', 'pinna-beach-1'],
        ['Bowser Jr.', 'pinna-beach-2'],
        ['Bowser’s son', 'pinna-beach-2'],
        ['Leave Bowser be', 'finish'],
        ['Il Piantissimo', 'gelato-beach-5'],
        ['Gooper Blooper', 'ricco-harbor-1'],
        ['Wiggler', 'gelato-beach-3'],
        ['Ricco Harbor', 'enter-ricco'],
        ['Gelato Beach', 'enter-gelato'],
        ['Pinna', 'enter-pinna'],
        ['Sirena Beach', 'enter-sirena'],
        ['Noki', 'noki-bay-1'],
        ['King Boo', 'sirena-beach-5'],
        ['Petey', 'bianco-hills-2'],
        ['Eely-Mouth', 'noki-bay-4'],
        ['Corona Mountain', 'enter-corona'],
        ['Bianco Hills', 'bianco-hills-1'],
        ['Pianta Village', 'pianta-village-1'],
        ['casino', 'sirena-beach-2'],
    ];
    it.each(FIRST_NAMED)('SUNSHINE-19: %s is not named before %s', (name, step) => {
        const early = story.slice(0, reached(step)).flatMap(({ state, step: at }) => shownIn(state).filter(t => t.includes(name)).map(t => `${at.id}: ${t}`));
        expect(early).toEqual([]);
        expect(shownIn(stateWith([visitedFlag(AREA.corona), ...steps.flatMap(s => flagsOf(s.done))])).some(t => t.includes(name))).toBe(true);
    });

    it('SUNSHINE-19: on the airstrip nothing tells of the one who looks like him, nor of the trial', () => {
        const told = /judge|court|police|looks just like him|moustache/;
        expect(shownIn(stateWith([])).filter(t => told.test(t))).toEqual([]);
        expect(shownIn(stateWith([visitedFlag(AREA.plaza)])).filter(t => told.test(t)).length).toBeGreaterThan(1);
    });

    it('SUNSHINE-30: no hint names what comes later', () => {
        const early = FIRST_NAMED.flatMap(([name, step]) => steps.slice(0, reached(step)).flatMap(({ id }) => [STEP_EXTRAS[id]?.nudge, STEP_EXTRAS[id]?.more].filter(t => t?.includes(name)).map(t => `${id}: ${t}`)));
        expect(early).toEqual([]);
    });

    it('SUNSHINE-29: nothing he has read goes again when the game takes one mark back', () => {
        const all = [visitedFlag(AREA.plaza), ...steps.flatMap(s => flagsOf(s.done))];
        const whole = shownIn(stateWith(all));
        /* nothing in the game's code takes a Shine Sprite or a nozzle back */
        const kept = [...Array.from({ length: SHINES }, (_, no) => no), nozzleFlag(AREA.plaza, NOZZLE.rocket), nozzleFlag(AREA.plaza, NOZZLE.turbo)];
        for (const lost of all.filter(f => !kept.includes(f))) {
            const left = new Set(shownIn(stateWith(all.filter(f => f !== lost))));
            expect({ lost, gone: whole.filter(t => !left.has(t)) }).toEqual({ lost, gone: [] });
        }
    });

    it('SUNSHINE-19: a Shine Sprite is named once it can be had, and no course before it is entered', () => {
        const atFirst = story[0];
        expect(missions.filter(m => isShown(m.revealWhen, atFirst?.state ?? stateWith([])))).toEqual([]);
        for (const m of missions) expect(m.availableWhen, m.id).toEqual(m.revealWhen);
    });
});
