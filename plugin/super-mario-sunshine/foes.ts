/*! Derived from doldecomp/sms (CC0-1.0): the lists of creatures a stage keeps (TConductor, TObjManager), what each creature's marks say (TLiveActor, TSpineEnemy) and how Shadow Mario's life is kept and drawn (TEMario, TEnemyMario) */
import { actorLabelToSlug, type EnemyActor, type NpcActor } from '@mabelguide/sdk';
import { Unread, type Mem1Reader } from '../gamecube/mem1.js';
import { RUNNER, SUNSHINE_OFFSETS as O, SUNSHINE_SYMBOLS as S, UNSEEN } from './addresses.js';
import { CREATURE_OF, CREATURES, PETEY, RUNNER_TABLE, SHADOW_MARIO, type Creature } from './creatures.js';

/*
 * The creatures of the stage. The stage's conductor keeps a list of managers, each with an array of
 * all it can have at once, made or not: one not in play, beaten or passing for something else says so
 * in its marks, and is left out.
 */

export interface LiveFoe {
    readonly id: string;
    readonly name: string;
    readonly at: readonly [number, number, number];
    /** what is left of it, where the game counts that; null for the rest */
    readonly health: { readonly left: number; readonly full: number } | null;
}

export interface Creatures {
    readonly foes: readonly LiveFoe[];
    /** who races Mario, while he is there */
    readonly rival: LiveFoe | null;
}

const WORD = 4;
const NODE_BYTES = 3 * WORD;
/* more than any stage has: a list that goes on longer is being changed */
const MOST_NODES = 200;
const MOST_CREATURES = 300;
const THREE = 3;
const PLATES = 4;
const TEETH = 8;
/* a tooth is clean at its last point */
const CLEAN = 1;
/* from the third on they are small, and many */
const SMALL_ONES = 3;
const FROM = O.c_position;
const CREATURE_BYTES = O.c_hits + 1 - FROM;
const MANAGER_FROM = O.g_count;
const MANAGER_BYTES = O.g_settings + WORD - MANAGER_FROM;

/** What a list holds: a count, then a ring of nodes that ends where it began. */
function listed(r: Mem1Reader, list: number): number[] {
    const end = list + O.l_ring;
    const out: number[] = [];
    for (let at = r.u32(end); at !== end; ) {
        if (at === 0 || out.length === MOST_NODES) throw new Unread('super-mario-sunshine: a list without an end');
        const node = r.bytes(at, NODE_BYTES);
        out.push(node.readUInt32BE(O.l_value));
        at = node.readUInt32BE(0);
    }
    return out;
}

interface Made {
    readonly at: number;
    /** its manager's settings; null for one on its own */
    readonly settings: number | null;
}

function madeBy(r: Mem1Reader, conductor: number): Made[] {
    const managers = r.many(listed(r, conductor + O.k_enemies).map(at => at + MANAGER_FROM), MANAGER_BYTES);
    const kept = managers.flatMap(m => {
        const count = m.readUInt32BE(0);
        if (count > MOST_CREATURES) throw new Unread(`super-mario-sunshine: a manager of ${count}`);
        if (count === 0) return [];
        const array = r.bytes(m.readUInt32BE(O.g_array - MANAGER_FROM), count * WORD);
        const settings = m.readUInt32BE(O.g_settings - MANAGER_FROM);
        return Array.from({ length: count }, (_, i): Made => ({ at: array.readUInt32BE(i * WORD), settings }));
    });
    return [...kept, ...listed(r, conductor + O.k_alone).map((at): Made => ({ at, settings: null }))].filter(m => m.at !== 0);
}

/** What is left of a boss, by its own way of counting; null where it says nothing of how the fight goes. */
function healthOf(r: Mem1Reader, { gauge }: Creature, { at, settings }: Made, hits: number): LiveFoe['health'] {
    switch (gauge) {
        case undefined: return null;
        case 'splits': return null;
        case 'three': return { left: hits, full: THREE };
        case 'settings': return settings === null ? null : { left: hits, full: r.u8(settings + O.s_hits) };
        case 'plates': return { left: PLATES - r.u32(at + O.b_broken), full: PLATES };
        case 'teeth': {
            const teeth = r.bytes(at + O.b_teeth, TEETH * WORD);
            const points = r.many(Array.from({ length: TEETH }, (_, i) => teeth.readUInt32BE(i * WORD) + O.t_points), WORD);
            return { left: points.filter(p => p.readInt32BE(0) > CLEAN).length, full: TEETH };
        }
        default: return gauge satisfies never;
    }
}

const isGiven = (health: LiveFoe['health']): boolean => health === null || (health.left > 0 && health.left <= health.full);

/** Shadow Mario and whoever races Mario are made alike; null while he is neither seen nor chased. */
function readRunner(r: Mem1Reader, foe: Omit<LiveFoe, 'name' | 'health'>, at: number): { readonly races: boolean; readonly who: LiveFoe } | null {
    const own = r.u32(at + O.e_own);
    const now = r.bytes(own + O.r_doing, 2 * 2);
    if (RUNNER.away.has(now.readUInt16BE(0))) return null;
    if (r.u32(own + O.r_look) !== 0) return { races: true, who: { ...foe, name: 'Il Piantissimo', health: null } };
    const full = r.bytes(r.u32(own + O.r_settings) + O.r_waterMost, 2).readInt16BE(0);
    const health = { left: now.readInt16BE(2), full };
    return { races: false, who: { ...foe, name: SHADOW_MARIO, health: isGiven(health) ? health : null } };
}

/** Every creature that is there to be met; undefined before the stage has made them, which is not the same as none. */
export function readCreatures(r: Mem1Reader): Creatures | undefined {
    const conductor = r.u32(S.conductor);
    if (conductor === 0) return undefined;
    const made = madeBy(r, conductor);
    const tables = r.many(made.map(m => m.at), WORD).map(b => b.readUInt32BE(0));
    const known = made.flatMap((m, i) => {
        const table = tables[i] ?? 0;
        const creature = CREATURE_OF.get(table);
        return creature || table === RUNNER_TABLE ? [{ ...m, creature }] : [];
    });
    const foes: LiveFoe[] = [];
    let rival: LiveFoe | null = null;
    r.many(known.map(k => k.at + FROM), CREATURE_BYTES).forEach((b, i) => {
        const k = known[i];
        if (!k || (b.readUInt32BE(O.c_marks - FROM) & UNSEEN) !== 0) return;
        const foe = { id: `foe-${k.at.toString(16)}`, at: [b.readFloatBE(0), b.readFloatBE(WORD), b.readFloatBE(2 * WORD)] as const };
        if (!k.creature) {
            const runner = readRunner(r, foe, k.at);
            if (runner?.races) rival = runner.who;
            else if (runner) foes.push(runner.who);
            return;
        }
        if (k.creature.gauge === 'splits' && r.u32(k.at + O.b_split) >= SMALL_ONES) return;
        const health = healthOf(r, k.creature, k, b.readUInt8(O.c_hits - FROM));
        if (health && health.left <= 0) return;
        foes.push({ ...foe, name: k.creature.name, health: isGiven(health) ? health : null });
    });
    return { foes, rival };
}

const BOSSES: ReadonlySet<string> = new Set([SHADOW_MARIO, ...CREATURES.flatMap(c => (c.boss ? [c.name] : []))]);

/** As the Map draws them. Petey sits on the windmill an episode before anybody is told of him. */
export const enemiesOf = ({ foes }: Creatures, { peteyWaits }: { readonly peteyWaits: boolean }): EnemyActor[] =>
    foes
        .filter(f => !(peteyWaits && f.name === PETEY))
        .map(({ id, name, at: [x, y, z], health }) => ({ id, label: name, notes: actorLabelToSlug(name), x, y, z, ...(health ? { health } : {}), ...(BOSSES.has(name) ? { boss: true as const } : {}) }));

export const rivalOf = ({ rival }: Creatures): NpcActor[] => (rival ? [{ id: rival.id, label: rival.name, x: rival.at[0], y: rival.at[1], z: rival.at[2] }] : []);
