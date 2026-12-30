import {
    createEvaluationContext,
    evaluate,
    findNextStep,
    findRowPin,
    knownGoalPins,
    namesMatcher,
    spoilerView,
    unseenNames,
    type Condition,
    type GameState,
} from '@mabelguide/sdk';
import { playAsNext } from '@mabelguide/sdk/testing';
import { describe, expect, it } from 'vitest';
import { chartHeldBy, chartSalvagedBy } from './chart-bits.js';
import { BOSS_BEATEN, SWORD_FULL_POWER } from './guide/conditions.js';
import { STEP_SPOTS, UNMARKED_STEPS } from './guide/step-spots.js';
import { SHARDS, shardSector } from './guide/triforce.js';
import { TRIFORCE_CHARTS } from './guide/charts.js';
import { walkthrough } from './guide/walkthrough.js';
import { EVENTS_SET, eventBit, STORY_EVENTS } from './events.js';
import { findItemGotBit, TWW_EQUIPMENT } from './items.js';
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
    if ('has' in c) {
        s.inventory = [...(s.inventory ?? []), c.has];
        /* the game records every slot item it gives, and marks the chart as its shard comes up */
        const got = findItemGotBit(c.has);
        if (got) hold({ bit: got }, s);
        const shard = /^triforce-shard-(\d)$/.exec(c.has)?.[1];
        if (shard) hold(chartSalvagedBy(Number(shard)), s);
    }
    else if ('counter' in c) s.counters = { ...s.counters, [c.counter]: Math.max(s.counters?.[c.counter] ?? 0, c.gte ?? 0) };
    else if ('bit' in c) {
        if (!events && isEvent(c)) return false;
        const set = s.flagSets?.[c.bit.set];
        if (!set) throw new Error(`no set ${c.bit.set}`);
        set[c.bit.index] = (set[c.bit.index] ?? 0) | c.bit.mask;
    } else if ('at' in c) return false;
    else if ('not' in c) return evaluate(c.not, s) === 'unmet';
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
    /* the third pearl set, the tower rises (d_a_obj_doguu.cpp) */
    if (evaluate({ all: [STORY_EVENTS.dinsPearlSet, STORY_EVENTS.faroresPearlSet, STORY_EVENTS.nayrusPearlSet].map(eventBit) }, s) === 'met') hold(eventBit(STORY_EVENTS.towerRaised), s);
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

describe('what the story has named', () => {
    /* the app keeps back a title that has the name of anything unseen, whatever its own gate says */
    it('TWW-49: no quest, song or pearl whose moment has come is a "?" for another thing of its name', () => {
        const kept = new Set<string>();
        let asked = 0;
        for (const id of ids) {
            const s = before(id);
            const ctx = createEvaluationContext(catalogue, s);
            for (const level of ['found', 'left'] as const) {
                const names = namesMatcher(unseenNames({ catalogue, state: s, ctx, level, isRevealed: () => false, unvisitedAreas: [] }));
                for (const e of [...catalogue.missions, ...catalogue.reference.filter(r => r.id === 'songs' || r.id === 'pearls').flatMap(r => r.entries)]) {
                    if (!e.revealWhen || evaluate(e.revealWhen, s, ctx) !== 'met') continue;
                    asked++;
                    if (spoilerView(level, { found: 'unmet', safe: 'met', kind: 'title', namesUnseen: names(e.title) }) !== 'shown') kept.add(`${e.id} (${level}), at ${id}`);
                }
            }
        }
        expect(asked).toBeGreaterThan(500);
        expect([...kept]).toEqual([]);
    });
});

describe('what a step can’t be done without', () => {
    /* a thing named that is nothing to bring, and why */
    const NOT_TO_BRING: Readonly<Record<string, string>> = {
        'bigger_wallet: Fairy': 'where the Great Fairies are: Northern Fairy Island',
    };

    it('TWW-82: a thing a step’s words name is in its needs, or an earlier step or the step itself gives it', () => {
        const given = new Set<string>();
        const unsaid: string[] = [];
        const things = [...catalogue.items, ...catalogue.reference.filter(r => r.id === 'songs').flatMap(r => r.entries).map(e => ({ id: e.id, label: e.title }))];
        for (const { step } of STEPS) {
            const s = newGame();
            if (step.done) hold(step.done, s);
            const listed = new Set([...given, ...(s.inventory ?? []), ...(step.needs ?? [])]);
            for (const { id, label } of things) {
                const said = new RegExp(`(?<![\\p{L}\\p{N}])${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]")}(?![\\p{L}\\p{N}])`, 'u');
                if (!listed.has(id) && said.test(step.text)) unsaid.push(`${step.id}: ${label}`);
            }
            for (const id of s.inventory ?? []) given.add(id);
        }
        expect(given.size).toBeGreaterThan(30);
        expect([...new Set(unsaid)]).toEqual(Object.keys(NOT_TO_BRING));
    });

    it('TWW-82: each Triforce Chart’s step lists all its checklist row does, and the pear its flight uses up', () => {
        for (const s of SHARDS) expect(STEPS[indexOf(`chart_${s.no}`)]?.step.needs, `${s.no}`).toEqual(s.no === 3 ? ['hyoi-pear', ...s.needItems] : s.needItems);
        expect(SHARDS.find(s => s.no === 2)?.needItems).toContain('cabana-deed');
        /* the row is open until the shard is raised, long after the pear is gone */
        const third = SHARDS.find(s => s.no === 3)?.needItems;
        expect(third).toContain('bait-bag');
        expect(third).not.toContain('hyoi-pear');
    });

    /* who or what has to have happened first: no item says so */
    it.each([
        ['greatfish_isle', 'password', 'the pirates come to Windfall'],
        ['cabana_deed', 'chart_2', 'the oasis’s door opens'],
        ['free_tingle', 'charts', 'Tingle is on his island'],
        ['delivery_bag', 'cavern', 'Medli is at the spring'],
    ])('TWW-82: %s is next until it is done, then %s: only then %s', (first, then) => {
        const s = before(first);
        expect(nextOf(s)).toBe(first);
        finish(s, first);
        expect(nextOf(s)).toBe(then);
    });

    it('TWW-82: the letter for the prince has to be delivered, not only the bag held', () => {
        const s = before('delivery_bag');
        const deliveries = (...flags: number[]) => ({ ...s.flagSets, deliveries: flags });
        const got = 1 << (0x0c & 7);
        const bag = [...(s.inventory ?? []), 'delivery-bag'];
        expect(nextOf({ ...s, inventory: bag })).toBe('delivery_bag');
        expect(nextOf({ ...s, inventory: [...bag, 'fathers-letter'], flagSets: deliveries(0, got) })).toBe('delivery_bag');
        expect(nextOf({ ...s, inventory: bag, flagSets: deliveries(0, got) })).toBe('cavern');
        /* gone on without it, it is behind */
        expect(nextOf({ ...s, inventory: bag, locationId: 'dragon-roost-cavern' })).toBe('grappling_hook');
    });

    /* saves from before these steps were there: each is past them by what the game keeps of later, without the new marks */
    it('TWW-82: a save past a step added later is not sent back to it, and no chapter done opens again', () => {
        const ADDED = ['greatfish_isle', 'cabana_deed', 'free_tingle', 'castle_way_out', 'fortress_top', 'sword_chamber', 'castle_left_again', 'ghost_ship_chart', 'castle_basement'];
        const old = ids.filter(id => !ADDED.includes(id));
        const s = newGame();
        for (const [i, id] of old.entries()) {
            const next = nextOf(s);
            const added = next !== undefined && ADDED.includes(next);
            /* the step it was at, or an errand added right before it */
            expect(added ? ids.slice(indexOf(next)).find(x => !ADDED.includes(x)) : next, `before ${id}`).toBe(id);
            for (const c of walkthrough.chapters) {
                const last = c.steps.filter(x => !ADDED.includes(x.id)).at(-1)?.id ?? '';
                if (old.indexOf(last) < i) expect(c.steps.map(x => x.id), `${c.id} at ${id}`).not.toContain(next);
            }
            finish(s, id);
            /* a save past them has all three marks, as the game wrote them: no boat sails between */
            if (id === 'helmaroc') finish(s, 'fortress_top', 'sword_chamber', 'castle_left_again');
        }
        expect(nextOf(s)).toBeUndefined();
    });
});

describe('what a step says is still there to read when it is needed', () => {
    /* what Next says on a save where the steps up to and with this one are done */
    const nextAfter = (id: string): string => {
        const s = before(id);
        finish(s, id);
        return STEPS[indexOf(nextOf(s) ?? '')]?.step.text ?? '';
    };

    it('TWW-83: with the tower’s fight won, Next starts with the bell, not the portal it opens', () => {
        const text = nextAfter('gohdan');
        expect(text.search(/Swing on it with the Grappling Hook/)).toBeGreaterThan(-1);
        expect(text.search(/Swing on it/)).toBeLessThan(text.search(/portal/));
        expect(STEPS[indexOf('master_sword')]?.step.needs).toContain('grappling-hook');
    });

    it('TWW-83: with the sword drawn, Next starts with what bars the way out, and names no castle', () => {
        const text = nextAfter('master_sword');
        expect(text).toMatch(/^Still where you drew the sword\? .*every guard, upstairs too\./);
        expect(text).not.toMatch(/castle/i);
    });
});

/* each part of the story one step used to hold, played one mark at a time as the game writes them */
describe('a step for each place the story goes', () => {
    const nextWith = (s: GameState, ...events: number[]): string | undefined => {
        for (const no of events) hold(eventBit(no), s);
        return nextOf(s);
    };
    const stepOf = (id: string) => STEPS[indexOf(id)]?.step;

    it('TWW-85: from the Helmaroc King’s defeat, Next is the room above him, then the chamber with Tetra, then the light up to the sea', () => {
        const s = before('helmaroc');
        hold(BOSS_BEATEN.helmarocKing, s);
        expect(nextOf(s)).toBe('fortress_top');
        /* the captives' rescue plays first: he still has the way up there */
        expect(nextWith(s, 0x2d01)).toBe('fortress_top');
        /* the courtyard's scene, as he stands in the castle */
        expect(nextWith(s, STORY_EVENTS.courtyardSeen)).toBe('sword_chamber');
        expect(nextWith(s, STORY_EVENTS.zeldaAwake)).toBe('castle_left_again');
        for (const id of ['castle_way_out', 'castle_left_again']) expect(stepOf(id)?.text, id).toMatch(/boat.*sail into the light/);
        expect(nextWith(s, STORY_EVENTS.seaWithZeldaAwake)).toBe('ballad_of_gales');
    });

    it('TWW-85: none is named before the Helmaroc King is beaten, nor waits for one who is past it', () => {
        const s = before('helmaroc');
        for (const id of ['fortress_top', 'sword_chamber', 'castle_left_again']) expect(evaluate(stepOf(id)?.revealWhen ?? { all: [] }, s, createEvaluationContext(catalogue, s)), id).toBe('unmet');
        finish(s, 'helmaroc');
        hold(BOSS_BEATEN.molgera, s);
        expect(['fortress_top', 'sword_chamber', 'castle_left_again']).not.toContain(nextOf(s));
    });

    it('TWW-85: with the sword drawn, Next is the way out until the light has taken him up, then the hammer', () => {
        const s = before('castle_way_out');
        expect(nextOf(s)).toBe('castle_way_out');
        expect(nextWith(s, STORY_EVENTS.castleLeft)).toBe('skull_hammer');
        expect(stepOf('skull_hammer')?.text).toMatch(/^At the fortress/);
        const missed = before('castle_way_out');
        finish(missed, 'skull_hammer');
        expect(nextOf(missed)).toBe('helmaroc');
    });

    it('TWW-85: with every shard raised, Next is the fight in the basement, then the barrier it leads to', () => {
        const s = before('castle_basement');
        expect(nextOf(s)).toBe('castle_basement');
        expect(nextWith(s, STORY_EVENTS.basementWon)).toBe('return_to_hyrule');
        expect(nextWith(s, STORY_EVENTS.barrierCut)).toBe('gohma_again');
    });

    it('TWW-85: the Ghost Ship’s own chart is a step before the ship, which says it moves and marks no island', () => {
        const s = before('ghost_ship_chart');
        expect(nextOf(s)).toBe('ghost_ship_chart');
        expect(STEP_SPOTS.get('ghost_ship_chart')?.island).toBe('Diamond Steppe Island');
        hold(chartHeldBy(36), s);
        expect(nextOf(s)).toBe('chart_4');
        const ship = stepOf('chart_4');
        expect(ship?.pinId).toBeUndefined();
        expect(ship?.text).toMatch(/moon/);
        expect(ship?.text).toMatch(/Ghost Ship Chart/);
        /* with Tingle's chart in hand already the errand is behind */
        const held = before('ghost_ship_chart');
        finish(held, 'chart_4');
        expect(nextOf(held)).toBe('chart_5');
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
        const hunt = chapterSteps('triforce').filter(id => id !== 'castle_basement' && id !== 'return_to_hyrule');
        const done = new Set<string>();
        for (const id of [...SHARDS].reverse().flatMap(({ no }) => [`chart_${no}`, `shard_${no}`])) {
            const next = nextOf(s);
            expect(next !== undefined && hunt.includes(next) && !done.has(next), `next is ${next}`).toBe(true);
            finish(s, id);
            done.add(id);
        }
        expect(nextOf(s)).toBe('castle_basement');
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

    it.each(['dragon-roost-cavern', 'dragon-roost-cavern-moblin-miniboss-room'])('TWW-69: in %s the way in is done, and out again with nothing won it is next', place => {
        const s = before('cavern');
        expect(nextOf({ ...s, locationId: place })).toBe('grappling_hook');
        expect(nextOf(s)).toBe('cavern');
    });
});

/* what the game takes away (TWW-73): the swords, shields, bracelets and charms stay */
const EQUIPMENT: ReadonlySet<string> = new Set(TWW_EQUIPMENT.map(([, , item]) => item.id));
const BOTTLES_AND_CAMERA: ReadonlySet<string> = new Set(['picto-box', 'deluxe-picto-box']);
/* an old boss again (dComIfGs_setPlayerRecollectionData): what Link held as he first fought it */
const withThingsOf = (s: GameState, then: GameState): GameState => {
    const kept = (i: string) => EQUIPMENT.has(i) || BOTTLES_AND_CAMERA.has(i);
    const inventory = [...(s.inventory ?? []).filter(kept), ...(then.inventory ?? []).filter(i => !kept(i))];
    return {
        ...s,
        inventory,
        counters: { ...s.counters, pearls: then.counters?.['pearls'] ?? 0, triforceShards: then.counters?.['triforceShards'] ?? 0 },
        flagSets: { ...s.flagSets, triforce: then.flagSets?.['triforce'] ?? [] },
    };
};
const without = (s: GameState, ...items: string[]): GameState => ({ ...s, inventory: (s.inventory ?? []).filter(i => !items.includes(i)) });

/* everything the guide says is done, or has named, on a state */
const saidBy = (s: GameState): string[] => {
    const ctx = createEvaluationContext(catalogue, s);
    const met = (c: Condition | undefined) => c !== undefined && evaluate(c, s, ctx) === 'met';
    return [
        ...STEPS.flatMap(({ chapter, step }) => [
            ...(met(step.done) ? [`step ${step.id}`] : []),
            ...(met(step.revealWhen) ? [`name of step ${step.id}`] : []),
            ...(met(chapter.revealWhen) ? [`name of ${chapter.id}`] : []),
        ]),
        ...catalogue.missions.flatMap(m => [
            ...(met(m.done) ? [`quest ${m.id}`] : []),
            ...(met(m.revealWhen) ? [`name of quest ${m.id}`] : []),
            ...(m.steps ?? []).flatMap(x => (met(x.done) ? [`quest ${m.id}, ${x.id}`] : [])),
        ]),
        /* the Manual's pages, the things found and the ways past what's in the way */
        ...(catalogue.manual?.sections ?? []).flatMap(p => (met(p.revealWhen) ? [`page ${p.id}`] : [])),
        ...catalogue.reference
            .filter(r => r.id === 'found_items' || r.id === 'way_on')
            .flatMap(r => r.entries.flatMap(e => [
                ...(met(e.when) ? [`${r.id}: ${e.id} listed`] : []),
                ...(met(e.done) ? [`${r.id}: ${e.id}`] : []),
                ...(met(e.revealWhen) ? [`${r.id}: name of ${e.id}`] : []),
                ...(e.rows ?? []).flatMap(row => (met(row.revealWhen) ? [`${r.id}: ${e.id}, ${row.label}`] : [])),
            ])),
    ];
};
/* what the chat offers to ask */
const chipsOn = (s: GameState): string[] => (catalogue.chips ?? []).filter(c => c.when && evaluate(c.when, s, createEvaluationContext(catalogue, s)) === 'met').map(c => c.id);

describe('what the game takes away', () => {
    const REMATCHES = [['gohma_again', 'gohma'], ['kalle_demos_again', 'kalle_demos'], ['jalhalla_again', 'jalhalla'], ['molgera_again', 'molgera']] as const;
    /* at the last tower with every quest done, so any of them could come undone */
    const atTower = (step: string): GameState => {
        const s = before(step);
        for (const m of catalogue.missions) if (m.group === 'side' && m.done) hold(m.done, s);
        hold(eventBit(STORY_EVENTS.passingLearned), s);
        s.counters = { ...s.counters, magicMax: 32 };
        return s;
    };

    it.each(REMATCHES)('TWW-73: %s, fought with what Link held the first time, is Next, and nothing done or named is undone', (again, first) => {
        const s = atTower(again);
        const fighting = withThingsOf(s, before(first));
        /* the swap took something, or this proves nothing */
        expect(fighting.inventory?.length).toBeLessThan(s.inventory?.length ?? 0);
        expect(nextOf(fighting)).toBe(again);
        expect(saidBy(s).filter(x => !saidBy(fighting).includes(x))).toEqual([]);
        expect(chipsOn(fighting)).toEqual(chipsOn(s));
        expect(saidBy(s)).toEqual(expect.arrayContaining(['quest song-of-passing', 'quest fire-and-ice-arrows', 'quest triforce', 'step return_to_hyrule', 'page songs', 'found_items: found_bow', 'way_on: gate_ice', 'way_on: gate_hook, Hookshot']));
        finish(fighting, again);
        expect(indexOf(nextOf(fighting) ?? '')).toBeGreaterThan(indexOf(again));
    });

    it('TWW-73: a side quest never done still reads undone at the tower', () => {
        const s = before('light_arrows');
        const open = saidBy(s);
        for (const id of ['song-of-passing', 'tingle-tuner', 'deluxe-picto-box', 'magic-armor']) expect(open).not.toContain(`quest ${id}`);
    });

    it('TWW-73: on the last roof, where the bow is taken, Next is the last fight and nothing is undone', () => {
        const s = atTower('ganondorf');
        const roof = without(s, 'bow', 'magic-arrows', 'light-arrows');
        expect(nextOf(roof)).toBe('ganondorf');
        expect(saidBy(s).filter(x => !saidBy(roof).includes(x))).toEqual([]);
        expect(chipsOn(roof)).toEqual(chipsOn(s));
    });

    it('TWW-73: in the first fortress, where the sword is taken, nothing is undone', () => {
        const s = { ...before('sneak_in'), inventory: [...(before('sneak_in').inventory ?? []), 'heros-shield'] };
        const inside = without(s, 'heros-sword');
        expect(nextOf(inside)).toBe('sneak_in');
        expect(saidBy(s).filter(x => !saidBy(inside).includes(x))).toEqual([]);
    });
});

describe('where each step is', () => {
    it('TWW-70: every step names a place the pack knows and its own pin there, but the one whose place no disc tells, and no spot is spare', () => {
        expect([...UNMARKED_STEPS]).toEqual([['chart_4', 'The Great Sea']]);
        expect([...STEP_SPOTS.keys(), ...UNMARKED_STEPS.keys()].sort()).toEqual([...ids].sort());
        for (const { step } of STEPS) {
            expect(TWW_PLACES.has(step.locationId ?? ''), step.id).toBe(true);
            expect(step.pinId).toBe(UNMARKED_STEPS.has(step.id) ? undefined : `next_${step.id}`);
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

    it('TWW-71: at every step, the pin of each quest named is named too', () => {
        const nameless: string[] = [];
        for (const now of ids) {
            const s = before(now);
            const ctx = createEvaluationContext(catalogue, s);
            for (const m of main) {
                if (m.revealWhen && evaluate(m.revealWhen, s, ctx) !== 'met') continue;
                const to = findRowPin(m.pins ?? [], s, ctx)?.pinId.slice('spot_'.length);
                const at = STEPS.find(x => x.step.id === to);
                for (const gate of [at?.chapter.revealWhen, at?.step.revealWhen]) if (gate && evaluate(gate, s, ctx) !== 'met') nameless.push(`${now}: ${m.id} goes to ${to}`);
            }
        }
        expect(nameless).toEqual([]);
    });

    it.each(main.map(m => [m.id, m] as const))('TWW-71: %s shows the first of its steps still to do, then none', (_, m) => {
        const pins = m.pins ?? [];
        expect(pins.length).toBeGreaterThan(0);
        const steps = pins.map(p => {
            const step = p.pinId.slice('spot_'.length);
            expect(known.find(k => k.locationId === p.locationId)?.pinIds).toContain(`next_${step}`);
            return step;
        });
        const s = before(steps[0] ?? '');
        for (const id of steps) {
            expect(findRowPin(pins, s, createEvaluationContext(catalogue, s))?.pinId).toBe(`spot_${id}`);
            finish(s, id);
        }
        expect(findRowPin(pins, s, createEvaluationContext(catalogue, s))).toBeNull();
        /* the quest is done with its last step */
        expect(m.done && evaluate(m.done, s, createEvaluationContext(catalogue, s))).toBe('met');
    });
});
