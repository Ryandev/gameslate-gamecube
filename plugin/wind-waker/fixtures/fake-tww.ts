import { Bytes } from '@gameslate/sdk';
import type { GameMemory } from '@gameslate/sdk/plugin';
import { MEM1_START, TWW_OFFSETS as O, TWW_SIZES, TWW_SYMBOLS } from '../addresses.js';

/*
 * Hand-made Wind Waker memory for tests: a MEM1 with only what the pack reads written into it,
 * at the addresses addresses.ts names. Values are made up to cover the decoder's branches; none
 * is copied from a save.
 */

const MEM1_BYTES = 24 * 1024 * 1024;

export interface FakeTww {
    stage?: string;
    stayNo?: number;
    /** Link's actor at this address (0: none) */
    linkPtr?: number;
    procName?: number;
    pos?: readonly [number, number, number];
    angleY?: number;
    roomNo?: number;
    maxLife?: number;
    life?: number;
    rupee?: number;
    walletSize?: number;
    maxMagic?: number;
    magic?: number;
    /** slot → dItemNo (the rest 0xFF) */
    items?: Readonly<Record<number, number>>;
    collect?: readonly number[];
    tact?: number;
    triforce?: number;
    symbol?: number;
    arrows?: number;
    arrowsMax?: number;
    bombs?: number;
    bombsMax?: number;
    frame?: number;
}

/** A link at this address unless a test says otherwise. */
export const FAKE_LINK_PTR = 0x80800000;
export const FAKE_PLAYER_PROC = 0xa9;

export function fakeTwwMem1(f: FakeTww = {}): Uint8Array {
    const mem = new Uint8Array(MEM1_BYTES);
    const v = new DataView(mem.buffer);
    const at = (addr: number) => addr - MEM1_START;
    const info = TWW_SYMBOLS.g_dComIfG_gameInfo;
    const play = info + O.play;
    const name = new TextEncoder().encode(f.stage ?? 'sea');
    mem.set(name, at(play + O.curStage + O.stageName));
    v.setInt8(at(TWW_SYMBOLS.mStayNo), f.stayNo ?? 44);
    v.setUint32(at(TWW_SYMBOLS.g_Counter), f.frame ?? 1000);
    const linkPtr = f.linkPtr ?? FAKE_LINK_PTR;
    v.setUint32(at(play + O.playerPtr), linkPtr);
    if (linkPtr >= MEM1_START && linkPtr + TWW_SIZES.fopAc_ac_c <= MEM1_START + MEM1_BYTES) {
        const l = at(linkPtr);
        v.setInt16(l + O.procName, f.procName ?? FAKE_PLAYER_PROC);
        const [x, y, z] = f.pos ?? [100, 0, -250];
        v.setFloat32(l + O.pos, x);
        v.setFloat32(l + O.pos + 4, y);
        v.setFloat32(l + O.pos + 8, z);
        v.setInt16(l + O.shapeAngle + 2, f.angleY ?? 0x4000);
        v.setInt8(l + O.roomNo, f.roomNo ?? f.stayNo ?? 44);
    }
    const p = at(info + O.info_player);
    const s = p + O.statusA;
    v.setUint16(s + O.maxLife, f.maxLife ?? 12);
    v.setUint16(s + O.life, f.life ?? 10);
    v.setUint16(s + O.rupee, f.rupee ?? 57);
    v.setUint8(s + O.walletSize, f.walletSize ?? 0);
    v.setUint8(s + O.maxMagic, f.maxMagic ?? 16);
    v.setUint8(s + O.magic, f.magic ?? 9);
    for (let slot = 0; slot < 21; slot++) v.setUint8(p + O.items + slot, f.items?.[slot] ?? 0xff);
    (f.collect ?? []).forEach((b, i) => v.setUint8(p + O.collect + O.collectBits + i, b));
    v.setUint8(p + O.collect + O.tact, f.tact ?? 0);
    v.setUint8(p + O.collect + O.triforce, f.triforce ?? 0);
    v.setUint8(p + O.collect + O.symbol, f.symbol ?? 0);
    v.setUint8(p + O.itemRecord + O.arrowNum, f.arrows ?? 0);
    v.setUint8(p + O.itemMax + O.arrowMax, f.arrowsMax ?? 0);
    v.setUint8(p + O.itemRecord + O.bombNum, f.bombs ?? 0);
    v.setUint8(p + O.itemMax + O.bombMax, f.bombsMax ?? 0);
    return mem;
}

/** GameMemory over a fake MEM1, reading guest addresses as the core's GameCube platform does. */
export function fakeTwwMemory(mem: Uint8Array): GameMemory {
    return {
        buildId: 'GZLE01.00',
        commandLine: [],
        moduleBase: 0n,
        read: (address, length) => {
            const off = Number(address) - MEM1_START;
            if (off < 0 || off + length > mem.length) return null;
            return new Bytes(mem.slice(off, off + length));
        },
        isValidRange: () => true,
        resolveSymbol: () => null,
        refreshMappings: () => {},
    };
}
