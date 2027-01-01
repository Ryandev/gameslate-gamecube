import { evaluate, findInventoryContradiction, GameStateSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { FAKE_MLVL, fakePrimeMem1, fakePrimeMemory, type FakePrime } from './fixtures/fake-prime.js';
import { allPickups, namePickup, pickupId, PRIME_PICKUPS, takenWhen } from './pickups.js';
import { areaBit } from '../metroid/area-bits.js';
import { HINTS_SET } from '../metroid/hints.js';
import { scanned } from '../metroid/log-book.js';
import { HINT_COUNT, mappedSet, primeState, readPrimeRaw, SCAN_COUNT, stationFlag, visitedSet } from './source.js';
import { PRIME_WORLDS, type PrimeWorldId } from './worlds.js';

const mlvlOf = (id: PrimeWorldId): number => PRIME_WORLDS.find(w => w.id === id)?.mlvl ?? 0;

function decode(f: FakePrime = {}) {
    const raw = readPrimeRaw(fakePrimeMemory(fakePrimeMem1(f)));
    if (!raw) throw new Error('no read');
    const state = primeState(raw, 1);
    GameStateSchema.parse(state);
    expect(findInventoryContradiction(state)).toBeUndefined();
    return state;
}

describe('phase and place', () => {
    it.each([
        ['before the game has a state', { game: false }, 'title', 'menus'],
        ['the title, with no world chosen', { mlvl: 0xffffffff }, 'menu', 'menus'],
        ["the credits' own world", { mlvl: 0x13d79165 }, 'menu', 'menus'],
        ['a world loading', { initPhase: 1 }, 'loading', 'phendrana-drifts'],
        ['its first area loading', { worldPhase: 4 }, 'loading', 'phendrana-drifts'],
        ['no Samus yet', { playerPtr: 0 }, 'loading', 'phendrana-drifts'],
        ['the last world still loaded', { loadedMlvl: 0x83f6ff6f }, 'loading', 'phendrana-drifts'],
        ["a game that was left: the manager has another save's player", { managerStale: true }, 'loading', 'phendrana-drifts'],
        ['play', {}, 'in_stage', 'phendrana-drifts'],
        ['play elsewhere', { mlvl: 0x3ef8237c }, 'in_stage', 'magmoor-caverns'],
    ] as const)('%s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        expect(state.position === null).toBe(phase !== 'in_stage');
        expect(state.counters === undefined).toBe(phase !== 'in_stage');
    });
});

describe('PRIME-29: the log book in memory', () => {
    it('has a bit for each scan that is complete, in the list’s order, and the game’s own count', () => {
        const state = decode({ scanned: [0, 9, 845], halfScanned: [1, 10], logDone: 2 });
        expect(state.counters?.['logBook']).toBe(2);
        const on = Array.from({ length: SCAN_COUNT }, (_, i) => i).filter(i => evaluate(scanned(i), state) === 'met');
        expect(on).toEqual([0, 9, 845]);
    });
});

describe('Samus', () => {
    /* the game's axes: x east, y north, z up; a turn's columns are right, forward, up */
    it.each([
        ['north', [1, 0, 0, 5, 0, 1, 0, 7, 0, 0, 1, 9], 180],
        ['east', [0, 1, 0, 5, -1, 0, 0, 7, 0, 0, 1, 9], 90],
        ['south', [-1, 0, 0, 5, 0, -1, 0, 7, 0, 0, 1, 9], 0],
        ['west', [0, -1, 0, 5, 1, 0, 0, 7, 0, 0, 1, 9], 270],
    ])('facing %s: up is y, north is -z', (_, transform, headingDeg) => {
        const { position } = decode({ transform, nextArea: 45 });
        expect(position).toMatchObject({ x: 5, y: 9, z: -7, roomId: 45 });
        expect(position?.headingDeg).toBeCloseTo(headingDeg);
    });

    it('energy, tanks, missiles and power bombs, amount apart from capacity', () => {
        const items = { 4: [47, 165], 7: [5, 6], 24: [13, 14] } as const;
        expect(decode({ health: 1383.5, items }).counters).toMatchObject({
            /* the HUD rounds up */
            energy: 1384,
            energyMax: 1499,
            missiles: 47,
            missilesMax: 165,
            powerBombs: 5,
            powerBombsMax: 6,
        });
    });

    it('holds an upgrade by its capacity, and nothing else', () => {
        const { inventory } = decode({ items: { 0: [1, 1], 2: [1, 1], 4: [0, 5], 16: [0, 0], 24: [1, 1], 40: [1, 1] } });
        expect(inventory).toEqual(['power-beam', 'wave-beam', 'missile-launcher', 'artifact-of-newborn']);
    });
});

describe('the map', () => {
    it('says which areas were visited, which are only mapped, and whether the station was used', () => {
        const state = decode({
            worlds: [
                { mlvl: 0x83f6ff6f, areas: 64, visited: [0, 37], mapped: [2], stationUsed: true },
                { mlvl: FAKE_MLVL, areas: 56, visited: [8] },
                { mlvl: 0x13d79165, areas: 1, visited: [0] },
            ],
        });
        const has = (set: string, area: number) => evaluate({ bit: { set, ...areaBit(area) } }, state) === 'met';
        const visited = Array.from({ length: 64 }, (_, i) => i).filter(i => has(visitedSet('chozo-ruins'), i));
        expect(visited).toEqual([0, 37]);
        expect(has(mappedSet('chozo-ruins'), 2)).toBe(true);
        expect(has(mappedSet('chozo-ruins'), 0)).toBe(false);
        expect(has(visitedSet('phendrana-drifts'), 8)).toBe(true);
        expect(state.flags).toEqual({ [stationFlag('chozo-ruins')]: true, [stationFlag('phendrana-drifts')]: false });
    });

    it('keeps the relays each world has set', () => {
        const raw = readPrimeRaw(fakePrimeMemory(fakePrimeMem1({ worlds: [{ mlvl: FAKE_MLVL, area: 3, relays: [0x10, 0x20300ff] }] })));
        expect(raw).toMatchObject({ worlds: [{ mlvl: FAKE_MLVL, area: 3, relays: [0x10, 0x20300ff] }] });
    });
});

describe('pickups', () => {
    const chozo = (relays: number[]) => decode({ worlds: [{ mlvl: 0x83f6ff6f, areas: 64, relays, visited: [0, 63] }, { mlvl: 0x158efe17, areas: 28, visited: [3] }] });

    it('PRIME-03: one relay, one pickup: its row and its counter, and no other', () => {
        for (const { worldId, pickup } of allPickups()) {
            for (const relay of pickup.relays) {
                const state = decode({ mlvl: mlvlOf(worldId), worlds: [{ mlvl: mlvlOf(worldId), relays: [relay] }] });
                const taken = PRIME_PICKUPS[worldId].filter(p => evaluate(takenWhen(worldId, p), state) === 'met');
                expect(taken, pickupId(pickup)).toEqual([pickup]);
                const { energyTanks = 0, missileExpansions = 0, powerBombExpansions = 0, artifacts = 0 } = state.counters ?? {};
                expect(energyTanks + missileExpansions + powerBombExpansions + artifacts).toBe(namePickup(pickup).kind === 'upgrades' ? 0 : 1);
            }
        }
    });

    it('a relay that is no pickup takes none', () => {
        const { counters } = chozo([0x30001b, 0x18253010]);
        expect(counters).toMatchObject({ energyTanks: 0, missileExpansions: 0, powerBombExpansions: 0, artifacts: 0 });
    });

    it('PRIME-07: counts the rooms visited, but not the frigate she left', () => {
        expect(chozo([]).counters).toMatchObject({ rooms: 2 });
    });

    it('the suit whose spare has no relay counts by the suit too', () => {
        const suit = PRIME_PICKUPS['phazon-mines'].find(p => p.item === 23);
        if (!suit) throw new Error('no suit');
        expect(evaluate(takenWhen('phazon-mines', suit), decode({ items: { 23: [1, 1] } }))).toBe('met');
    });
});

describe("the game's hints", () => {
    it('gives each its state, and not the clock beside it', () => {
        const hints = Array.from({ length: HINT_COUNT }, (_, i) => (i + 3) % 4);
        expect(decode({ hints }).flagSets?.[HINTS_SET]).toEqual(hints);
    });

    it('refuses a state the game has none of, and a list too long for one', () => {
        const read = (hints: number[]) => () => readPrimeRaw(fakePrimeMemory(fakePrimeMem1({ hints })));
        expect(read([0, 4])).toThrow('hint 1 is in state 4');
        expect(read(Array.from({ length: 65 }, () => 0))).toThrow('65 hints');
    });

    it('refuses a game in play whose list is not the whole 32, which would read as a story far along', () => {
        const some = (count: number) => Array.from({ length: count }, () => 0);
        for (const count of [0, HINT_COUNT - 1, HINT_COUNT + 1]) expect(() => decode({ hints: some(count) }), `${count}`).toThrow(`${count} hints in play`);
        /* while a world loads there is nothing to hold it to */
        expect(decode({ hints: [], worldPhase: 0 }).flagSets?.[HINTS_SET] ?? []).toEqual([]);
    });
});

describe('a read that fails', () => {
    it('drops the whole sample, whichever read it is', () => {
        const mem = fakePrimeMem1({ worlds: [{ mlvl: FAKE_MLVL, visited: [1], relays: [5] }] });
        let total = 0;
        expect(readPrimeRaw(fakePrimeMemory(mem, (_, reads) => ((total = reads), false)))).not.toBeNull();
        expect(total).toBeGreaterThan(20);
        for (let blocked = 1; blocked <= total; blocked++) {
            const addresses: number[] = [];
            const memory = fakePrimeMemory(mem, (address, reads) => {
                addresses.push(address);
                /* the same address stays unreadable, so a retry fails too */
                return reads >= blocked && address === addresses[blocked - 1];
            });
            expect(readPrimeRaw(memory), `read ${blocked}`).toBeNull();
        }
    });

    it('refuses a list no world has, instead of reading it', () => {
        const relays = Array.from({ length: 600 }, (_, i) => i);
        expect(() => readPrimeRaw(fakePrimeMemory(fakePrimeMem1({ worlds: [{ mlvl: FAKE_MLVL, relays }] })))).toThrow('600 relays');
    });
});
