import { createEvaluationContext, evaluate, findNextStep, getMissionStatus, isMissionAvailable, namesMatcher, type Condition, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { fakePrimeMem1, fakePrimeMemory } from '../fixtures/fake-prime.js';
import { PRIME_ARTIFACTS, PRIME_UPGRADES } from '../items.js';
import { catalogue } from '../pack.js';
import { allPickups, namePickup } from '../pickups.js';
import { HINT_STATE, primeState, readPrimeRaw } from '../source.js';
import { PRIME_WORLDS, type PrimeWorldId } from '../worlds.js';
import { placeNamed, SAVE_STATION_HINTS, SIDE_PLACES, STORY, type StoryPlace } from './story.js';
import { walkthrough } from './walkthrough.js';

/* PRIME-11 to PRIME-14: the story played through the pack's own source, on hand-made memory */

const HINTS = 32;
/** A game under way: what its memory holds, changed as the player does things. */
class Play {
    readonly hints = Array.from({ length: HINTS }, (): number => HINT_STATE.never);
    readonly held = new Set<number>([0, 5, 17, 20]);
    readonly been = new Map<PrimeWorldId, Set<number>>(PRIME_WORLDS.map(w => [w.id, new Set<number>()]));
    readonly relays = new Map<PrimeWorldId, number[]>(PRIME_WORLDS.map(w => [w.id, []]));
    world: PrimeWorldId = 'space-pirate-frigate';

    visit(world: PrimeWorldId, room: number): this {
        this.world = world;
        this.been.get(world)?.add(room);
        return this;
    }
    take(world: PrimeWorldId, object: number): void {
        const found = allPickups().find(p => p.worldId === world && p.pickup.object === object);
        if (!found) throw new Error(`no pickup 0x${object.toString(16)}`);
        this.visit(world, found.pickup.room).held.add(found.pickup.item);
        this.relays.get(world)?.push(...found.pickup.relays);
    }
    /** Raised, only from never: the game drops a hint for good. */
    raise(no: number): void {
        if (this.hints[no] === HINT_STATE.never) this.hints[no] = HINT_STATE.waiting;
    }
    /** The game's clock runs on: what waits is shown. */
    wait(): this {
        this.hints.forEach((state, no) => state === HINT_STATE.waiting && (this.hints[no] = HINT_STATE.shown));
        return this;
    }
    /** What the place is for: its hints dropped, its upgrade taken, the next hint raised. */
    reach(p: StoryPlace): void {
        this.visit(p.world, p.room);
        for (const no of p.hints) this.hints[no] = HINT_STATE.done;
        if (p.upgrade) this.take(p.world, p.upgrade.object);
        const lift = PRIME_WORLDS.find(w => w.id === p.world)?.lifts[p.room];
        if (lift) this.visit(lift, 0);
        for (const no of p.raises ?? []) this.raise(no);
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
const landed = () => {
    const play = new Play().visit('space-pirate-frigate', 25).visit('tallon-overworld', 0);
    play.raise(5);
    return play;
};
const placeOf = (id: string | undefined) => STORY.find(p => p.id === id);
const met = (c: Condition, s: GameState) => evaluate(c, s) === 'met';

const steps = walkthrough.chapters.flatMap(c => c.steps);
const ITEM_NAMES = [...PRIME_UPGRADES, ...PRIME_ARTIFACTS];

describe('the table of places', () => {
    it("gives each of the game's 32 hints one place", () => {
        const all = [...STORY.flatMap(p => p.hints), ...SIDE_PLACES.flatMap(p => p.hints), ...SAVE_STATION_HINTS];
        expect(all.sort((a, b) => a - b)).toEqual(Array.from({ length: HINTS }, (_, i) => i));
    });

    it('goes on from each place to a later one, whatever its number', () => {
        STORY.forEach((p, i) => {
            for (const no of p.raises ?? []) expect(STORY.findIndex(q => q.hints.includes(no)), p.id).toBeGreaterThan(i);
        });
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

describe('PRIME-11: Next names a place once the game has', () => {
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

describe('PRIME-12: the story in any order', () => {
    it.each(STORY.map((p, i) => [p.id, i] as const))('skipping %s, Next goes on once the story does', (id, skipped) => {
        const play = landed();
        STORY.forEach((p, i) => {
            if (i === skipped) return;
            play.wait().reach(p);
            const next = play.next?.replace('before-', '');
            const at = STORY.findIndex(q => q.id === next);
            if (i > skipped) expect(next, `after ${p.id}`).not.toBe(id);
            /* never back to a place that is done */
            if (at >= 0) expect(at === skipped || at > i, `${next} after ${p.id}`).toBe(true);
        });
        /* the artifacts are left, whatever was skipped, but for the temple itself */
        expect(play.next).toBe(id === 'artifact-temple' ? 'before-artifact-temple' : 'find-artifacts');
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
        expect(missionIn(play.state(), `missed-${id}`)).toBe('active');
        if (skipped) play.reach(skipped);
        expect(missionIn(play.state(), `missed-${id}`)).toBe('locked');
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
        expect(missionIn(play.state(), 'artifacts')).toBe('done');
    });

    it.each(SIDE_PLACES)('$name comes with its own hint', p => {
        const play = landed();
        const id = `side-${p.id}`;
        expect(missionIn(play.state(), id)).toBe('locked');
        for (const no of p.hints) play.raise(no);
        expect(missionIn(play.wait().state(), id)).toBe('active');
        play.take(p.world, p.object);
        expect(missionIn(play.state(), id)).toBe('done');
    });
});

describe('PRIME-14: before the first hint and after the last', () => {
    it('the frigate goes by the rooms she has been in', () => {
        const play = new Play().visit('space-pirate-frigate', 0);
        expect(play.next).toBe('explore-frigate');
        expect(play.visit('space-pirate-frigate', 25).next).toBe('leave-frigate');
        expect(play.visit('tallon-overworld', 0).next).toBe('before-chozo-elevator');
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
