import type { GameState } from '@mabelguide/sdk';
import { HINT_STATE } from '../../metroid/hints.js';
import { ERRANDS, STORY, type Errand, type StoryPlace } from '../guide/story.js';
import { PRIME2_PICKUPS } from '../pickups.js';
import { HINT_COUNT, prime2State, readPrime2Raw } from '../source.js';
import { PRIME2_WORLDS, type Prime2WorldId } from '../worlds.js';
import { fakePrime2Mem1, fakePrime2Memory } from './fake-prime2.js';
import { HINT_TURNS, type HintTurn } from './hint-turns.js';

/*
 * A game under way: what its memory holds, changed as the player does things, by the disc's own
 * table of what raises and drops a hint. Read back through the pack's own source.
 */
/** what the disc's spawn points leave her after the theft, by item number */
const KEPT = [0x00, 0x08, 0x09, 0x0c, 0x0f, 0x16];
/** what a talk gives, by the hint it raises: a translator, and the module with the first */
const GIVEN: Readonly<Record<number, readonly number[]>> = { 4: [0x61, 0x6b], 6: [0x62], 19: [0x63], 32: [0x64] };

export class Play {
    readonly hints = Array.from({ length: HINT_COUNT }, (): number => HINT_STATE.never);
    readonly held = new Set<number>(KEPT);
    readonly been = new Map<Prime2WorldId, Set<number>>(PRIME2_WORLDS.map(w => [w.id, new Set<number>()]));
    readonly relays = new Map<Prime2WorldId, number[]>(PRIME2_WORLDS.map(w => [w.id, []]));
    world: Prime2WorldId = 'temple-grounds';

    /** A raise counts only from never; a drop is for good, raised or not. */
    private turn(does: (t: HintTurn) => boolean): this {
        for (const t of HINT_TURNS) {
            if (!does(t) || (t.unlessHeld !== undefined && this.held.has(t.unlessHeld))) continue;
            if (t.turn === 'drop') this.hints[t.hint] = HINT_STATE.done;
            else if (this.hints[t.hint] === HINT_STATE.never) {
                this.hints[t.hint] = HINT_STATE.waiting;
                for (const no of GIVEN[t.hint] ?? []) this.held.add(no);
            }
        }
        return this;
    }
    visit(world: Prime2WorldId, room: number): this {
        this.world = world;
        this.been.get(world)?.add(room);
        return this.turn(t => t.when === 'visit' && t.world === world && t.room === room);
    }
    /**
     * The talk, the scan, the portal or the fight the story sends her there for, before anything is
     * taken. She comes to some rooms several times: each time drops its own hint and raises the next.
     */
    do(p: StoryPlace): this {
        const here = HINT_TURNS.filter(t => t.when === 'do' && t.world === p.world && t.room === p.room);
        const since = p.hint ?? (p.raises ?? 0) - 1;
        const raised = Math.min(...here.filter(t => t.turn === 'raise' && t.hint > since).map(t => t.hint));
        return this.visit(p.world, p.room).turn(t => here.includes(t) && (t.turn === 'raise' ? t.hint === raised : t.hint === p.hint));
    }
    take(world: Prime2WorldId, object: number): this {
        const found = PRIME2_PICKUPS[world].find(p => p.object === object);
        if (!found) throw new Error(`no pickup 0x${object.toString(16)}`);
        this.visit(world, found.room).held.add(found.item);
        this.relays.get(world)?.push(found.relay);
        return this.turn(t => t.when === 'take' && t.taken === object);
    }
    fetch(e: Errand): this {
        return this.take(e.world, e.upgrade.object);
    }
    /** Everything the place is for. */
    reach(p: StoryPlace): this {
        this.do(p);
        return p.upgrade ? this.take(p.world, p.upgrade.object) : this;
    }
    /** The story up to that place, as it is meant to go; all of it with none named. */
    upTo(id?: string): this {
        const end = id === undefined ? STORY.length : STORY.findIndex(p => p.id === id);
        if (end < 0) throw new Error(`no place ${id}`);
        for (const p of STORY.slice(0, end)) {
            for (const e of p.errands ?? []) this.fetch(e);
            this.reach(p);
        }
        return this;
    }
    state(): GameState {
        const raw = readPrime2Raw(
            fakePrime2Memory(
                fakePrime2Mem1({
                    mlvl: PRIME2_WORLDS.find(w => w.id === this.world)?.mlvl ?? 0,
                    worlds: PRIME2_WORLDS.map(w => ({ mlvl: w.mlvl, areas: w.rooms, visited: [...(this.been.get(w.id) ?? [])], relays: this.relays.get(w.id) ?? [] })),
                    items: Object.fromEntries([...this.held].map(no => [no, [1, 1]])),
                    hints: this.hints,
                }),
            ),
        );
        if (!raw) throw new Error('no read');
        return prime2State(raw, 1);
    }
}

/** Every room of every world, with nothing held and no hint raised: the most the map alone can tell. */
export function everywhere(): Play {
    const play = new Play();
    for (const w of PRIME2_WORLDS) for (let i = 0; i < w.rooms; i++) play.been.get(w.id)?.add(i);
    return play;
}
export const errandOf = (id: string): Errand => {
    const found = ERRANDS.find(e => e.id === id);
    if (!found) throw new Error(`no errand ${id}`);
    return found;
};
export const placeOf = (id: string): StoryPlace => {
    const found = STORY.find(p => p.id === id);
    if (!found) throw new Error(`no place ${id}`);
    return found;
};
