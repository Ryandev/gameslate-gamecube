import { actorLabelToSlug, guard, type Bytes, type EnemyActor } from '@mabelguide/sdk';
import type { Mem1Reader } from '../gamecube/mem1.js';
import { RE4_ENEMY as IS, RE4_OFFSETS as O, RE4_SIZES, RE4_SYMBOLS } from './addresses.js';
import { foeNamed, foeOf, hasGrowth, isWaiting, type FoeId } from './foes.js';

/*
 * The enemies of the room he is in, out of the game's own list of everybody in it. Only one the game
 * draws, alive, and no longer waiting to be found.
 */

export interface LiveFoe {
    readonly id: string;
    readonly foe: FoeId;
    readonly at: readonly [number, number, number];
    readonly turn: number;
    /** 0: the game doesn't say what it had at first */
    readonly health: { readonly left: number; readonly full: number };
}

/* more than any room has: a count past it isn't a list */
const MAX_ENEMIES = 256;
const WORD = 4;
const MANAGER_BYTES = O.em_stride + WORD;
/* an enemy is 3.5 KB, and what is read of it lies in two short runs */
const BODY = { from: O.e_position, bytes: O.e_type + 1 - O.e_position };
const LIFE = { from: O.e_health, bytes: O.e_carries + WORD - O.e_health };

const DRAWN_ALIVE = IS.exists | IS.drawn;
const isThere = (marks: number): boolean => (marks & (DRAWN_ALIVE | IS.leaving)) === DRAWN_ALIVE;

interface FoeBytes {
    readonly body: Bytes;
    readonly life: Bytes;
    readonly growth: Bytes;
}

/* what one gets when a growth comes out of him; the game leaves the full value he had before beside it */
const GROWTH_HEALTH = 3000;
function fullHealth(life: Bytes, grown: boolean, left: number): number {
    const full = grown ? GROWTH_HEALTH : life.readInt16BE(O.e_healthMax - LIFE.from);
    /* in some fights' second part there is more left than the full value says */
    return full >= left ? full : 0;
}

function foeIn({ body, life, growth }: FoeBytes, place: number): LiveFoe[] {
    const [b, l] = [(at: number): number => at - BODY.from, (at: number): number => at - LIFE.from];
    const kind = body.readUInt8(b(O.e_kind));
    const grown = hasGrowth(kind, growth.readUInt8(0));
    const foe = grown ? 'las-plagas' : foeOf({ kind, type: body.readUInt8(b(O.e_type)), carries: life.readUInt32BE(l(O.e_carries)) });
    const left = life.readInt16BE(l(O.e_health));
    const awake = (life.readUInt32BE(l(O.e_state)) & IS.awake) !== 0;
    if (foe === undefined || left <= 0 || isWaiting({ foe, kind, awake, step: [body.readUInt8(b(O.e_routine)), body.readUInt8(b(O.e_routinePart)), body.readUInt8(b(O.e_routineBegun))] })) return [];
    const p = b(O.e_position);
    return [
        {
            /* a place is used again for who comes next, so who it is goes into the name */
            id: `foe-${place}-${kind}-${life.readUInt8(l(O.e_entry))}`,
            foe,
            at: [body.readFloatBE(p), body.readFloatBE(p + WORD), body.readFloatBE(p + 2 * WORD)],
            turn: body.readFloatBE(b(O.e_turnY)),
            health: { left, full: fullHealth(life, grown, left) },
        },
    ];
}

/** Everybody to fight in the room now. */
export function readLiveFoes(r: Mem1Reader): LiveFoe[] {
    const manager = r.bytes(RE4_SYMBOLS.enemies, MANAGER_BYTES);
    const [list, count] = [manager.readUInt32BE(O.em_list), manager.readUInt32BE(O.em_count)];
    /* between two rooms there is no list */
    if (list === 0 || count === 0) return [];
    guard(count <= MAX_ENEMIES && manager.readUInt32BE(O.em_stride) === RE4_SIZES.enemy, () => `resident-evil-4: ${count} places for enemies`);
    const places = Array.from({ length: count }, (_, i) => ({ place: i, at: list + i * RE4_SIZES.enemy }));
    const marks = r.many(places.map(p => p.at + O.e_marks), WORD);
    const there = places.filter((_, i) => isThere(marks[i]?.readUInt32BE(0) ?? 0));
    const bodies = r.many(there.map(p => p.at + BODY.from), BODY.bytes);
    const lives = r.many(there.map(p => p.at + LIFE.from), LIFE.bytes);
    const growths = r.many(there.map(p => p.at + O.e_growth), 1);
    return there.flatMap(({ place }, i) => {
        const [body, life, growth] = [bodies[i], lives[i], growths[i]];
        return body && life && growth ? foeIn({ body, life, growth }, place) : [];
    });
}

const BOTH_HALVES: FoeId = 'bitores-mendez';
/* he comes apart into two enemies, and while the first is whole the other is no second one */
const oneMendez = (foes: readonly LiveFoe[]): LiveFoe[] => foes.filter((f, i) => f.foe !== BOTH_HALVES || foes.findIndex(x => x.foe === BOTH_HALVES) === i);

/** As the Map draws them. */
export const enemiesOf = (foes: readonly LiveFoe[], place: (at: LiveFoe['at'], turn: number) => Pick<EnemyActor, 'x' | 'y' | 'z' | 'headingDeg' | 'roomId'>): EnemyActor[] =>
    oneMendez(foes).map(({ id, foe, at, turn, health }) => {
        const { name, sort } = foeNamed(foe);
        return { id, label: name, notes: actorLabelToSlug(name), ...place(at, turn), health: { left: health.left, ...(health.full > 0 ? { full: health.full } : {}) }, ...(sort === 'boss' ? { boss: true as const } : {}) };
    });
