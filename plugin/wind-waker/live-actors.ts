/*! Derived from zeldaret/tww (CC0-1.0): the actor queue (f_op_actor_tag.cpp's g_fopAcTg_Queue, c_list.h, c_tag.h) and the actor's fields (f_op_actor.h's fopAc_ac_c) */
import type { Bytes, EnemyActor, NpcActor } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MEM1_END, MEM1_START, TWW_OFFSETS as O, TWW_SIZES, TWW_SYMBOLS } from './addresses.js';
import { TWW_ACTORS } from './actors.js';
import { enemyFight, type TwwFighter } from './enemy-health.js';

/*
 * The enemies and characters loaded now, from the game's queue of every actor (each actor's
 * actor_tag is a node in it, its tag data the actor itself), kept to those actors.ts names.
 */

/* the queue holds every actor of the loaded rooms: grass, pots, effects. The game's own heaps
 * can't hold this many; more means the walk is reading something else */
export const MAX_QUEUED_ACTORS = 2048;
/* the actor's fields the map needs end with health */
const ACTOR_READ_BYTES = O.health + 1;
const ANGLE_UNITS = 0x10000;
const NO_ROOM = -1;

export interface QueuedActor extends TwwFighter {
    readonly procId: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly angleY: number;
    readonly roomNo: number;
}

const hex = (n: number) => `0x${n.toString(16)}`;
const inMem1 = (at: number, bytes: number) => at >= MEM1_START && at + bytes <= MEM1_END;

/* the game adds and frees actors while the walk reads (cLs_Addition at the tail, cNd_SingleCut
 * clearing a freed node's next), so a walk can tear; a few back-to-back walks give one that
 * holds together, or the sample is dropped */
export const QUEUE_WALK_TRIES = 4;

type Walk = QueuedActor[] | 'torn' | null;

/** Where a session's last walk found its actors, never what they held: at most a queue's worth. */
export interface ActorPlaces {
    last: readonly number[];
}

/** Every actor in the queue, in its order, or null while a read fails or every walk tears (the
 * game changing the queue under it). A count no queue can hold throws. */
export function readActorQueue(memory: GameMemory, places: ActorPlaces = { last: [] }): QueuedActor[] | null {
    for (let i = 0; i < QUEUE_WALK_TRIES; i++) {
        const walk = walkQueue(memory, places);
        if (walk !== 'torn') return walk;
    }
    return null;
}

/* The actors where the last walk found them, in one read out of the sandbox: one each took a
 * crowded walk past the game's 1/30 s frame. One that can't be read is left out, and matters only
 * to a walk that comes to it; so does a sdk too old to read many at once. */
function fetchAhead(memory: GameMemory, places: readonly number[]): Map<number, Bytes> {
    const ahead = new Map<number, Bytes>();
    if (places.length === 0) return ahead;
    memory.readMany?.(places.map(BigInt), ACTOR_READ_BYTES).forEach((bytes, i) => {
        const at = places[i];
        if (bytes && at !== undefined) ahead.set(at, bytes);
    });
    return ahead;
}

/** One walk: torn when it doesn't hold together (a node outside MEM1, a tag that isn't its
 * actor's, more or fewer nodes than the queue's count). */
function walkQueue(memory: GameMemory, places: ActorPlaces): Walk {
    const list = memory.read(BigInt(TWW_SYMBOLS.g_fopAcTg_Queue), 12);
    if (!list) return null;
    const size = list.readInt32BE(O.listSize);
    if (size < 0 || size > MAX_QUEUED_ACTORS)
        throw new Error(`wind-waker: the actor queue holds ${size} actors, not 0..${MAX_QUEUED_ACTORS}`);
    const ahead = fetchAhead(memory, places.last);
    const walked: number[] = [];
    places.last = walked;
    const out: QueuedActor[] = [];
    let node = list.readUInt32BE(O.listHead);
    while (node !== 0) {
        if (out.length >= size) return 'torn';
        const actor = node - O.actorTag;
        if (!inMem1(node, TWW_SIZES.create_tag_class) || !inMem1(actor, ACTOR_READ_BYTES)) return 'torn';
        const bytes = ahead.get(actor) ?? memory.read(BigInt(actor), ACTOR_READ_BYTES);
        if (!bytes) return null;
        walked.push(actor);
        if (bytes.readUInt32BE(O.actorTag + O.tagData) !== actor) return 'torn';
        out.push({
            procId: bytes.readUInt32BE(O.procId),
            procName: bytes.readInt16BE(O.procName),
            x: bytes.readFloatBE(O.pos),
            y: bytes.readFloatBE(O.pos + 4),
            z: bytes.readFloatBE(O.pos + 8),
            angleY: bytes.readInt16BE(O.shapeAngle + 2),
            roomNo: bytes.readInt8(O.roomNo),
            param: bytes.readUInt32BE(O.param),
            health: bytes.readInt8(O.health),
            maxHealth: bytes.readInt8(O.maxHealth),
        });
        node = bytes.readUInt32BE(O.actorTag + O.nodeNext);
    }
    return out.length === size ? out : 'torn';
}

/** The queue's enemies, with what is left of them, and characters, each where it stands;
 * `roomIdOf` numbers its room as the map does. */
export function queuedCreatures(
    actors: readonly QueuedActor[],
    { roomIdOf, bossFightOn }: { roomIdOf: (roomNo: number) => number; bossFightOn: boolean },
): { enemies: EnemyActor[]; npcs: NpcActor[] } {
    const enemies: EnemyActor[] = [];
    const npcs: NpcActor[] = [];
    for (const a of actors) {
        const known = TWW_ACTORS.get(a.procName);
        if (!known) continue;
        if (![a.x, a.y, a.z].every(Number.isFinite))
            throw new Error(`wind-waker: ${known.label} (process ${hex(a.procId)}) stands at no number`);
        const creature = {
            id: `actor-${a.procId}`,
            label: known.label,
            x: a.x,
            y: a.y,
            z: a.z,
            headingDeg: ((a.angleY & 0xffff) / ANGLE_UNITS) * 360,
            ...(a.roomNo === NO_ROOM ? {} : { roomId: roomIdOf(a.roomNo) }),
        };
        if (known.kind === 'enemy') enemies.push({ ...creature, ...enemyFight(a, bossFightOn) });
        else npcs.push(creature);
    }
    return { enemies, npcs };
}
