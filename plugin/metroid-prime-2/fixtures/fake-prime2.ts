import type { GameMemory } from '@mabelguide/sdk/plugin';
import { FakeMem1, fakeMemory } from '../../metroid/fixtures/fake-memory.js';
import { PRIME2_OFFSETS as O, PRIME2_SIZES, PRIME2_SYMBOLS } from '../addresses.js';
import { HINT_COUNT, PRIME2_US_BUILD, SCAN_COUNT } from '../source.js';

/*
 * Hand-made Metroid Prime 2 memory for tests: a MEM1 with only what the pack reads written into it,
 * at the addresses addresses.ts names. Values are made up; none is copied from a save.
 */
export interface FakeWorld2 {
    readonly mlvl: number;
    readonly area?: number;
    readonly relays?: readonly number[];
    /** the areas visited, and those only mapped, of the `areas` the game's list has grown to */
    readonly visited?: readonly number[];
    readonly mapped?: readonly number[];
    readonly areas?: number;
    readonly stationUsed?: boolean;
}

export interface FakePrime2 {
    /** false: the game hasn't made its state yet */
    readonly game?: boolean;
    /** how many players the game has: none on the title */
    readonly players?: number;
    readonly mlvl?: number;
    readonly worlds?: readonly FakeWorld2[];
    /** item id → [amount, capacity] */
    readonly items?: Readonly<Record<number, readonly [number, number]>>;
    readonly health?: number;
    /** each hint's state, in the disc's order; left out, all 44 never raised */
    readonly hints?: readonly number[];
    /** the places of the list of scans that are complete, and how many of the log book's the game counts */
    readonly scanned?: readonly number[];
    /** begun, and stopped just before its end */
    readonly halfScanned?: readonly number[];
    readonly logDone?: number;
    readonly initPhase?: number;
    readonly worldPhase?: number;
    /** the world CStateManager has loaded, when it isn't the save's */
    readonly loadedMlvl?: number;
    /** the manager holds another save's CPlayerState: a game that was left */
    readonly managerStale?: boolean;
    /** Samus' object: 0, none */
    readonly playerPtr?: number;
    readonly nextArea?: number;
    /** the 3 × 4 transform, row by row */
    readonly transform?: readonly number[];
}

/** Agon Wastes */
export const FAKE_MLVL2 = 0x42b935e4;
const GAME_STATE = 0x80800000;
const PLAYER = 0x80810000;
const WORLD = 0x80820000;
/* a counted pointer's second word, which the pack doesn't follow: somewhere it would go wrong */
const REF_COUNT = 0x80000001;

export function fakePrime2Mem1(f: FakePrime2 = {}): Uint8Array {
    const fake = new FakeMem1();
    if (f.game === false) return fake.mem;
    const shared = (at: number, object: number) => {
        fake.u32(at, object);
        fake.u32(at + 4, REF_COUNT);
    };
    const mlvl = f.mlvl ?? FAKE_MLVL2;
    fake.u32(PRIME2_SYMBOLS.gpGameState, GAME_STATE);
    fake.u32(GAME_STATE + O.gs_world, mlvl);
    const worlds = f.worlds ?? [{ mlvl }];
    const list = fake.vector(GAME_STATE + O.gs_worldStates, worlds.length, PRIME2_SIZES.CWorldState);
    worlds.forEach((w, i) => {
        const at = list + i * PRIME2_SIZES.CWorldState;
        fake.u32(at + O.ws_world, w.mlvl);
        fake.u32(at + O.ws_area, w.area ?? 0);
        const relays = w.relays ?? [];
        const mailbox = fake.alloc(PRIME2_SIZES.CScriptMailbox);
        fake.u32(mailbox, relays.length);
        relays.forEach((relay, k) => fake.u32(mailbox + 4 + k * 4, relay));
        shared(at + O.ws_mailbox, mailbox);
        const info = fake.alloc(PRIME2_SIZES.CMapWorldInfo);
        fake.bits(info + O.mi_visited, w.areas ?? 8, w.visited ?? []);
        fake.bits(info + O.mi_mapped, w.areas ?? 8, w.mapped ?? []);
        fake.u8(info + O.mi_station, w.stationUsed ? 1 : 0);
        shared(at + O.ws_mapInfo, info);
    });
    const state = fake.alloc(PRIME2_SIZES.CPlayerState);
    fake.u32(GAME_STATE + O.gs_playerStates, f.players ?? 1);
    shared(GAME_STATE + O.gs_playerStates + 4, state);
    /* what the suit starts with is beside what's left */
    fake.f32(state + O.ps_health - 4, 50);
    fake.f32(state + O.ps_health, f.health ?? 99);
    for (const [no, [amount, capacity]] of Object.entries(f.items ?? {})) {
        const at = state + O.ps_powerups + 4 + Number(no) * PRIME2_SIZES.CPowerUp;
        fake.u32(at + O.pu_amount, amount);
        fake.u32(at + O.pu_capacity, capacity);
    }
    const hints = f.hints ?? Array.from({ length: HINT_COUNT }, () => 0);
    const hintList = fake.vector(GAME_STATE + O.gs_hints, hints.length, PRIME2_SIZES.SHintState);
    hints.forEach((hintState, i) => {
        fake.u32(hintList + i * PRIME2_SIZES.SHintState, hintState);
        /* the time left stands beside it */
        fake.f32(hintList + i * PRIME2_SIZES.SHintState + 4, 3600);
    });
    /* where the decomp has the list and the count, written out: by the reader's own names both could be wrong together */
    const scans = fake.vector(state + 0x59c, SCAN_COUNT, 8);
    for (const place of f.scanned ?? []) fake.u8(scans + place * 8 + 4, 255);
    for (const place of f.halfScanned ?? []) fake.u8(scans + place * 8 + 4, 254);
    fake.u32(state + 0x578, f.logDone ?? 0);
    const m = PRIME2_SYMBOLS.stateManager;
    fake.u32(m + O.sm_updateFrame, 1000);
    fake.u32(m + O.sm_initPhase, f.initPhase ?? 3);
    fake.u32(m + O.sm_playerStates, f.managerStale ? fake.alloc(PRIME2_SIZES.CPlayerState) : state);
    fake.u32(m + O.sm_players, f.playerPtr ?? PLAYER);
    fake.u32(m + O.sm_world, WORLD);
    fake.u32(m + O.sm_nextArea, f.nextArea ?? 0);
    fake.u32(WORLD + O.w_phase, f.worldPhase ?? 4);
    fake.u32(WORLD + O.w_id, f.loadedMlvl ?? mlvl);
    (f.transform ?? [1, 0, 0, 10, 0, 1, 0, 20, 0, 0, 1, 30]).forEach((n, i) => fake.f32(PLAYER + O.p_transform + i * 4, n));
    return fake.mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export const fakePrime2Memory = (mem: Uint8Array, fails?: (address: number, reads: number) => boolean): GameMemory => fakeMemory(PRIME2_US_BUILD, mem, fails);
