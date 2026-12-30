import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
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
    /** slot → the bits of its items ever got */
    itemsGot?: Readonly<Record<number, number>>;
    collect?: readonly number[];
    tact?: number;
    triforce?: number;
    symbol?: number;
    arrows?: number;
    arrowsMax?: number;
    bombs?: number;
    bombsMax?: number;
    frame?: number;
    /** each save table's mTbox and mItem words (dSv_save_c's mMemory), by table */
    savedTables?: Readonly<Record<number, FakeMemBit>>;
    /** the stage's own copy (dSv_info_c's mMemory), and the table it was taken from (mDan) */
    currentTable?: FakeMemBit;
    danStageNo?: number;
    /** a sea sector's salvage word, by sector */
    ocean?: Readonly<Record<number, number>>;
    /** the save's event bytes (dSv_event_c mFlags), by index */
    event?: Readonly<Record<number, number>>;
    /** the actor queue, in order (none: an empty queue) */
    actors?: readonly FakeActor[];
    /** the queue's own count, when a test wants it to disagree with the list */
    queueSize?: number;
    /** each bag's eight slots (dItemNo, the rest 0xFF) and counts */
    beast?: readonly number[];
    beastNum?: readonly number[];
    bait?: readonly number[];
    baitNum?: readonly number[];
    reserve?: readonly number[];
    /** the deliveries ever received (mGetBagItem's word) */
    deliveriesGot?: number;
    /** the spoils ever got (mBeastFlags), by dBeastIdx */
    spoilsGot?: number;
    /** charts by collect-map number: held, treasure salvaged; the deciphered byte */
    chartsHeld?: readonly number[];
    chartsSalvaged?: readonly number[];
    chartsDeciphered?: number;
    /** mWindVec and mWindPower */
    wind?: { vec: readonly [number, number, number]; power: number };
}

export interface FakeMemBit {
    tbox?: number;
    item?: readonly [number, number];
    dungeonItem?: number;
}

export interface FakeActor {
    /** where the actor is in MEM1 */
    at: number;
    procId: number;
    procName: number;
    pos: readonly [number, number, number];
    angleY?: number;
    roomNo?: number;
    /** what it was spawned with, and its health (0 of 0: an actor with none) */
    param?: number;
    health?: number;
    maxHealth?: number;
    /** what its tag says it belongs to, when a test wants a queue that doesn't hold together */
    tagData?: number;
}

/** The queue's actors from here, apart from Link's. */
export const FAKE_ACTORS_AT = 0x80900000;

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
    for (const [slot, bits] of Object.entries(f.itemsGot ?? {})) v.setUint8(p + O.itemsGot + Number(slot), bits);
    (f.collect ?? []).forEach((b, i) => v.setUint8(p + O.collect + O.collectBits + i, b));
    v.setUint8(p + O.collect + O.tact, f.tact ?? 0);
    v.setUint8(p + O.collect + O.triforce, f.triforce ?? 0);
    v.setUint8(p + O.collect + O.symbol, f.symbol ?? 0);
    v.setUint8(p + O.itemRecord + O.arrowNum, f.arrows ?? 0);
    v.setUint8(p + O.itemMax + O.arrowMax, f.arrowsMax ?? 0);
    v.setUint8(p + O.itemRecord + O.bombNum, f.bombs ?? 0);
    v.setUint8(p + O.itemMax + O.bombMax, f.bombsMax ?? 0);
    writeBagsAndCharts(v, p, f);
    writeSaveBits(v, at, f);
    writeActorQueue(v, at, f);
    const wind = at(TWW_SYMBOLS.g_env_light + O.wind);
    (f.wind?.vec ?? [0, 0, 0]).forEach((n, i) => v.setFloat32(wind + O.windVec + i * 4, n));
    v.setFloat32(wind + O.windPower, f.wind?.power ?? 0);
    /* the struct's other winds, never the one in use: a power a place asks for (mCustomWindPower),
     * and the angle the Wind Waker set (mTactWindAngleY) */
    v.setFloat32(wind + 0x24, 0.9);
    v.setInt16(wind + 0x2a, 0x2000);
    return mem;
}

function writeBagsAndCharts(v: DataView, p: number, f: FakeTww): void {
    const BAG_SLOTS = 8;
    for (let i = 0; i < BAG_SLOTS; i++) {
        v.setUint8(p + O.bagItem + O.beast + i, f.beast?.[i] ?? 0xff);
        v.setUint8(p + O.bagItem + O.bait + i, f.bait?.[i] ?? 0xff);
        v.setUint8(p + O.bagItem + O.reserve + i, f.reserve?.[i] ?? 0xff);
        v.setUint8(p + O.bagItemRecord + O.beastNum + i, f.beastNum?.[i] ?? 0);
        v.setUint8(p + O.bagItemRecord + O.baitNum + i, f.baitNum?.[i] ?? 0);
    }
    v.setUint32(p + O.getBagItem + O.reserveGot, f.deliveriesGot ?? 0);
    v.setUint8(p + O.getBagItem + O.beastGot, f.spoilsGot ?? 0);
    /* chart n is bit (n - 1) & 31 of big-endian word (n - 1) >> 5, as isGetMap reads it */
    const setChart = (at: number, n: number) => {
        const word = at + ((n - 1) >> 5) * 4;
        v.setUint32(word, (v.getUint32(word) | (1 << ((n - 1) & 31))) >>> 0);
    };
    for (const n of f.chartsHeld ?? []) setChart(p + O.map + O.mapGet, n);
    for (const n of f.chartsSalvaged ?? []) setChart(p + O.map + O.mapComplete, n);
    v.setUint8(p + O.map + O.mapTriforce, f.chartsDeciphered ?? 0);
}

function writeMemBit(v: DataView, base: number, m: FakeMemBit): void {
    v.setUint32(base + O.tbox, m.tbox ?? 0);
    v.setUint32(base + O.itemBits, m.item?.[0] ?? 0);
    v.setUint32(base + O.itemBits + 4, m.item?.[1] ?? 0);
    v.setUint8(base + O.dungeonItem, m.dungeonItem ?? 0);
}

function writeSaveBits(v: DataView, at: (addr: number) => number, f: FakeTww): void {
    const info = TWW_SYMBOLS.g_dComIfG_gameInfo;
    for (const [t, m] of Object.entries(f.savedTables ?? {}))
        writeMemBit(v, at(info + O.savedMemory + Number(t) * TWW_SIZES.dSv_memBit_c), m);
    if (f.currentTable) writeMemBit(v, at(info + O.memory), f.currentTable);
    v.setInt8(at(info + O.danStageNo), f.danStageNo ?? -1);
    for (const [sector, word] of Object.entries(f.ocean ?? {})) v.setUint16(at(info + O.ocean + Number(sector) * 2), word);
    for (const [i, byte] of Object.entries(f.event ?? {})) v.setUint8(at(info + O.event + Number(i)), byte);
}

function writeActorQueue(v: DataView, at: (addr: number) => number, f: FakeTww): void {
    const actors = f.actors ?? [];
    const queue = at(TWW_SYMBOLS.g_fopAcTg_Queue);
    const nodeOf = (a: FakeActor) => a.at + O.actorTag;
    const first = actors[0];
    v.setUint32(queue + O.listHead, first ? nodeOf(first) : 0);
    v.setInt32(queue + O.listSize, f.queueSize ?? actors.length);
    actors.forEach((a, i) => {
        const base = at(a.at);
        const next = actors[i + 1];
        v.setUint32(base + O.procId, a.procId);
        v.setInt16(base + O.procName, a.procName);
        v.setFloat32(base + O.pos, a.pos[0]);
        v.setFloat32(base + O.pos + 4, a.pos[1]);
        v.setFloat32(base + O.pos + 8, a.pos[2]);
        v.setInt16(base + O.shapeAngle + 2, a.angleY ?? 0);
        v.setInt8(base + O.roomNo, a.roomNo ?? 0);
        v.setUint32(base + O.param, a.param ?? 0xffffffff);
        v.setInt8(base + O.health, a.health ?? 0);
        v.setInt8(base + O.maxHealth, a.maxHealth ?? 0);
        v.setUint32(base + O.actorTag + O.nodeNext, next ? nodeOf(next) : 0);
        v.setUint32(base + O.actorTag + O.tagData, a.tagData ?? a.at);
    });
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
