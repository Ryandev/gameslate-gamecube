import { describe, expect, it } from 'vitest';
import { MEM1_START, TWW_OFFSETS as O, TWW_SYMBOLS } from './addresses.js';
import { FAKE_ACTORS_AT, fakeTwwMem1, fakeTwwMemory, type FakeActor, type FakeTww } from './fixtures/fake-tww.js';
import { MAX_QUEUED_ACTORS, queuedCreatures, readActorQueue } from './live-actors.js';

const BOKOBLIN = 0x00be;
const ARYLL = 0x0143;
const GRASS = 0x0021;

const actor = (i: number, procName: number, extra: Partial<FakeActor> = {}): FakeActor => ({
    at: FAKE_ACTORS_AT + i * 0x1000,
    procId: 100 + i,
    procName,
    pos: [10 * i, 5, -20 * i],
    ...extra,
});

const queueOf = (f: FakeTww) => readActorQueue(fakeTwwMemory(fakeTwwMem1(f)));

describe("the game's actor queue", () => {
    it('walks every actor in order, from each node to the actor it is part of', () => {
        const actors = queueOf({ actors: [actor(0, GRASS), actor(1, BOKOBLIN, { angleY: 0x4000, roomNo: 3 }), actor(2, ARYLL)] });
        expect(actors).toEqual([
            { procId: 100, procName: GRASS, x: 0, y: 5, z: -0, angleY: 0, roomNo: 0 },
            { procId: 101, procName: BOKOBLIN, x: 10, y: 5, z: -20, angleY: 0x4000, roomNo: 3 },
            { procId: 102, procName: ARYLL, x: 20, y: 5, z: -40, angleY: 0, roomNo: 0 },
        ]);
    });

    it('is empty with nothing queued', () => {
        expect(queueOf({})).toEqual([]);
    });

    it('refuses a queue whose count is past what the game can hold, or disagrees with its links', () => {
        expect(() => queueOf({ queueSize: MAX_QUEUED_ACTORS + 1 })).toThrow(/holds 2049 actors/);
        expect(() => queueOf({ queueSize: -1 })).toThrow(/holds -1 actors/);
        expect(() => queueOf({ actors: [actor(0, GRASS), actor(1, GRASS)], queueSize: 1 })).toThrow(/runs past its 1 actors/);
        expect(() => queueOf({ actors: [actor(0, GRASS)], queueSize: 2 })).toThrow(/says 2 actors and links 1/);
    });

    it("refuses a node outside MEM1, and a tag that isn't its actor's", () => {
        const mem = fakeTwwMem1({ actors: [actor(0, GRASS)] });
        new DataView(mem.buffer).setUint32(TWW_SYMBOLS.g_fopAcTg_Queue - MEM1_START + O.listHead, 0x90000000);
        expect(() => readActorQueue(fakeTwwMemory(mem))).toThrow(/node at 0x90000000 is outside MEM1/);
        expect(() => queueOf({ actors: [actor(0, GRASS, { tagData: 0x80123450 })] })).toThrow(/tags 0x80123450, not its actor/);
    });

    it("is null while the queue's own words can't be read", () => {
        const memory = fakeTwwMemory(fakeTwwMem1({ actors: [actor(0, GRASS)] }));
        expect(readActorQueue({ ...memory, read: () => null })).toBeNull();
        /* the list readable, an actor not */
        expect(readActorQueue({ ...memory, read: (a, n) => (a === BigInt(FAKE_ACTORS_AT) ? null : memory.read(a, n)) })).toBeNull();
    });

    it('reads the tag from the actor_tag the node is', () => {
        expect(O.actorTag + O.tagData).toBe(0xd0);
    });
});

describe('the enemies and characters in it', () => {
    it('TWW-27: keeps the ones actors.ts names, enemies apart from characters, each facing its way in its room', () => {
        const actors = queueOf({
            actors: [actor(0, GRASS), actor(1, BOKOBLIN, { angleY: -0x4000, roomNo: 3 }), actor(2, ARYLL, { roomNo: -1 })],
        });
        if (!actors) throw new Error('no read');
        expect(queuedCreatures(actors, room => room + 100)).toEqual({
            enemies: [{ id: 'actor-101', label: 'Bokoblin', x: 10, y: 5, z: -20, headingDeg: 270, roomId: 103 }],
            npcs: [{ id: 'actor-102', label: 'Aryll', x: 20, y: 5, z: -40, headingDeg: 0 }],
        });
    });

    it('refuses a creature standing at no number', () => {
        expect(() =>
            queuedCreatures([{ procId: 1, procName: BOKOBLIN, x: Number.NaN, y: 0, z: 0, angleY: 0, roomNo: 0 }], r => r),
        ).toThrow(/Bokoblin \(process 0x1\) stands at no number/);
    });
});
