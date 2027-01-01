import { evaluate, GameStateSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { areaBit, withoutLayer } from '../metroid/area-bits.js';
import { HINTS_SET } from '../metroid/hints.js';
import { FAKE_MLVL2, fakePrime2Mem1, fakePrime2Memory, type FakePrime2 } from './fixtures/fake-prime2.js';
import { PRIME2_KEYS, PRIME2_UPGRADES } from './items.js';
import { namePickup, pickupId, pickupsIn, pickupsOf, PRIME2_PICKUPS, takenWhen } from './pickups.js';
import { scanned } from '../metroid/log-book.js';
import { HINT_COUNT, mappedSet, prime2Source, prime2State, readPrime2Raw, SCAN_COUNT, stationFlag, visitedSet } from './source.js';
import { PRIME2_WORLDS } from './worlds.js';

function decode(f: FakePrime2 = {}) {
    const raw = readPrime2Raw(fakePrime2Memory(fakePrime2Mem1(f)));
    if (!raw) throw new Error('no read');
    const state = prime2State(raw, 1);
    GameStateSchema.parse(state);
    return state;
}

describe('ECHOES-04: phase and place', () => {
    it.each([
        ['before the game has a state', { game: false }, 'title', 'menus'],
        ['no player yet', { players: 0 }, 'title', 'menus'],
        ["the title's own world", { mlvl: 0x69802220 }, 'menu', 'menus'],
        ['a world loading', { initPhase: 2 }, 'loading', 'agon-wastes'],
        ['its first area loading', { worldPhase: 3 }, 'loading', 'agon-wastes'],
        ['no Samus yet', { playerPtr: 0 }, 'loading', 'agon-wastes'],
        ['the last world still loaded', { loadedMlvl: 0x3bfa3eff }, 'loading', 'agon-wastes'],
        ["a game that was left: the manager has another save's player", { managerStale: true }, 'loading', 'agon-wastes'],
        ['play', {}, 'in_stage', 'agon-wastes'],
        ['play elsewhere', { mlvl: 0x1baa96c2 }, 'in_stage', 'sanctuary-fortress'],
    ] as const)('%s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        expect(state.position === null).toBe(phase !== 'in_stage');
        expect(state.counters === undefined).toBe(phase !== 'in_stage');
    });
});

describe('ECHOES-29: the log book in memory', () => {
    it('has a bit for each scan that is complete, in the list’s order, and the game’s own count', () => {
        const state = decode({ scanned: [0, 9, 818], halfScanned: [1, 10], logDone: 2 });
        expect(state.counters?.['logBook']).toBe(2);
        const on = Array.from({ length: SCAN_COUNT }, (_, i) => i).filter(i => evaluate(scanned(i), state) === 'met');
        expect(on).toEqual([0, 9, 818]);
    });
});

describe('ECHOES-04: Samus', () => {
    it('stands where her object is, in the room the game says', () => {
        expect(decode({ transform: [0, 1, 0, 5, -1, 0, 0, 7, 0, 0, 1, 9], nextArea: 45 }).position).toEqual({ x: 5, y: 9, z: -7, headingDeg: 90, roomId: 45 });
    });

    it('energy and each ammo, amount apart from capacity', () => {
        const items = { 0x2a: [3, 14], 0x2b: [5, 6], 0x2c: [47, 165], 0x2d: [31, 150], 0x2e: [32, 151] } as const;
        expect(decode({ health: 283.5, items }).counters).toMatchObject({
            /* the HUD rounds up, and the game counts the tanks she has */
            energy: 284,
            energyMax: 399,
            missiles: 47,
            missilesMax: 165,
            powerBombs: 5,
            powerBombsMax: 6,
            darkAmmo: 31,
            darkAmmoMax: 150,
            lightAmmo: 32,
            lightAmmoMax: 151,
        });
    });

    it('holds each upgrade and key by its own capacity, and nothing else', () => {
        for (const { no, id } of [...PRIME2_UPGRADES, ...PRIME2_KEYS]) expect(decode({ items: { [no]: [0, 1] } }).inventory, id).toEqual([id]);
        /* an amount with no room for it, a tank, dark ammo, and the multiplayer's own */
        expect(decode({ items: { 1: [1, 0], 0x2a: [1, 1], 0x2d: [50, 50], 0x39: [1, 1] } }).inventory).toEqual([]);
    });
});

describe('ECHOES-02: what the game shows', () => {
    it('says which areas were visited, which are only mapped, and whether the station was used', () => {
        const state = decode({
            worlds: [
                { mlvl: 0x3bfa3eff, areas: 63, visited: [0, 37], mapped: [2], stationUsed: true },
                /* a list the game hasn't grown past its first word */
                { mlvl: FAKE_MLVL2, areas: 9, visited: [8] },
                { mlvl: 0x69802220, areas: 1, visited: [0] },
            ],
        });
        const has = (set: string, area: number) => evaluate({ bit: { set, ...areaBit(area) } }, state);
        const met = (set: string, rooms: number) => Array.from({ length: rooms }, (_, i) => i).filter(i => has(set, i) === 'met');
        expect(met(visitedSet('temple-grounds'), 63)).toEqual([0, 37]);
        expect(met(mappedSet('temple-grounds'), 63)).toEqual([2]);
        expect(met(visitedSet('agon-wastes'), 72)).toEqual([8]);
        /* and the rest are a no, not unknown */
        expect(has(visitedSet('agon-wastes'), 71)).toBe('unmet');
        expect(state.flags).toEqual({ [stationFlag('temple-grounds')]: true, [stationFlag('agon-wastes')]: false });
        expect(state.counters).toMatchObject({ rooms: 3 });
    });
});

describe("ECHOES-06: the game's own hints", () => {
    it('says how far each has got', () => {
        const hints = Array.from({ length: HINT_COUNT }, (_, i) => (i + 3) % 4);
        expect(decode({ hints }).flagSets?.[HINTS_SET]).toEqual(hints);
    });

    it('refuses a list that is not one, and one of another length in play', () => {
        const some = (count: number) => Array.from({ length: count }, () => 0);
        expect(() => decode({ hints: [0, 4] })).toThrow('hint 1 is in state 4');
        expect(() => decode({ hints: some(65) })).toThrow('65 hints');
        for (const count of [0, HINT_COUNT - 1, HINT_COUNT + 1]) expect(() => decode({ hints: some(count) }), `${count}`).toThrow(`${count} hints in play`);
        /* while a world loads it may not be made yet */
        expect(decode({ hints: [], worldPhase: 0 }).phase).toBe('loading');
    });
});

describe('pickups', () => {
    it('ECHOES-05: one relay, one pin and one count, and no other', () => {
        for (const world of PRIME2_WORLDS) {
            for (const p of pickupsIn(world.id)) {
                /* the game compares relays without their layer */
                for (const relay of [p.relay, withoutLayer(p.relay)]) {
                    const state = decode({ mlvl: world.mlvl, worlds: [{ mlvl: world.mlvl, relays: [0x3fffffe, relay] }] });
                    expect(pickupsIn(world.id).filter(o => evaluate(takenWhen(world.id, o), state) === 'met'), pickupId(p)).toEqual([p]);
                    const { energyTanks = 0, missileExpansions = 0, powerBombExpansions = 0, beamAmmoExpansions = 0 } = state.counters ?? {};
                    expect(energyTanks + missileExpansions + powerBombExpansions + beamAmmoExpansions).toBe(['temple-keys', 'sky-temple-keys', 'upgrades'].includes(namePickup(p).kind) ? 0 : 1);
                }
            }
        }
    });

    it('ECHOES-05: a Beam Ammo Expansion is one pin, its two objects sharing a relay', () => {
        for (const { id } of PRIME2_WORLDS) {
            for (const light of PRIME2_PICKUPS[id].filter(p => p.item === 0x2e)) {
                expect(PRIME2_PICKUPS[id].filter(p => p.relay === light.relay && p.room === light.room).map(p => p.item).sort()).toEqual([0x2d, 0x2e]);
                expect(pickupsIn(id)).not.toContain(light);
            }
        }
        expect(pickupsOf('beam-ammo')).toBe(4);
    });

    it('has each key once and each upgrade once', () => {
        const names = PRIME2_WORLDS.flatMap(w => pickupsIn(w.id)).map(namePickup).flatMap(n => n.itemId ?? []);
        expect(new Set(names).size).toBe(names.length);
        expect([pickupsOf('temple-keys'), pickupsOf('sky-temple-keys')]).toEqual([9, 9]);
    });

    it('ECHOES-07: a key found stays found once it is given back', () => {
        const key = pickupsIn('temple-grounds').find(p => p.item === 0x6a);
        if (!key) throw new Error('no key there');
        const state = decode({ worlds: [{ mlvl: 0x3bfa3eff, relays: [key.relay] }, { mlvl: FAKE_MLVL2 }] });
        expect(state.inventory).toEqual(['sky-temple-key-9']);
        expect(state.counters).toMatchObject({ skyTempleKeys: 1 });
    });
});

describe('a read that fails', () => {
    it('drops the whole sample, whichever read it is', () => {
        const mem = fakePrime2Mem1({ worlds: [{ mlvl: FAKE_MLVL2, visited: [1], mapped: [2], relays: [5] }] });
        let total = 0;
        expect(readPrime2Raw(fakePrime2Memory(mem, (_, reads) => ((total = reads), false)))).not.toBeNull();
        expect(total).toBeGreaterThan(20);
        for (let blocked = 1; blocked <= total; blocked++) {
            const addresses: number[] = [];
            const memory = fakePrime2Memory(mem, (address, reads) => {
                addresses.push(address);
                /* the same address stays unreadable, so a retry fails too */
                return reads >= blocked && address === addresses[blocked - 1];
            });
            expect(readPrime2Raw(memory), `read ${blocked}`).toBeNull();
        }
        expect(prime2Source.createSession(fakePrime2Memory(mem, () => true))?.poll()).toBeNull();
    });

    it('refuses a list no world has, instead of reading it', () => {
        const relays = Array.from({ length: 513 }, (_, i) => i);
        expect(() => readPrime2Raw(fakePrime2Memory(fakePrime2Mem1({ worlds: [{ mlvl: FAKE_MLVL2, relays }] })))).toThrow('513 relays');
    });
});
