import type { GameMemory } from '@mabelguide/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { MEM1_START, TWW_OFFSETS as O, TWW_SYMBOLS } from './addresses.js';
import { FAKE_ACTORS_AT, fakeTwwMem1, fakeTwwMemory, type FakeActor, type FakeTww } from './fixtures/fake-tww.js';
import { MAX_QUEUED_ACTORS, QUEUE_WALK_TRIES, queuedCreatures, readActorQueue } from './live-actors.js';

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

/* an actor's fields as fake-tww writes them when a test says nothing of them */
const NO_HEALTH = { param: 0xffffffff, health: 0, maxHealth: 0 };

const queueOf = (f: FakeTww) => readActorQueue(fakeTwwMemory(fakeTwwMem1(f)));

describe("the game's actor queue", () => {
    it('walks every actor in order, from each node to the actor it is part of', () => {
        const actors = queueOf({ actors: [actor(0, GRASS), actor(1, BOKOBLIN, { angleY: 0x4000, roomNo: 3, param: 0xffff5a62, health: -3, maxHealth: 7 }), actor(2, ARYLL)] });
        expect(actors).toEqual([
            { procId: 100, procName: GRASS, x: 0, y: 5, z: -0, angleY: 0, roomNo: 0, ...NO_HEALTH },
            { procId: 101, procName: BOKOBLIN, x: 10, y: 5, z: -20, angleY: 0x4000, roomNo: 3, param: 0xffff5a62, health: -3, maxHealth: 7 },
            { procId: 102, procName: ARYLL, x: 20, y: 5, z: -40, angleY: 0, roomNo: 0, ...NO_HEALTH },
        ]);
    });

    it('is empty with nothing queued', () => {
        expect(queueOf({})).toEqual([]);
    });

    it('refuses a count no queue can hold', () => {
        expect(() => queueOf({ queueSize: MAX_QUEUED_ACTORS + 1 })).toThrow(/holds 2049 actors/);
        expect(() => queueOf({ queueSize: -1 })).toThrow(/holds -1 actors/);
    });

    /* the game adds and frees actors as the walk reads: a walk that doesn't hold together is
     * walked again, and the sample dropped if none does */
    it.each([
        ['more nodes than its count (an actor added at the tail)', { actors: [actor(0, GRASS), actor(1, GRASS)], queueSize: 1 }],
        ['fewer nodes than its count (a freed node, its next cleared)', { actors: [actor(0, GRASS)], queueSize: 2 }],
        ["a tag that isn't its actor's (a freed actor's memory reused)", { actors: [actor(0, GRASS, { tagData: 0x80123450 })] }],
    ])('drops the sample for a walk that tears every time: %s', (_, f) => {
        let lists = 0;
        const memory = fakeTwwMemory(fakeTwwMem1(f));
        const counting = {
            ...memory,
            read: (a: bigint, n: number) => {
                if (a === BigInt(TWW_SYMBOLS.g_fopAcTg_Queue)) lists++;
                return memory.read(a, n);
            },
        };
        expect(readActorQueue(counting)).toBeNull();
        expect(lists).toBe(QUEUE_WALK_TRIES);
    });

    it('takes the next walk that holds together', () => {
        const torn = fakeTwwMem1({ actors: [actor(0, GRASS)], queueSize: 2 });
        const whole = fakeTwwMem1({ actors: [actor(0, GRASS)] });
        let walks = 0;
        const memory = fakeTwwMemory(whole);
        const flaky = {
            ...memory,
            read: (a: bigint, n: number) => {
                if (a === BigInt(TWW_SYMBOLS.g_fopAcTg_Queue)) walks++;
                return fakeTwwMemory(walks === 1 ? torn : whole).read(a, n);
            },
        };
        expect(readActorQueue(flaky)).toHaveLength(1);
        expect(walks).toBe(2);
    });

    it.each([
        ['a node outside MEM1', 0x90000000],
        ['a node whose actor would start below MEM1', MEM1_START + 0x10],
    ])('drops the sample for %s', (_, head) => {
        const mem = fakeTwwMem1({ actors: [actor(0, GRASS)] });
        new DataView(mem.buffer).setUint32(TWW_SYMBOLS.g_fopAcTg_Queue - MEM1_START + O.listHead, head);
        expect(readActorQueue(fakeTwwMemory(mem))).toBeNull();
    });

    it("is null while the queue's own words can't be read", () => {
        const memory = fakeTwwMemory(fakeTwwMem1({ actors: [actor(0, GRASS)] }));
        expect(readActorQueue({ ...memory, read: () => null })).toBeNull();
        /* the list readable, an actor not */
        expect(readActorQueue({ ...memory, read: (a, n) => (a === BigInt(FAKE_ACTORS_AT) ? null : memory.read(a, n)) })).toBeNull();
    });
});

/* the memory as the core hands it to a plugin, `readMany` with it, and what crossed the sandbox */
function crossing(at: () => GameMemory) {
    const calls = { read: 0, readMany: 0, asked: [] as number[] };
    const memory: GameMemory = {
        ...at(),
        read: (a, n) => {
            calls.read++;
            return at().read(a, n);
        },
        readMany: (addresses, n) => {
            calls.readMany++;
            calls.asked = addresses.map(Number);
            return addresses.map(a => at().read(a, n));
        },
    };
    return { memory, calls };
}

describe('TWW-84: a crowded queue costs few calls out of the sandbox', () => {
    const CROWD = 300;
    const crowd = (count = CROWD, extra: (i: number) => Partial<FakeActor> = () => ({})) =>
        Array.from({ length: count }, (_, i) => actor(i, i % 5 ? GRASS : BOKOBLIN, extra(i)));

    it('one an actor on the first walk, then two however many there are', () => {
        const now = fakeTwwMemory(fakeTwwMem1({ actors: crowd() }));
        const { memory, calls } = crossing(() => now);
        const places = { last: [] };
        expect(readActorQueue(memory, places)).toHaveLength(CROWD);
        expect(calls).toMatchObject({ read: 1 + CROWD, readMany: 0 });
        calls.read = 0;
        expect(readActorQueue(memory, places)).toHaveLength(CROWD);
        expect(calls).toMatchObject({ read: 1, readMany: 1 });
    });

    /* every step is read by one session's walks, and by a walk that remembers nothing and reads
     * each actor by itself, as all did before */
    it('gives what a read of each actor gives, as the queue changes from walk to walk', () => {
        const moved = (i: number): Partial<FakeActor> => ({ pos: [i + 0.5, 7, i], angleY: i, health: 1, maxHealth: 4 });
        const without = (...gone: number[]) => crowd().filter((_, i) => !gone.includes(i));
        const steps: Array<[string, FakeTww, wrong?: { unreadable?: number; loopsTo?: number }]> = [
            ['a crowd', { actors: crowd() }],
            ['the same crowd, moved', { actors: crowd(CROWD, moved) }],
            ['some freed, first, middle and last', { actors: without(0, 150, 299) }],
            ['the freed ones back, and more', { actors: crowd(CROWD + 20) }],
            ['the other way round', { actors: crowd().reverse() }],
            ['one no longer needed that can not be read', { actors: without(7) }, { unreadable: 7 }],
            ['one needed that can not be read', { actors: crowd() }, { unreadable: 9 }],
            ['after that', { actors: crowd() }],
            ["a tag that isn't its actor's", { actors: crowd(CROWD, i => (i === 40 ? { tagData: 0x80123450 } : {})) }],
            ['a count above the nodes', { actors: crowd(), queueSize: CROWD + 1 }],
            ['a count below the nodes', { actors: crowd(), queueSize: CROWD - 1 }],
            ['a loop', { actors: crowd(4), queueSize: 9 }, { loopsTo: 1 }],
            ['another place', { actors: crowd(12, i => ({ at: FAKE_ACTORS_AT + 0x400000 + i * 0x800 })) }],
            ['nothing', {}],
            ['a crowd again', { actors: crowd() }],
        ];
        let now = fakeTwwMemory(fakeTwwMem1());
        const { memory, calls } = crossing(() => now);
        const places = { last: [] };
        const seen = steps.map(([name, f, { unreadable, loopsTo } = {}]) => {
            const mem = fakeTwwMem1(f);
            const last = f.actors?.at(-1);
            if (loopsTo !== undefined && last)
                new DataView(mem.buffer).setUint32(last.at + O.actorTag + O.nodeNext - MEM1_START, actor(loopsTo, GRASS).at + O.actorTag);
            const whole = fakeTwwMemory(mem);
            const goneAt = unreadable === undefined ? null : BigInt(actor(unreadable, GRASS).at);
            now = { ...whole, read: (a, n) => (a === goneAt ? null : whole.read(a, n)) };
            const got = readActorQueue(memory, places);
            expect(got, name).toEqual(readActorQueue(now));
            return [name, got?.length ?? null];
        });
        expect(calls.readMany).toBeGreaterThan(steps.length - 3);
        expect(seen.filter(([, count]) => count === null).map(([name]) => name)).toEqual([
            'one needed that can not be read',
            "a tag that isn't its actor's",
            'a count above the nodes',
            'a count below the nodes',
            'a loop',
        ]);
    });

    it('asks only for the last walk\'s places, never a longer and longer list', () => {
        let now = fakeTwwMemory(fakeTwwMem1());
        const { memory, calls } = crossing(() => now);
        const places = { last: [] };
        const last = [0, 1, 2].map(round => {
            const actors = crowd(30, i => ({ at: FAKE_ACTORS_AT + (round * 30 + i) * 0x1000 }));
            now = fakeTwwMemory(fakeTwwMem1({ actors }));
            readActorQueue(memory, places);
            return actors.map(a => a.at);
        });
        expect(calls.asked).toEqual(last[1]);
        expect(places.last).toEqual(last[2]);
    });
});

describe('the enemies and characters in it', () => {
    it('TWW-27: keeps the ones actors.ts names, enemies apart from characters, each facing its way in its room', () => {
        const actors = queueOf({
            actors: [actor(0, GRASS), actor(1, BOKOBLIN, { angleY: -0x4000, roomNo: 3 }), actor(2, ARYLL, { roomNo: -1 })],
        });
        if (!actors) throw new Error('no read');
        expect(queuedCreatures(actors, { roomIdOf: room => room + 100, bossFightOn: false })).toEqual({
            enemies: [{ id: 'actor-101', label: 'Bokoblin', x: 10, y: 5, z: -20, headingDeg: 270, roomId: 103 }],
            npcs: [{ id: 'actor-102', label: 'Aryll', x: 20, y: 5, z: -40, headingDeg: 0 }],
        });
    });

    it('TWW-64: gives an enemy what is left of it, and a character nothing though the game counts theirs', () => {
        const hurt = { health: 2, maxHealth: 5 };
        const actors = queueOf({ actors: [actor(0, BOKOBLIN, hurt), actor(1, ARYLL, hurt)] });
        if (!actors) throw new Error('no read');
        const { enemies, npcs } = queuedCreatures(actors, { roomIdOf: r => r, bossFightOn: true });
        expect(enemies[0]?.health).toEqual({ left: 2, full: 5 });
        expect(npcs).toHaveLength(1);
        expect(npcs[0]).not.toHaveProperty('health');
    });

    it('refuses a creature standing at no number', () => {
        expect(() =>
            queuedCreatures([{ procId: 1, procName: BOKOBLIN, x: Number.NaN, y: 0, z: 0, angleY: 0, roomNo: 0, ...NO_HEALTH }], { roomIdOf: r => r, bossFightOn: false }),
        ).toThrow(/Bokoblin \(process 0x1\) stands at no number/);
    });
});
