/*! Derived from projectPiki/pikmin (CC0-1.0): the numbers of the kinds of creature and boss (TekiTypes, BossID), the lists they are kept in (MonoObjectMgr, BossMgr), how many creatures there is room for (TekiMgr), when a snagret is under the ground (SnakeAi) and what their life gauge is filled from (BTeki::refresh2d, Boss::updateBoss) */
import { actorLabelToSlug, type Bytes, type EnemyActor } from '@mabelguide/sdk';
import { Unread, type Mem1Reader } from '../gamecube/mem1.js';
import { PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S } from './addresses.js';
import { creatureTitle, type CreatureId } from './guide/creature-notes.js';
import { linked, type Vec } from './reads.js';
import { SURPRISES } from './met.js';

/*
 * The creatures of the area he is in, each where it stands with what is left of it. A list holds
 * more than creatures: the pellet flowers, the jets of fire and what a clamclamp holds are left out.
 */

export interface Creature {
    readonly id: string;
    readonly is: CreatureId;
    /** its own name, where its page in Ref tells of more than one */
    readonly name?: string | undefined;
    readonly at: Vec;
    /** what its life gauge shows; null for one that has none */
    readonly health: { readonly left: number; readonly full: number } | null;
}

/** By the game's number for a creature. */
export const CREATURES: ReadonlyMap<number, CreatureId> = new Map([
    [0, 'wollywog'],
    [3, 'dwarf-bulborb'],
    [4, 'spotty-bulborb'],
    [6, 'honeywisp'],
    [8, 'breadbug'],
    [9, 'puffstool'],
    [10, 'clamclamp'],
    [11, 'snitchbug'],
    [15, 'fiery-blowhog'],
    [16, 'puffy-blowhog'],
    [17, 'cannon-beetle'],
    [18, 'sheargrub'],
    [19, 'sheargrub'],
    [20, 'shearwig'],
    [22, 'smoky-progg'],
    [24, 'mamuta'],
    [25, 'wogpole'],
    [30, 'water-dumple'],
    [31, 'dwarf-bulbear'],
    [32, 'spotty-bulbear'],
    [33, 'wollywog'],
]);

/** By the game's number for what it runs as a boss: a list of its own for each. */
export const BIG_ONES: ReadonlyMap<number, CreatureId> = new Map([
    [0, 'long-legs'],
    [1, 'snagret'],
    [2, 'goolix'],
    [3, 'emperor'],
    [4, 'flint-beetle'],
    [9, 'snagret'],
]);

/** The game's own names of two that share a page, by number. */
const NAMES: ReadonlyMap<number, string> = new Map([
    [0, 'Yellow Wollywog'],
    [18, 'Female Sheargrub'],
    [19, 'Male Sheargrub'],
    [33, 'Wollywog'],
]);

/* it only gets knocked about: its health is a number nobody is meant to see */
const NO_GAUGE: CreatureId = 'flint-beetle';
/* the lists of those that wait under the ground, alive and shown as far as the game's own marks go: only the shadow tells */
const DIGS: ReadonlySet<number> = new Set([1, 9]);
const IN_USE = 0;
const WORD = 4;
/* the game makes the list with this many places, in every area */
const ROOM = 80;
/* the last field read of each, and the word it takes */
const CREATURE_BYTES = O.e_marks + WORD;
const BIG_BYTES = O.g_full + WORD;
const FROM = O.t_health;

const vecIn = (b: Bytes, at: number): Vec => [b.readFloatBE(at - FROM), b.readFloatBE(at + WORD - FROM), b.readFloatBE(at + 2 * WORD - FROM)];

/** What each kind has when well, by its number. */
function readFull(r: Mem1Reader, list: number, kinds: readonly number[]): Map<number, number> {
    const follow = (from: readonly number[]): number[] => r.many(from, WORD).map(b => b.readUInt32BE(0));
    const settings = follow(kinds.map(k => list + O.q_settings + k * WORD));
    const numbers = follow(follow(follow(settings.map(at => at + O.q_numbers)).map(at => at + O.q_floats)));
    return new Map(kinds.map((kind, i) => [kind, r.many(numbers, WORD)[i]?.readFloatBE(0) ?? 0]));
}

const isUp = (marks: number): boolean => (marks & O.MARK_SHADOW) !== 0 && (marks & O.MARK_ALIVE) !== 0;

function readSmall(r: Mem1Reader): Creature[] {
    const list = r.u32(S.creatures);
    if (list === 0) return [];
    const most = r.u32(list + O.q_most);
    if (most > ROOM) throw new Unread(`pikmin: room for ${most} creatures, not ${ROOM}`);
    if (most === 0) return [];
    const [things, states] = [r.bytes(r.u32(list + O.q_things), most * WORD), r.bytes(r.u32(list + O.q_states), most * WORD)];
    const used = Array.from({ length: most }, (_, i) => i).filter(i => states.readInt32BE(i * WORD) === IN_USE);
    const found = r
        .many(used.map(i => things.readUInt32BE(i * WORD) + FROM), CREATURE_BYTES - FROM)
        .flatMap((b, n) => {
            const kind = b.readUInt32BE(O.e_kind - FROM);
            const is = CREATURES.get(kind);
            /* one still in the ground is his to run into */
            return is === undefined || !isUp(b.readUInt32BE(O.e_marks - FROM)) ? [] : [{ no: used[n] ?? 0, kind, is, at: vecIn(b, O.t_position), gauge: (b.readUInt32BE(O.e_marks - FROM) & O.MARK_GAUGE) !== 0, left: b.readFloatBE(0) }];
        });
    const full = readFull(r, list, [...new Set(found.map(c => c.kind))]);
    return found.map(({ no, kind, is, at, gauge, left }) => ({ id: `creature-${no}`, is, name: NAMES.get(kind), at, health: gauge ? healthOf(left, full.get(kind) ?? 0) : null }));
}

function readBig(r: Mem1Reader): Creature[] {
    const list = r.u32(S.bigOnes);
    if (list === 0) return [];
    const lists = r.u32(list + O.q_big);
    return [...BIG_ONES].flatMap(([no, is]) => {
        const things = linked(r, r.u32(lists + no * O.q_bigBytes + O.q_bigFirst), O.o_next).map(link => r.u32(link + O.o_thing));
        return r.many(things.map(at => at + FROM), BIG_BYTES - FROM).flatMap((b, i) => {
            const isThere = b.readUInt8(O.g_alive - FROM) !== 0 && b.readUInt8(O.g_visible - FROM) !== 0 && b.readFloatBE(O.t_size - FROM) > 0;
            const isUnder = DIGS.has(no) && b.readUInt8(O.g_shadow - FROM) === 0;
            return isThere && !isUnder ? [{ id: `big-${no}-${i}`, is, at: vecIn(b, O.t_position), health: is === NO_GAUGE ? null : healthOf(b.readFloatBE(O.g_left - FROM), b.readFloatBE(O.g_full - FROM)) }] : [];
        });
    });
}

const healthOf = (left: number, full: number): Creature['health'] => (full > 0 ? { left, full } : null);

export const readCreatures = (r: Mem1Reader): Creature[] => [...readSmall(r), ...readBig(r)];

const isSurprise = (is: CreatureId): boolean => SURPRISES.some(s => s.id === is);
/** What the Map calls one he has not met. */
export const NOT_MET = '?';

/** As the Map draws them: a surprise he hasn't met has no name and no card. */
export function enemiesOf(creatures: readonly Creature[], met: ReadonlySet<string>): EnemyActor[] {
    return creatures.map(({ id, is, name, at: [x, y, z], health }) => {
        const surprise = isSurprise(is);
        const title = creatureTitle(is);
        const known = !surprise || met.has(is);
        return {
            id,
            label: known ? (name ?? title) : NOT_MET,
            ...(known ? { notes: actorLabelToSlug(name ?? title) } : {}),
            x,
            y,
            z,
            ...(health ? { health: { left: Math.max(0, Math.round(health.left)), full: Math.round(health.full) } } : {}),
            ...(surprise ? { boss: true as const } : {}),
        };
    });
}
