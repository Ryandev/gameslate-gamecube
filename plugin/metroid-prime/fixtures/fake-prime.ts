import type { GameMemory } from '@mabelguide/sdk/plugin';
import { FakeMem1, fakeMemory } from '../../metroid/fixtures/fake-memory.js';
import { PRIME_OFFSETS as O, PRIME_SIZES, PRIME_SYMBOLS } from '../addresses.js';
import { HINT_COUNT, PRIME_US_BUILD, SCAN_COUNT } from '../source.js';

/*
 * Hand-made Metroid Prime memory for tests: a MEM1 with only what the pack reads written into it, at
 * the addresses addresses.ts names. Values are made up; none is copied from a save.
 */

export interface FakeWorld {
    mlvl: number;
    area?: number;
    relays?: readonly number[];
    /** the areas visited, and those only mapped, of `areas` */
    visited?: readonly number[];
    mapped?: readonly number[];
    areas?: number;
    stationUsed?: boolean;
}

export interface FakePrime {
    /** false: the game hasn't made its state yet */
    game?: boolean;
    mlvl?: number;
    worlds?: readonly FakeWorld[];
    /** item id → [amount, capacity] */
    items?: Readonly<Record<number, readonly [number, number]>>;
    health?: number;
    /** each hint's state, in the disc's order; left out, all 32 never raised */
    hints?: readonly number[];
    /** the places of the list of scans that are complete, and how many of the log book's the game counts */
    scanned?: readonly number[];
    /** begun, and stopped just before its end */
    halfScanned?: readonly number[];
    logDone?: number;
    initPhase?: number;
    worldPhase?: number;
    /** the world CStateManager has loaded, when it isn't the save's */
    loadedMlvl?: number;
    /** the manager holds another save's CPlayerState: a game that was left */
    managerStale?: boolean;
    /** Samus' object: 0, none */
    playerPtr?: number;
    nextArea?: number;
    /** the 3 × 4 transform, row by row */
    transform?: readonly number[];
}

export const FAKE_MLVL = 0xa8be6291;
const GAME_STATE = 0x80800000;
const PLAYER = 0x80810000;
const WORLD = 0x80820000;

export function fakePrimeMem1(f: FakePrime = {}): Uint8Array {
    const fake = new FakeMem1();
    const { mem } = fake;
    const u32 = (at: number, value: number) => fake.u32(at, value);
    const f32 = (at: number, value: number) => fake.f32(at, value);
    const alloc = (bytes: number) => fake.alloc(bytes);
    /* a reference-counted pointer: to {object, count} */
    const shared = (at: number, object: number) => {
        const ref = alloc(8);
        u32(ref, object);
        u32(ref + 4, 1);
        u32(at, ref);
    };
    if (f.game === false) return mem;
    const mlvl = f.mlvl ?? FAKE_MLVL;
    u32(PRIME_SYMBOLS.gpGameState, GAME_STATE);
    u32(GAME_STATE + O.gs_world, mlvl);
    const worlds = f.worlds ?? [{ mlvl }];
    const list = fake.vector(GAME_STATE + O.gs_worldStates, worlds.length, PRIME_SIZES.CWorldState);
    worlds.forEach((w, i) => {
        const at = list + i * PRIME_SIZES.CWorldState;
        u32(at + O.ws_world, w.mlvl);
        u32(at + O.ws_area, w.area ?? 0);
        const relays = w.relays ?? [];
        const mailbox = alloc(4 + relays.length * 4);
        u32(mailbox, relays.length);
        relays.forEach((relay, k) => u32(mailbox + 4 + k * 4, relay));
        shared(at + O.ws_mailbox, mailbox);
        const info = alloc(PRIME_SIZES.CMapWorldInfo);
        fake.bits(info + O.mi_visited, w.areas ?? 8, w.visited ?? []);
        fake.bits(info + O.mi_mapped, w.areas ?? 8, w.mapped ?? []);
        fake.u8(info + O.mi_station, w.stationUsed ? 0x80 : 0);
        shared(at + O.ws_mapInfo, info);
    });
    const state = alloc(PRIME_SIZES.CPlayerState);
    shared(GAME_STATE + O.gs_playerState, state);
    f32(state + O.ps_health, f.health ?? 99);
    for (const [no, [amount, capacity]] of Object.entries(f.items ?? {})) {
        const at = state + O.ps_powerups + 4 + Number(no) * PRIME_SIZES.CPowerUp;
        u32(at, amount);
        u32(at + 4, capacity);
    }
    const hints = f.hints ?? Array.from({ length: HINT_COUNT }, () => 0);
    const hintList = fake.vector(GAME_STATE + O.gs_hints, hints.length, PRIME_SIZES.SHintState);
    hints.forEach((state, i) => {
        u32(hintList + i * PRIME_SIZES.SHintState, state);
        /* its clock, which the pack doesn't read */
        f32(hintList + i * PRIME_SIZES.SHintState + 4, 900);
    });
    /* where the decomp has the list and the count, written out: by the reader's own names both could be wrong together */
    const scans = fake.vector(state + 0x170, SCAN_COUNT, 8);
    for (const place of f.scanned ?? []) f32(scans + place * 8 + 4, 1);
    for (const place of f.halfScanned ?? []) f32(scans + place * 8 + 4, 0.99);
    u32(state + 0x180, f.logDone ?? 0);
    const m = PRIME_SYMBOLS.stateManager;
    u32(m + O.sm_updateFrame, 1000);
    u32(m + O.sm_initPhase, f.initPhase ?? 2);
    shared(m + O.sm_playerState, f.managerStale ? alloc(PRIME_SIZES.CPlayerState) : state);
    u32(m + O.sm_player, f.playerPtr ?? PLAYER);
    u32(m + O.sm_world, WORLD);
    u32(m + O.sm_nextArea, f.nextArea ?? 0);
    u32(WORLD + O.w_phase, f.worldPhase ?? 5);
    u32(WORLD + O.w_id, f.loadedMlvl ?? mlvl);
    (f.transform ?? [1, 0, 0, 10, 0, 1, 0, 20, 0, 0, 1, 30]).forEach((n, i) => f32(PLAYER + O.p_transform + i * 4, n));
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export const fakePrimeMemory = (mem: Uint8Array, fails?: (address: number, reads: number) => boolean): GameMemory => fakeMemory(PRIME_US_BUILD, mem, fails);
