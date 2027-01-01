import { createEvaluationContext, evaluate, findNextStep, getMissionStatus, isMissionAvailable, namesMatcher, unseenNames, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { fakePrimeMem1, fakePrimeMemory } from '../fixtures/fake-prime.js';
import { HINT_TURNS, type HintTurn } from '../fixtures/hint-turns.js';
import { PRIME_ARTIFACTS, PRIME_UPGRADES } from '../items.js';
import { catalogue } from '../pack.js';
import { allPickups, namePickup } from '../pickups.js';
import { HOW_TO_WIN } from '../../metroid/fixtures/fights.js';
import { HINT_STATE } from '../../metroid/hints.js';
import { HINT_COUNT, primeState, readPrimeRaw } from '../source.js';
import { PRIME_WORLDS, type PrimeWorldId } from '../worlds.js';
import { ERRANDS, placeNamed, SAVE_STATION_HINTS, SIDE_PLACES, STORY, type StoryPlace } from './story.js';
import { walkthrough } from './walkthrough.js';

/* PRIME-11 to PRIME-14: the story played through the pack's own source, on hand-made memory */

/* the rooms gone through before and after a place, where a hint is raised: from the disc's door graph */
type Rooms = ReadonlyArray<readonly [PrimeWorldId, number]>;
const ON_THE_WAY: Readonly<Record<string, Rooms>> = {
    'mines-elevator': [['tallon-overworld', 27]],
};
/* what a later place needs and no place of the story gives: the Super Missile, then the Charge Beam */
const TAKEN_BESIDE: Readonly<Record<string, Rooms>> = {
    'research-core': [['phendrana-drifts', 0x1e02f6], ['chozo-ruins', 0x290085]],
};
const THEN_THROUGH: Readonly<Record<string, Rooms>> = {
    'chozo-elevator': [['chozo-ruins', 0], ['chozo-ruins', 1]],
    'magmoor-elevator': [['magmoor-caverns', 0]],
    'phendrana-elevator': [['phendrana-drifts', 0], ['phendrana-drifts', 2]],
    'phendrana-canyon': [['phendrana-drifts', 16]],
    'crash-site': [['tallon-overworld', 27]],
    'mines-elevator': [['phazon-mines', 0], ['phazon-mines', 2]],
};
/** A game under way: what its memory holds, changed as the player does things. */
class Play {
    readonly hints = Array.from({ length: HINT_COUNT }, (): number => HINT_STATE.never);
    readonly held = new Set<number>([0, 5, 17, 20]);
    readonly been = new Map<PrimeWorldId, Set<number>>(PRIME_WORLDS.map(w => [w.id, new Set<number>()]));
    readonly relays = new Map<PrimeWorldId, number[]>(PRIME_WORLDS.map(w => [w.id, []]));
    world: PrimeWorldId = 'space-pirate-frigate';

    /** What the disc's scripts do then. A raise counts only from never; a drop is for good, raised or not. */
    private turn(does: (t: HintTurn) => boolean): void {
        for (const t of HINT_TURNS) {
            if (!does(t) || (t.needs !== undefined && !this.held.has(t.needs)) || (t.endsWith !== undefined && this.held.has(t.endsWith))) continue;
            if (t.turn === 'drop') this.hints[t.hint] = HINT_STATE.done;
            else if (this.hints[t.hint] === HINT_STATE.never) this.hints[t.hint] = HINT_STATE.waiting;
        }
    }
    visit(world: PrimeWorldId, room: number): this {
        this.world = world;
        this.been.get(world)?.add(room);
        this.turn(t => t.when === 'visit' && t.world === world && t.room === room);
        return this;
    }
    /** The fight won, or the wall broken, before what it guards is taken. */
    win(world: PrimeWorldId, room: number): this {
        this.visit(world, room).turn(t => t.when === 'win' && t.world === world && t.room === room);
        return this;
    }
    take(world: PrimeWorldId, object: number): this {
        const found = allPickups().find(p => p.worldId === world && p.pickup.object === object);
        if (!found) throw new Error(`no pickup 0x${object.toString(16)}`);
        this.visit(world, found.pickup.room).held.add(found.pickup.item);
        this.relays.get(world)?.push(...found.pickup.relays);
        this.turn(t => t.when === 'take' && t.by === object);
        return this;
    }
    /** The game's clock runs on: what waits is shown. */
    wait(): this {
        this.hints.forEach((state, no) => state === HINT_STATE.waiting && (this.hints[no] = HINT_STATE.shown));
        return this;
    }
    /** What the place is for: the fight there, its upgrade, the ride on to the next world. */
    reach(p: StoryPlace): void {
        for (const [world, room] of ON_THE_WAY[p.id] ?? []) this.visit(world, room);
        /* the last fight at the temple waits for all twelve artifacts */
        if (p.id === 'artifact-temple') this.visit(p.world, p.room);
        else this.win(p.world, p.room);
        if (p.upgrade) this.take(p.world, p.upgrade.object);
        for (const [world, object] of TAKEN_BESIDE[p.id] ?? []) this.take(world, object);
        /* the rooms past it whose scripts raise the next hint */
        for (const [world, room] of THEN_THROUGH[p.id] ?? []) this.visit(world, room);
    }
    state(): GameState {
        const raw = readPrimeRaw(
            fakePrimeMemory(
                fakePrimeMem1({
                    mlvl: PRIME_WORLDS.find(w => w.id === this.world)?.mlvl ?? 0,
                    worlds: PRIME_WORLDS.map(w => ({ mlvl: w.mlvl, areas: w.rooms, visited: [...(this.been.get(w.id) ?? [])], relays: this.relays.get(w.id) ?? [] })),
                    items: Object.fromEntries([...this.held].map(no => [no, [1, 1]])),
                    hints: this.hints,
                }),
            ),
        );
        if (!raw) throw new Error('no read');
        return primeState(raw, 1);
    }
    get next(): string | undefined {
        return nextIn(this.state());
    }
}
const nextIn = (s: GameState) => findNextStep(walkthrough, s, createEvaluationContext(catalogue, s))?.step.id;
const missionIn = (s: GameState, id: string) => {
    const mission = catalogue.missions.find(m => m.id === id);
    if (!mission) throw new Error(`no mission ${id}`);
    const ctx = createEvaluationContext(catalogue, s);
    return isMissionAvailable(mission, s, ctx) ? getMissionStatus(mission, s, ctx) : 'locked';
};
/* the place after which a skipped one is behind, where that isn't the very next: until then its hints
 * say no more than a boss beaten or an elevator ridden early would */
const GOES_ON_AFTER: Readonly<Record<string, string>> = {
    sunchamber: 'phendrana-elevator',
    'gravity-chamber': 'central-dynamo',
    'geothermal-core': 'elite-quarters',
    /* nothing but the suit or the crater, past the end of this list */
    'elite-quarters': 'never',
};
const landed = () => {
    return new Play().visit('space-pirate-frigate', 25).visit('tallon-overworld', 0);
};
const placeOf = (id: string | undefined) => STORY.find(p => p.id === id);
const hiddenIn = (s: GameState, when: Condition | undefined) => when !== undefined && evaluate(when, s, createEvaluationContext(catalogue, s)) === 'unmet';
const met = (c: Condition, s: GameState) => evaluate(c, s) === 'met';

/* what a tip can say and the upgrade that takes, with the word a side place's Needs line has for it */
const ASKS_FOR: ReadonlyArray<readonly [RegExp, string, string?]> = [
    [/shielded door|(?<!super )\bmissile/i, 'missile-launcher', 'Missiles'],
    [/super missile/i, 'super-missile'],
    [/charged beam|charge beam/i, 'charge-beam'],
    [/\broll\b|low opening/i, 'morph-ball', 'Bombs'],
    [/(?<!power )\bbomb(s|ing)?\b/i, 'morph-ball-bomb', 'Bombs'],
    [/power bomb/i, 'power-bomb'],
    [/\bboost/i, 'boost-ball'],
    [/magnetic track|tracks (line up|along)/i, 'spider-ball'],
    [/second jump/i, 'space-jump-boots'],
    [/conduit/i, 'thermal-visor'],
    [/conduit|purple door|wave beam/i, 'wave-beam'],
    [/white door/i, 'ice-beam'],
    [/plasma beam|red door|\bmelt/i, 'plasma-beam'],
    [/\bswing\b/i, 'grapple-beam'],
];

const steps = walkthrough.chapters.flatMap(c => c.steps);
const ITEM_NAMES = [...PRIME_UPGRADES, ...PRIME_ARTIFACTS];

describe('the table of places', () => {
    it("gives each of the game's 32 hints one place", () => {
        const all = [...STORY.flatMap(p => p.hints), ...SIDE_PLACES.flatMap(p => p.hints), ...SAVE_STATION_HINTS];
        expect(all.sort((a, b) => a - b)).toEqual(Array.from({ length: HINT_COUNT }, (_, i) => i));
    });

    it('goes on from each place to a later one, whatever its number', () => {
        STORY.forEach((p, i) => {
            for (const no of p.later ?? []) expect(STORY.findIndex(q => q.hints.includes(no)), p.id).toBeGreaterThan(i);
        });
    });

    it("takes no hint as a sign the place is behind that the disc touches before its upgrade is held", () => {
        STORY.forEach((p, i) => {
            for (const no of p.later ?? []) {
                const turns = HINT_TURNS.filter(t => t.hint === no);
                expect(turns.length, `${p.id}: hint ${no}`).toBeGreaterThan(0);
                for (const t of turns) {
                    const why = `${p.id}: hint ${no}, ${t.turn} in ${t.world} ${t.room}`;
                    const own = t.by === p.upgrade?.object || (t.world === p.world && t.room === p.room);
                    /* in the room itself only the prize will do, never the fight or the visit */
                    if (own) expect(t.when, why).toBe('take');
                    /* a way in that needs no upgrade: anyone can ride an elevator */
                    if (t.when === 'visit') expect(PRIME_WORLDS.find(w => w.id === t.world)?.lifts[t.room], why).toBeUndefined();
                    /* elsewhere, at a place the story comes to after this one */
                    const at = STORY.findIndex(q => q.upgrade?.object === t.by || (q.world === t.world && q.room === t.room));
                    if (!own && at >= 0) expect(at, why).toBeGreaterThan(i);
                }
            }
        });
    });

    it.each(STORY)('$id lists what its own words ask for', ({ title, text, needs }) => {
        for (const [phrase, item] of ASKS_FOR) if (phrase.test(`${title} ${text}`)) expect(needs ?? [], `${phrase}`).toContain(item);
    });

    it.each(SIDE_PLACES)('$id lists what its own words ask for', ({ text, needs }) => {
        for (const [phrase, , said] of ASKS_FOR) if (phrase.test(text)) expect(needs ?? '', `${phrase}`).toContain(said ?? 'nothing a side place asks for yet');
    });

    it.each(ERRANDS)('$id lists what its own words ask for, and is for what its room holds', ({ title, text, needs, item, object, world, room }) => {
        for (const [phrase, asked] of ASKS_FOR) if (phrase.test(`${title} ${text}`)) expect(needs ?? [], `${phrase}`).toContain(asked);
        const found = allPickups().find(a => a.worldId === world && a.pickup.object === object);
        expect([found?.pickup.room, found && namePickup(found.pickup).itemId]).toEqual([room, item]);
    });

    it('names every upgrade there as the pickups do', () => {
        for (const p of STORY) {
            if (!p.upgrade) continue;
            const { item, object } = p.upgrade;
            const found = allPickups().find(a => a.worldId === p.world && a.pickup.object === object);
            expect(found && namePickup(found.pickup).itemId, p.id).toBe(item);
        }
    });
});

/* the steps with nothing for the Map to mark, and why */
const NO_PIN: Readonly<Record<string, string>> = {
    'find-artifacts': 'twelve places, each with its own pin and its own row in the list',
};

describe('PRIME-11: Next names a place once the game has', () => {
    it('has a pin to show for every step, but those that name no one place', () => {
        const without = steps.filter(s => s.pinId === undefined).map(s => s.id);
        /* a look round is there because the game has named no place yet */
        expect(without.filter(id => !id.startsWith('before-'))).toEqual(Object.keys(NO_PIN));
        expect(without.filter(id => id.startsWith('before-'))).toEqual(STORY.map(p => `before-${p.id}`));
    });

    it('looks round while the hint waits, and names the place as it is shown', () => {
        const play = landed();
        for (const p of STORY) {
            /* two hints come with one pickup, so the second place is named while she is at the first */
            expect(play.next).toBe(p.id === 'elite-quarters' ? p.id : `before-${p.id}`);
            play.wait();
            expect(play.next).toBe(p.id);
            play.reach(p);
        }
    });

    it('names no room, upgrade or world in the look round that the player has not met', () => {
        const play = landed();
        for (const p of STORY) {
            const step = steps.find(s => s.id === `before-${p.id}`);
            if (!step) throw new Error(`no look for ${p.id}`);
            const state = play.state();
            const unmet = [
                ...STORY.filter(q => !met(placeNamed(q), state)).map(q => q.name),
                ...ITEM_NAMES.filter(i => !state.inventory?.includes(i.id)).map(i => i.name),
                ...PRIME_WORLDS.filter(w => (play.been.get(w.id)?.size ?? 0) === 0).map(w => w.name),
            ];
            expect(unmet.length).toBeGreaterThan(5);
            for (const words of [step.title, step.text]) expect(namesMatcher(unmet)(words), `${p.id}: ${words}`).toBe(false);
            play.wait().reach(p);
        }
    });

    it('PRIME-27: a step’s pictures are of what she holds by then, never of what the place gives', () => {
        const play = landed();
        const steps = walkthrough.chapters.flatMap(c => c.steps);
        for (const p of STORY) {
            for (const turn of ['before', 'due']) {
                if (turn === 'due') play.wait();
                const shown = steps.find(s => s.id === play.next)?.shows ?? [];
                for (const s of shown) if ('item' in s) expect(play.state().inventory, `${play.next ?? ''}, ${turn} ${p.id}`).toContain(s.item);
            }
            play.reach(p);
        }
        /* the whole story, twice a place: no budget, room for a loaded machine */
    }, 120_000);

    it('PRIME-26: a held item’s page names nothing she has yet to get', () => {
        const play = landed();
        const pages = catalogue.itemGuide ?? [];
        const early: string[] = [];
        for (const p of STORY) {
            const held = play.state().inventory ?? [];
            expect(held.length).toBeGreaterThan(0);
            const unheld = namesMatcher(ITEM_NAMES.filter(i => !held.includes(i.id)).map(i => i.name));
            for (const e of pages) if (e.item !== undefined && held.includes(e.item) && [e.summary ?? '', e.where ?? '', ...(e.uses ?? [])].some(unheld)) early.push(`${e.id}, before ${p.id}`);
            play.wait().reach(p);
        }
        expect(early).toEqual([]);
    });

    it('PRIME-10: the last fight lists every beam and visor it turns to', () => {
        expect(steps.find(s => s.pinId === 'next-last-fight')?.needs).toEqual(expect.arrayContaining(['wave-beam', 'ice-beam', 'plasma-beam', 'thermal-visor', 'x-ray-visor']));
    });

    it('names no upgrade in a place before it is taken, bar one it needs', () => {
        const play = landed();
        for (const p of STORY) {
            play.wait();
            const state = play.state();
            const unheld = ITEM_NAMES.filter(i => !state.inventory?.includes(i.id)).map(i => i.name);
            for (const words of [p.title, p.text]) expect(namesMatcher(unheld)(words), `${p.id}: ${words}`).toBe(false);
            for (const need of p.needs ?? []) expect(state.inventory, `${p.id} needs`).toContain(need);
            play.reach(p);
        }
    });
});

describe('PRIME-17: what the Quarantine Cave asks for is fetched first', () => {
    /* at the visor, with neither the Super Missile nor the Charge Beam: the cave's hint waits */
    const atTheVisor = () => {
        const play = landed();
        for (const p of STORY.slice(0, STORY.findIndex(p => p.id === 'research-core'))) play.wait().reach(p);
        return play.wait().visit('phendrana-drifts', 40).take('phendrana-drifts', 0x428011c);
    };
    const SUPER_MISSILE = ['phendrana-drifts', 0x1e02f6] as const;
    const CHARGE_BEAM = ['chozo-ruins', 0x290085] as const;

    it('marks the room of whichever is still missing, then the cave', () => {
        const play = atTheVisor();
        expect(play.next).toBe('before-quarantine-cave');
        expect(play.wait().next).toBe('observatory');
        expect(play.take(...SUPER_MISSILE).next).toBe('watery-hall');
        expect(play.take(...CHARGE_BEAM).next).toBe('quarantine-cave');
        const beamFirst = atTheVisor().wait().take(...CHARGE_BEAM);
        expect(beamFirst.next).toBe('observatory');
        expect(beamFirst.take(...SUPER_MISSILE).next).toBe('quarantine-cave');
        for (const e of ERRANDS) expect(steps.find(s => s.id === e.id), e.id).toMatchObject({ locationId: e.world, pinId: `next-${e.id}`, text: expect.stringContaining(e.id === 'observatory' ? 'on the way down to the visor' : e.name) });
    });

    it('holds back no name the step it shows needs, and shows each fetch only in its turn', () => {
        const unseen = (play: Play) => {
            const state = play.state();
            const ctx = createEvaluationContext(catalogue, state);
            return (['found', 'left'] as const).flatMap(level => unseenNames({ catalogue, state, ctx, level, isRevealed: () => false, unvisitedAreas: [] }));
        };
        const shown = (play: Play, id: string) => {
            const state = play.state();
            return evaluate(steps.find(s => s.id === id)?.revealWhen ?? { any: [] }, state, createEvaluationContext(catalogue, state));
        };
        const play = atTheVisor().wait();
        /* the Charge Beam's own hint isn't told yet: the cave's is what sends her to its room */
        play.hints[17] = HINT_STATE.never;
        expect([play.next, unseen(play).includes('Observatory'), unseen(play).includes('Watery Hall'), shown(play, 'watery-hall')]).toEqual(['observatory', false, true, 'unmet']);
        play.take(...SUPER_MISSILE);
        for (const state of [HINT_STATE.never, HINT_STATE.waiting]) {
            play.hints[17] = state;
            expect([play.next, unseen(play).includes('Watery Hall'), shown(play, 'watery-hall'), missionIn(play.state(), 'side-watery-hall')]).toEqual(['watery-hall', false, 'met', 'active']);
        }
    });

    it('sends nobody back who is past the cave without them, or has won its fight', () => {
        const won = atTheVisor().wait().win('phendrana-drifts', 24).wait();
        expect(won.next).toBe('quarantine-cave-prize');
        const cave = placeOf('quarantine-cave');
        if (cave?.upgrade) won.take(cave.world, cave.upgrade.object);
        expect(won.next).toBe('antechamber');
    });

    it('names neither room before the cave is named, nor what lies there before it is taken', () => {
        const play = atTheVisor();
        for (const e of ERRANDS) expect(hiddenIn(play.state(), steps.find(s => s.id === e.id)?.revealWhen), e.id).toBe(true);
        play.wait();
        const unheld = ['Super Missile', 'Charge Beam'];
        for (const e of ERRANDS) for (const words of [e.title, e.text]) expect(namesMatcher(unheld)(words), `${e.id}: ${words}`).toBe(false);
    });
});

describe('PRIME-12: the story in any order', () => {
    it.each(STORY.map((p, i) => [p.id, i] as const))('skipping %s, Next goes on once the story does', (id, skipped) => {
        const play = landed();
        STORY.forEach((p, i) => {
            if (i === skipped) return;
            play.wait().reach(p);
            const next = play.next?.replace('before-', '');
            const at = STORY.findIndex(q => q.id === next);
            const from = GOES_ON_AFTER[id];
            const goesOn = from === undefined ? skipped + 1 : from === 'never' ? STORY.length : STORY.findIndex(q => q.id === from);
            if (i > skipped) expect(next === id, `${id} after ${p.id}`).toBe(i < goesOn);
            /* never back to a place that is done */
            if (at >= 0) expect(at === skipped || at > i, `${next} after ${p.id}`).toBe(true);
        });
        /* the artifacts are left, whatever was skipped, but for the temple itself */
        const left: Record<string, string> = { 'artifact-temple': 'before-artifact-temple', 'elite-quarters': 'elite-quarters' };
        expect(play.next).toBe(left[id] ?? 'find-artifacts');
    });

    it('keeps the ruins first when an early ride drops the hint on the way out of them', () => {
        const play = landed();
        for (const p of STORY.slice(0, 2)) play.wait().reach(p);
        /* missiles alone open the way from the canyon to the caverns' elevator, and its far end */
        play.visit('tallon-overworld', 23).visit('magmoor-caverns', 16).visit('tallon-overworld', 23);
        expect(play.hints[11]).toBe(HINT_STATE.done);
        const missed = () => catalogue.missions.filter(m => m.id.startsWith('missed-') && missionIn(play.state(), m.id) !== 'locked').map(m => m.id);
        for (const p of STORY.slice(2, 5)) {
            expect([play.next?.replace('before-', ''), missed()]).toEqual([p.id, []]);
            play.wait().reach(p);
        }
        /* she has been in the caverns, so the way there is known */
        expect([play.next, missed()]).toEqual(['phendrana-elevator', []]);
        expect(met(placeNamed(STORY[5] ?? { hints: [], world: 'chozo-ruins', room: 0 }), play.state())).toBe(false);
    });

    it.each([
        ['sunchamber', 'chozo-ruins', 37],
        ['tallon-canyon', 'tallon-overworld', 6],
        ['quarantine-cave', 'phendrana-drifts', 24],
        ['elite-quarters', 'phazon-mines', 26],
    ] as const)('stays at %s between the fight and its prize', (id, world, room) => {
        const play = landed();
        for (const p of STORY.slice(0, STORY.findIndex(p => p.id === id))) play.wait().reach(p);
        play.wait().win(world, room).wait();
        /* the fight is over: the card says to pick up what it left, not that a hard one waits */
        const wonFight = id !== 'tallon-canyon';
        expect(play.next).toBe(wonFight ? `${id}-prize` : id);
        const step = steps.find(s => s.id === `${id}-prize`);
        if (wonFight) expect(step?.text).toMatch(/pick it up/i);
        else expect(step).toBeUndefined();
        expect(missionIn(play.state(), `missed-${id}`)).toBe('locked');
        const place = placeOf(id);
        if (place?.upgrade) play.take(place.world, place.upgrade.object);
        expect(play.next).not.toContain(id);
    });

    it('keeps the Gravity Chamber first when the ice doors take her to the mines early', () => {
        const play = landed();
        for (const p of STORY.slice(0, STORY.findIndex(p => p.id === 'gravity-chamber'))) play.wait().reach(p);
        play.wait().visit('tallon-overworld', 8).visit('tallon-overworld', 43).visit('phazon-mines', 0).visit('phazon-mines', 2);
        expect(play.wait().next).toBe('gravity-chamber');
        expect(missionIn(play.state(), 'missed-gravity-chamber')).toBe('locked');
        const suit = placeOf('gravity-chamber');
        if (suit) play.reach(suit);
        /* the mines are open already, so the wreck is no longer the way there */
        expect(play.wait().next).toBe('central-dynamo');
    });

    it('sends her on for the beam when the visor beyond it was taken first', () => {
        const play = landed();
        for (const p of STORY.slice(0, STORY.findIndex(p => p.id === 'geothermal-core'))) play.wait().reach(p);
        const grove = placeOf('life-grove');
        if (grove) play.wait().reach(grove);
        expect(play.wait().next).toBe('geothermal-core');
        expect(missionIn(play.state(), 'missed-geothermal-core')).toBe('locked');
    });

    it('done backwards, it never sends her to a place done with, or one the game has not named', () => {
        const play = landed();
        const done = new Set<string>();
        for (const p of [...STORY].reverse()) {
            play.wait().reach(p);
            done.add(p.id);
            const state = play.state();
            const next = placeOf(nextIn(state));
            if (next) expect([done.has(next.id), met(placeNamed(next), state)], `after ${p.id}`).toEqual([false, true]);
        }
        expect(play.next).toBe('find-artifacts');
    });

    it('on a save whose hints are all done, only the artifacts are left', () => {
        const play = landed().visit('tallon-overworld', 16);
        /* the two places only their own upgrade says is done */
        for (const p of STORY) if (p.upgrade && !p.later) play.take(p.world, p.upgrade.object);
        play.hints.fill(HINT_STATE.done);
        expect(play.next).toBe('find-artifacts');
    });
});

describe('PRIME-13: Missions', () => {
    it('lists no upgrade of the story while she takes them as they come', () => {
        const play = landed();
        const missed = catalogue.missions.filter(m => m.id.startsWith('missed-'));
        expect(missed).toHaveLength(STORY.filter(p => p.upgrade).length);
        for (const p of STORY) {
            play.wait().reach(p);
            const state = play.state();
            expect(missed.filter(m => missionIn(state, m.id) !== 'locked').map(m => m.id), `after ${p.id}`).toEqual([]);
        }
    });

    it.each(STORY.filter(p => p.upgrade).map(p => p.id))('keeps what she went on without at %s until she holds it', id => {
        const play = landed();
        const skipped = placeOf(id);
        for (const p of STORY) if (p !== skipped) play.wait().reach(p);
        /* the last one is only left behind for good at the crater */
        if (id === 'elite-quarters') play.visit('impact-crater', 0);
        expect(missionIn(play.state(), `missed-${id}`)).toBe('active');
        if (skipped) play.reach(skipped);
        expect(missionIn(play.state(), `missed-${id}`)).toBe('locked');
    });

    it('ends each quest left behind with what the place takes and gives, both behind "Show how"', () => {
        for (const p of STORY) {
            if (!p.upgrade) continue;
            const quest = catalogue.missions.find(m => m.id === `missed-${p.id}`);
            const names = (ids: readonly string[]) => ids.map(id => PRIME_UPGRADES.find(u => u.id === id)?.name).join(', ');
            expect(quest?.detail, p.id).toBe(`${p.text}${p.needs ? ` It takes: ${names(p.needs)}.` : ''} What you get: ${names([p.upgrade.item])}.`);
            expect([quest?.reward, quest?.needsText], p.id).toEqual([undefined, undefined]);
        }
    });

    it('counts the artifacts from the temple on', () => {
        const play = landed();
        expect(missionIn(play.state(), 'artifacts')).toBe('locked');
        play.visit('tallon-overworld', 16);
        expect(missionIn(play.state(), 'artifacts')).toBe('active');
        const artifacts = allPickups().filter(p => namePickup(p.pickup).kind === 'artifacts');
        for (const { worldId, pickup } of artifacts.slice(1)) play.take(worldId, pickup.object);
        expect([missionIn(play.state(), 'artifacts'), play.state().counters?.['artifacts']]).toEqual(['active', 11]);
        for (const { worldId, pickup } of artifacts.slice(0, 1)) play.take(worldId, pickup.object);
        expect([missionIn(play.state(), 'artifacts-found'), hiddenIn(play.state(), catalogue.missions.find(m => m.id === 'artifacts')?.when)]).toEqual(['done', true]);
    });

    it.each(SIDE_PLACES)('$name comes with its own hint', p => {
        const play = landed();
        const id = `side-${p.id}`;
        expect(missionIn(play.state(), id)).toBe('locked');
        for (const no of p.hints) play.hints[no] = HINT_STATE.waiting;
        expect(missionIn(play.wait().state(), id)).toBe('active');
        const listed = () => catalogue.missions.filter(m => m.title === p.name && !hiddenIn(play.state(), m.when));
        expect(listed().map(m => [m.id, m.reward])).toEqual([[id, undefined]]);
        play.take(p.world, p.object);
        /* only now is what was there named openly */
        const prize = allPickups().find(a => a.worldId === p.world && a.pickup.object === p.object);
        expect(catalogue.missions.find(m => m.id === id)?.detail).toContain(`What you get: ${prize ? namePickup(prize.pickup).name : ''}.`);
        expect(listed().map(m => [m.id, m.reward])).toEqual([[`${id}-found`, prize && namePickup(prize.pickup).name]]);
        expect(missionIn(play.state(), `${id}-found`)).toBe('done');
    });

    it('lists what is left before what is found', () => {
        const isFound = catalogue.missions.map(m => m.id.endsWith('-found'));
        expect(isFound.indexOf(true)).toBe(isFound.lastIndexOf(false) + 1);
        const play = landed();
        for (const p of STORY) play.wait().reach(p);
        const [first] = SIDE_PLACES;
        if (first) play.take(first.world, first.object);
        const state = play.state();
        const shown = catalogue.missions.filter(m => m.group === 'side' && !hiddenIn(state, m.when) && missionIn(state, m.id) !== 'locked').map(m => missionIn(state, m.id));
        expect(shown).toContain('active');
        expect(shown.slice(shown.indexOf('done'))).toEqual(shown.filter(s => s === 'done'));
    });
});

describe('PRIME-14: before the first hint and after the last', () => {
    it('the frigate goes by the rooms she has been in', () => {
        const play = new Play().visit('space-pirate-frigate', 0);
        expect(play.next).toBe('explore-frigate');
        expect(play.visit('space-pirate-frigate', 25).next).toBe('leave-frigate');
        expect(play.visit('tallon-overworld', 0).next).toBe('before-chozo-elevator');
    });

    it('PRIME-14: how the last fight is won is told in it, and by no step on the way there', () => {
        const steps = walkthrough.chapters.find(c => c.id === 'crater')?.steps ?? [];
        const [fight, ...others] = [...steps].reverse();
        expect(others.length).toBeGreaterThan(0);
        for (const s of others) expect(s.text, s.id).not.toMatch(/\b(beams?|visors?|fight|weak|shoot)\b/i);
        expect(fight?.text).toMatch(HOW_TO_WIN);
        expect(fight?.revealWhen).toEqual(others[0]?.done);
    });

    it('the end goes by the artifacts and the crater', () => {
        const play = landed();
        for (const p of STORY) play.wait().reach(p);
        expect(play.next).toBe('find-artifacts');
        for (const { worldId, pickup } of allPickups()) if (namePickup(pickup).kind === 'artifacts') play.take(worldId, pickup.object);
        expect(play.next).toBe('bring-artifacts');
        expect(play.visit('impact-crater', 0).next).toBe('cross-crater');
        expect(play.visit('impact-crater', 11).next).toBe('last-fight');
    });
});
