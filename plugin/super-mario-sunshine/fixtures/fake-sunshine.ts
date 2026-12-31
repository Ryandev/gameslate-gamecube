import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { APP_STATE, MEM1_START, SUNSHINE_OFFSETS as O, SUNSHINE_SYMBOLS, WEARS_TANK } from '../addresses.js';
import { FLAG_BYTES } from '../flags.js';
import { SUNSHINE_US_BUILD } from '../stages.js';

/*
 * Hand-made Super Mario Sunshine memory for tests: a MEM1 with only what the pack reads written into
 * it, at the places addresses.ts names. Values are made up; none is copied from a save.
 */
const MEM1_BYTES = 24 * 1024 * 1024;
const DIRECTOR = 0x80500000;
const FLAGS = 0x80600000;
const MARIO = 0x80700000;
const TANK = 0x80800000;
const NOZZLE = 0x80900000;

export interface FakeSunshine {
    app?: number;
    /** where the application is or goes, when it isn't the stage that runs */
    going?: readonly [number, number];
    /** the stage and episode; null: nothing runs one */
    running?: readonly [number, number] | null;
    /** false: the stage is still being made */
    ready?: boolean;
    /** the numbers of the saved flags that are set; null: no flags at all */
    flags?: readonly number[] | null;
    /** the flags as a real save has them, laid in place of the made-up ones */
    flagBytes?: Uint8Array;
    lives?: number;
    shines?: number;
    blueCoins?: number;
    coins?: number;
    redCoins?: number;
    /** null: no Mario yet */
    at?: readonly [number, number, number] | null;
    facing?: number;
    health?: number;
    /** null: he has no tank on */
    water?: readonly [number, number] | null;
    nozzle?: number;
    /** the nozzle the X button swaps to */
    second?: number;
}

export function fakeSunshineMem1(f: FakeSunshine = {}): Uint8Array {
    const mem = new Uint8Array(MEM1_BYTES);
    const v = new DataView(mem.buffer);
    const u32 = (at: number, value: number) => v.setUint32(at - MEM1_START, value);
    const u8 = (at: number, value: number) => v.setUint8(at - MEM1_START, value);
    const u16 = (at: number, value: number) => v.setUint16(at - MEM1_START, value);
    const running = f.running === undefined ? ([2, 0] as const) : f.running;
    const going = f.going ?? running ?? [2, 0];
    u32(SUNSHINE_SYMBOLS.retraces, 4321);
    u8(SUNSHINE_SYMBOLS.application + O.a_state, f.app ?? APP_STATE.play);
    u8(SUNSHINE_SYMBOLS.application + O.a_stage, going[0]);
    u8(SUNSHINE_SYMBOLS.application + O.a_episode, going[1]);
    if (running) {
        u32(SUNSHINE_SYMBOLS.director, DIRECTOR);
        u8(DIRECTOR + O.d_stage, running[0]);
        u8(DIRECTOR + O.d_episode, running[1]);
        u8(DIRECTOR + O.d_ready, f.ready === false ? 0 : 1);
    }
    if (f.flags !== null) {
        u32(SUNSHINE_SYMBOLS.flags, FLAGS);
        for (const flag of f.flags ?? []) mem[FLAGS - MEM1_START + (flag >> 3)] = (mem[FLAGS - MEM1_START + (flag >> 3)] ?? 0) | (1 << (flag & 7));
        if (f.flagBytes) mem.set(f.flagBytes.subarray(0, FLAG_BYTES), FLAGS - MEM1_START);
        u32(FLAGS + O.f_lives, f.lives ?? 3);
        u32(FLAGS + O.f_shines, f.shines ?? 1);
        u32(FLAGS + O.f_blueCoins, f.blueCoins ?? 2);
        u32(FLAGS + O.f_coins, f.coins ?? 4);
        u32(FLAGS + O.f_redCoins, f.redCoins ?? 0);
    }
    if (f.at === null) return mem;
    u32(SUNSHINE_SYMBOLS.mario, MARIO);
    (f.at ?? [100, 20, -30]).forEach((n, i) => v.setFloat32(MARIO + O.m_position + i * 4 - MEM1_START, n));
    u16(MARIO + O.m_facing, (f.facing ?? 0) & 0xffff);
    u16(MARIO + O.m_health, f.health ?? 8);
    /* he keeps the tank's object when it is off his back */
    u32(MARIO + O.m_tank, TANK);
    u32(MARIO + O.m_state, f.water === null ? 2 : WEARS_TANK | 2);
    const [water, most] = f.water ?? [900, 1000];
    const nozzle = f.nozzle ?? 4;
    u32(TANK + O.t_water, water);
    u8(TANK + O.t_nozzle, nozzle);
    u8(TANK + O.t_second, f.second ?? 4);
    /* each nozzle holds its own most: only the one in use may be read */
    for (let i = 0; i < 6; i++) {
        u32(TANK + O.t_nozzles + i * 4, NOZZLE + i * 0x1000);
        u32(NOZZLE + i * 0x1000 + O.n_waterMax, i === nozzle ? most : 77 + i);
    }
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export function fakeSunshineMemory(mem: Uint8Array, fails: (address: number) => boolean = () => false): GameMemory {
    const read = (address: bigint, length: number): Bytes | null => {
        const at = Number(address) - MEM1_START;
        return fails(Number(address)) || at < 0 || at + length > mem.length ? null : new Bytes(mem.slice(at, at + length));
    };
    return {
        buildId: SUNSHINE_US_BUILD,
        commandLine: [],
        moduleBase: 0n,
        read,
        isValidRange: (address, length) => read(address, length) !== null,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
}
