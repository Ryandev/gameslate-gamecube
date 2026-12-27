import { createEvaluationContext, evaluate, findNextStep, findRowPin, knownGoalPins, type Condition, type GameState } from '@gameslate/sdk';
import { playAsNext } from '@gameslate/sdk/testing';
import { describe, expect, it } from 'vitest';
import { BOSS_BEATEN, SWORD_FULL_POWER } from './guide/conditions.js';
import { STEP_SPOTS } from './guide/step-spots.js';
import { SHARDS, shardSector } from './guide/triforce.js';
import { TRIFORCE_CHARTS } from './guide/charts.js';
import { walkthrough } from './guide/walkthrough.js';
import { EVENTS_SET } from './events.js';
import { catalogue } from './pack.js';
import { placeId, TWW_PLACES } from './places.js';
import { TWW_SEA_ROOMS } from './stages.js';

/* TWW-68 to TWW-72: the story played as Next, in its own order, in others, and with scenes missed */

const STEPS = walkthrough.chapters.flatMap(c => c.steps.map(step => ({ chapter: c, step })));
const ids = STEPS.map(s => s.step.id);
const indexOf = (id: string): number => {
    const at = ids.indexOf(id);
    if (at < 0) throw new Error(`no step ${id}`);
    return at;
};

/* a new game: everything read, nothing held or done */
const newGame = (): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'the-great-sea',
    position: null,
    objectives: {},
    flags: {},
    inventory: [],
    counters: Object.fromEntries(catalogue.counters.map(c => [c.id, 0])),
    flagSets: Object.fromEntries((catalogue.flagSets ?? []).map(id => [id, new Array<number>(128).fill(0)])),
});

const isEvent = (c: Condition): boolean => 'bit' in c && c.bit.set === EVENTS_SET;

/* makes a step's `done` hold: `events` false leaves out the game's scene marks, as on a save that
 * missed them, and takes another way the step can be done; false when there's none */
function hold(c: Condition, s: GameState, events = true): boolean {
    if ('all' in c) return c.all.every(x => hold(x, s, events));
    if ('any' in c) return c.any.some(x => evaluate(x, s) === 'met') || c.any.some(x => hold(x, s, events));
    if ('has' in c) s.inventory = [...(s.inventory ?? []), c.has];
    else if ('counter' in c) s.counters = { ...s.counters, [c.counter]: Math.max(s.counters?.[c.counter] ?? 0, c.gte ?? 0) };
    else if ('bit' in c) {
        if (!events && isEvent(c)) return false;
        const set = s.flagSets?.[c.bit.set];
        if (!set) throw new Error(`no set ${c.bit.set}`);
        set[c.bit.index] = (set[c.bit.index] ?? 0) | c.bit.mask;
    } else if ('at' in c) return false;
    else throw new Error(`can't hold ${JSON.stringify(c)}`);
    /* the shards and pearls held are what the decoder counts */
    const held = (of: (item: string) => boolean) => (s.inventory ?? []).filter(of).length;
    s.counters = { ...s.counters, triforceShards: held(i => i.startsWith('triforce-shard-')), pearls: held(i => i.endsWith('s-pearl')) };
    return true;
}
const nextOf = (s: GameState): string | undefined => findNextStep(walkthrough, s, createEvaluationContext(catalogue, s))?.step.id;
const doneOf = (id: string): Condition => {
    const done = STEPS[indexOf(id)]?.step.done;
    if (!done) throw new Error(`${id} has no done`);
    return done;
};
const finish = (s: GameState, ...steps: string[]) => {
    for (const id of steps) expect(hold(doneOf(id), s), id).toBe(true);
    /* both temples done, the game itself wakes the sword */
    if ([BOSS_BEATEN.jalhalla, BOSS_BEATEN.molgera].every(c => evaluate(c, s) === 'met')) hold(SWORD_FULL_POWER, s);
};
const before = (id: string): GameState => {
    const s = newGame();
    finish(s, ...ids.slice(0, indexOf(id)));
    return s;
};
const chapterSteps = (id: string): string[] => walkthrough.chapters.find(c => c.id === id)?.steps.map(s => s.id) ?? [];

describe('every step of the story', () => {
    it('TWW-68: ticks from something the save keeps', () => expect(STEPS.filter(s => s.step.done === undefined)).toEqual([]));

    it('TWW-69: is Next once, in the walkthrough’s order, from the telescope to Ganondorf', () => {
        const { seen, told } = playAsNext(catalogue);
        expect(seen).toEqual(ids);
        /* next-step.test.ts says why the one it tells is no leak */
        expect(told.filter(t => !t.startsWith('master_sword:'))).toEqual([]);
        expect([ids[0], ids.at(-1)]).toEqual(['telescope', 'ganondorf']);
    });

    it('TWW-69: is never sent back to on a save that missed its scenes', () => {
        const s = newGame();
        const missed: string[] = [];
        for (const [i, { step }] of STEPS.entries()) {
            if (!step.done || !hold(step.done, s, false)) {
                missed.push(step.id);
                continue;
            }
            const next = nextOf(s);
            expect(next === undefined ? ids.length : indexOf(next), `after ${step.id}, next is ${next}`).toBeGreaterThan(i);
        }
        /* only the last two fights rest on their scenes alone */
        expect(missed).toEqual(['puppet_ganon', 'ganondorf']);
    });
});

describe('the story in another order', () => {
    it('TWW-69: with the Wind Temple first, the Earth Temple is next, and neither comes back', () => {
        const s = before('power_bracelets');
        finish(s, ...chapterSteps('wind_temple'));
        for (const id of chapterSteps('earth_temple')) {
            expect(nextOf(s)).toBe(id);
            finish(s, id);
        }
        expect(nextOf(s)).toBe('bigger_wallet');
    });

    it('TWW-69: with the shards hunted one by one from the last, Next names what is left of the hunt until nothing is', () => {
        const s = before('bigger_wallet');
        const hunt = chapterSteps('triforce').filter(id => id !== 'return_to_hyrule');
        const done = new Set<string>();
        for (const id of [...SHARDS].reverse().flatMap(({ no }) => [`chart_${no}`, `shard_${no}`])) {
            const next = nextOf(s);
            expect(next !== undefined && hunt.includes(next) && !done.has(next), `next is ${next}`).toBe(true);
            finish(s, id);
            done.add(id);
        }
        expect(nextOf(s)).toBe('return_to_hyrule');
    });

    it('TWW-69: the pearls set in any order, each once', () => {
        const s = before('place_dins_pearl');
        finish(s, 'place_nayrus_pearl');
        expect(nextOf(s)).toBe('place_dins_pearl');
        finish(s, 'place_dins_pearl');
        expect(nextOf(s)).toBe('place_farores_pearl');
    });

    it.each([
        ['winds_requiem', 'grappling_hook'],
        ['shard_2', 'shard_8'],
        ['power_bracelets', 'medli'],
        ['iron_boots', 'makar'],
    ])('TWW-69: %s left out is still next after %s, as the story needs it', (left, later) => {
        const s = newGame();
        finish(s, ...ids.slice(0, indexOf(later) + 1).filter(id => id !== left && id !== 'cavern'));
        expect(nextOf(s)).toBe(left);
    });

    it('TWW-69: inside the cavern its way in is done, and out again with nothing won it is next', () => {
        const s = before('cavern');
        expect(nextOf({ ...s, locationId: 'dragon-roost-cavern' })).toBe('grappling_hook');
        expect(nextOf(s)).toBe('cavern');
    });
});

describe('where each step is', () => {
    it('TWW-70: every step names a place the pack knows and its own pin there, and no spot is spare', () => {
        expect([...STEP_SPOTS.keys()].sort()).toEqual([...ids].sort());
        for (const { step } of STEPS) {
            expect(TWW_PLACES.has(step.locationId ?? ''), step.id).toBe(true);
            expect(step.pinId).toBe(`next_${step.id}`);
        }
        for (const [id, spot] of STEP_SPOTS) expect(TWW_SEA_ROOMS, id).toContain(spot.island);
    });

    it('TWW-70: a step’s name is open to the player by the time it is Next', () => {
        for (const { chapter, step } of STEPS) {
            const s = before(step.id);
            const ctx = createEvaluationContext(catalogue, s);
            for (const gate of [chapter.revealWhen, step.revealWhen]) if (gate) expect(evaluate(gate, s, ctx), step.id).toBe('met');
        }
    });

    it('TWW-72: each chart is looked for where its checklist says, and each shard where its chart does', () => {
        for (const s of SHARDS) {
            const chart = TRIFORCE_CHARTS.find(c => c.no === s.no);
            expect(shardSector(s)).toBe(chart?.place);
            expect(STEP_SPOTS.get(`shard_${s.no}`)?.place).toBe(chart?.place);
            expect(TWW_PLACES.has(placeId(s.chartAt))).toBe(true);
            /* its text names the island it sends the player to */
            const straight = (text: string) => text.replaceAll('’', "'");
            expect(straight(s.chart)).toContain(s.chartAt === 'Outset Island' ? 'under Outset Island' : s.chartAt);
        }
    });
});

describe('the main quests on the map', () => {
    const main = catalogue.missions.filter(m => m.group === 'main');
    const known = knownGoalPins(walkthrough);

    it.each(main.map(m => [m.id, m] as const))('TWW-71: %s shows the first of its steps still to do, then none', (_, m) => {
        const pins = m.pins ?? [];
        expect(pins.length).toBeGreaterThan(0);
        const steps = pins.map(p => {
            expect(known.find(k => k.locationId === p.locationId)?.pinIds).toContain(p.pinId);
            return p.pinId.slice('next_'.length);
        });
        const s = before(steps[0] ?? '');
        for (const id of steps) {
            expect(findRowPin(pins, s, createEvaluationContext(catalogue, s))?.pinId).toBe(`next_${id}`);
            finish(s, id);
        }
        expect(findRowPin(pins, s, createEvaluationContext(catalogue, s))).toBeNull();
        /* the quest is done with its last step */
        expect(m.done && evaluate(m.done, s, createEvaluationContext(catalogue, s))).toBe('met');
    });
});
