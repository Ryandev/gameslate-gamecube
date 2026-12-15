/*! Derived from zeldaret/tww (CC0-1.0): the actor queue (f_op_actor_tag.cpp's g_fopAcTg_Queue, c_list.h, c_tag.h) and the actor's fields (f_op_actor.h's fopAc_ac_c) */
import type { EnemyActor, NpcActor } from '@gameslate/sdk';
import type { GameMemory } from '@gameslate/sdk/plugin';
import { MEM1_END, MEM1_START, TWW_OFFSETS as O, TWW_SIZES, TWW_SYMBOLS } from './addresses.js';
import { TWW_ACTORS } from './actors.js';

/*
 * The enemies and characters loaded now, from the game's queue of every actor (each actor's
 * actor_tag is a node in it, its tag data the actor itself), kept to those actors.ts names.
 */

/* the queue holds every actor of the loaded rooms: grass, pots, effects. The game's own heaps
 * can't hold this many; more means the walk is reading something else */
export const MAX_QUEUED_ACTORS = 2048;
/* the actor's fields the map needs end with shape_angle */
const ACTOR_READ_BYTES = O.shapeAngle + 6;
const ANGLE_UNITS = 0x10000;
const NO_ROOM = -1;

export interface QueuedActor {
    readonly procId: number;
    readonly procName: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly angleY: number;
    readonly roomNo: number;
}

const hex = (n: number) => `0x${n.toString(16)}`;
const inMem1 = (at: number, bytes: number) => at >= MEM1_START && at + bytes <= MEM1_END;

/** Every actor in the queue, in its order, or null while a read fails. A queue that doesn't hold
 * together (a node outside MEM1, a tag that isn't its actor's, more nodes than it says) throws. */
export function readActorQueue(memory: GameMemory): QueuedActor[] | null {
    const list = memory.read(BigInt(TWW_SYMBOLS.g_fopAcTg_Queue), 12);
    if (!list) return null;
    const size = list.readInt32BE(O.listSize);
    if (size < 0 || size > MAX_QUEUED_ACTORS)
        throw new Error(`wind-waker: the actor queue holds ${size} actors, not 0..${MAX_QUEUED_ACTORS}`);
    const out: QueuedActor[] = [];
    let node = list.readUInt32BE(O.listHead);
    while (node !== 0) {
        if (out.length >= size) throw new Error(`wind-waker: the actor queue runs past its ${size} actors`);
        if (!inMem1(node, TWW_SIZES.create_tag_class))
            throw new Error(`wind-waker: an actor queue node at ${hex(node)} is outside MEM1`);
        const actor = node - O.actorTag;
        const bytes = memory.read(BigInt(actor), ACTOR_READ_BYTES);
        if (!bytes) return null;
        const tagData = bytes.readUInt32BE(O.actorTag + O.tagData);
        if (tagData !== actor)
            throw new Error(`wind-waker: the actor queue node at ${hex(node)} tags ${hex(tagData)}, not its actor`);
        out.push({
            procId: bytes.readUInt32BE(O.procId),
            procName: bytes.readInt16BE(O.procName),
            x: bytes.readFloatBE(O.pos),
            y: bytes.readFloatBE(O.pos + 4),
            z: bytes.readFloatBE(O.pos + 8),
            angleY: bytes.readInt16BE(O.shapeAngle + 2),
            roomNo: bytes.readInt8(O.roomNo),
        });
        node = bytes.readUInt32BE(O.actorTag + O.nodeNext);
    }
    if (out.length !== size) throw new Error(`wind-waker: the actor queue says ${size} actors and links ${out.length}`);
    return out;
}

/** The queue's enemies and characters, each where it stands; `roomIdOf` numbers its room as the
 * map does. */
export function queuedCreatures(
    actors: readonly QueuedActor[],
    roomIdOf: (roomNo: number) => number,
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
        (known.kind === 'enemy' ? enemies : npcs).push(creature);
    }
    return { enemies, npcs };
}
