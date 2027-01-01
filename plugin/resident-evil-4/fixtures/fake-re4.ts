import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MEM1_START, RE4_ENEMY, RE4_OFFSETS as O, RE4_SIZES, RE4_STEP, RE4_SYMBOLS } from '../addresses.js';
import { RE4_US_BUILD } from '../rooms.js';

/*
 * Hand-made Resident Evil 4 memory for tests: a MEM1 with only what the pack reads written into
 * it, at the places addresses.ts names. Values are made up; none is copied from a save.
 */
const MEM1_BYTES = 24 * 1024 * 1024;
const GLOBAL = 0x80400000;
const PLAYER = 0x80500000;
const ITEMS = 0x80600000;
const ROOMS = 0x80700000;
const ENEMIES = 0x80800000;

export interface FakeItem {
    no: number;
    count: number;
    /** 0: an empty place, whose number is left over */
    flags?: number;
    owner?: number;
    loaded?: number;
}

export interface FakeFoe {
    kind: number;
    type?: number;
    carries?: number;
    growth?: number;
    /** what the game marks it with; drawn and alive unless told */
    marks?: number;
    state?: number;
    step?: readonly [routine: number, part: number, begun?: number];
    health?: readonly [number, number];
    at?: readonly [number, number, number];
    turn?: number;
    entry?: number;
}

export interface FakeRoom {
    room: number;
    entered?: number;
    /** what the room's own script has marked */
    flags?: readonly number[];
    taken?: readonly number[];
    furniture?: readonly number[];
}

export interface FakeRe4 {
    /** false: the game hasn't made its globals yet */
    game?: boolean;
    step?: number;
    room?: number;
    chapter?: number;
    pesetas?: number;
    health?: readonly [number, number];
    partnerHealth?: readonly [number, number];
    character?: number;
    /** the taken items' bytes, from the first */
    taken?: readonly number[];
    /** the story's marks and the doors', from the first byte */
    story?: readonly number[];
    doors?: readonly number[];
    held?: readonly FakeItem[];
    /** who is in the room, and the bytes of who was beaten */
    foes?: readonly FakeFoe[];
    beaten?: readonly number[];
    rooms?: readonly FakeRoom[];
    /** null: no player object */
    at?: readonly [number, number, number] | null;
    turn?: number;
}

export function fakeRe4Mem1(f: FakeRe4 = {}): Uint8Array {
    const mem = new Uint8Array(MEM1_BYTES);
    const v = new DataView(mem.buffer);
    const u32 = (at: number, value: number) => v.setUint32(at - MEM1_START, value);
    const u16 = (at: number, value: number) => v.setUint16(at - MEM1_START, value);
    const u8 = (at: number, value: number) => v.setUint8(at - MEM1_START, value);
    const f32 = (at: number, value: number) => v.setFloat32(at - MEM1_START, value);
    if (f.game === false) return mem;
    u32(RE4_SYMBOLS.global, GLOBAL);
    u8(GLOBAL + O.g_step, f.step ?? RE4_STEP.play);
    u16(GLOBAL + O.g_room, f.room ?? 0x101);
    u8(GLOBAL + O.g_chapter, f.chapter ?? 0);
    u32(GLOBAL + O.g_pesetas, f.pesetas ?? 0);
    u32(GLOBAL + O.g_frame, 4321);
    const [health, healthMax] = f.health ?? [1200, 2400];
    u16(GLOBAL + O.g_health, health);
    u16(GLOBAL + O.g_healthMax, healthMax);
    const [partner, partnerMax] = f.partnerHealth ?? [700, 1200];
    u16(GLOBAL + O.g_partnerHealth, partner);
    u16(GLOBAL + O.g_partnerHealthMax, partnerMax);
    u8(GLOBAL + O.g_character, f.character ?? 0);
    (f.taken ?? []).forEach((b, i) => u8(GLOBAL + O.g_taken + i, b));
    (f.story ?? []).forEach((b, i) => u8(GLOBAL + O.g_story + i, b));
    (f.doors ?? []).forEach((b, i) => u8(GLOBAL + O.g_doors + i, b));

    (f.beaten ?? []).forEach((b, i) => u8(GLOBAL + O.g_beaten + i, b));

    const held = f.held ?? [{ no: 0x23, count: 1 }];
    u32(RE4_SYMBOLS.items + O.im_list, ITEMS);
    u32(RE4_SYMBOLS.items + O.im_count, held.length);
    held.forEach((item, i) => {
        const at = ITEMS + i * RE4_SIZES.item;
        u16(at + O.i_id, item.no);
        u16(at + O.i_count, item.count);
        /* the top bits are the gun's own, not rounds */
        u16(at + O.i_loaded, 0x6000 | (item.loaded ?? 0));
        u8(at + O.i_flags, item.flags ?? 1);
        u8(at + O.i_owner, item.owner ?? 0);
    });

    const rooms = f.rooms ?? [{ room: 0x101, entered: 0x80 }];
    u16(RE4_SYMBOLS.rooms + O.rm_count, rooms.length);
    u32(RE4_SYMBOLS.rooms + O.rm_records, ROOMS);
    rooms.forEach((room, i) => {
        const at = ROOMS + i * RE4_SIZES.roomRecord;
        u16(at + O.r_room, room.room);
        u8(at + O.r_entered, room.entered ?? 0);
        (room.flags ?? []).forEach((b, k) => u8(at + O.r_flags + k, b));
        (room.taken ?? []).forEach((b, k) => u8(at + O.r_taken + k, b));
        (room.furniture ?? []).forEach((b, k) => u8(at + O.r_furniture + k, b));
    });

    const foes = f.foes ?? [];
    u32(RE4_SYMBOLS.enemies + O.em_list, ENEMIES);
    u32(RE4_SYMBOLS.enemies + O.em_count, foes.length);
    u32(RE4_SYMBOLS.enemies + O.em_stride, RE4_SIZES.enemy);
    foes.forEach((foe, i) => {
        const at = ENEMIES + i * RE4_SIZES.enemy;
        u32(at + O.e_marks, foe.marks ?? (RE4_ENEMY.exists | RE4_ENEMY.drawn));
        (foe.at ?? [0, 0, 0]).forEach((n, k) => f32(at + O.e_position + k * 4, n));
        f32(at + O.e_turnY, foe.turn ?? 0);
        const [routine, part, begun = 0] = foe.step ?? [1, 0];
        u8(at + O.e_routine, routine);
        u8(at + O.e_routinePart, part);
        u8(at + O.e_routineBegun, begun);
        u8(at + O.e_kind, foe.kind);
        u8(at + O.e_type, foe.type ?? 0);
        const [left, full] = foe.health ?? [1000, 1000];
        u16(at + O.e_health, left);
        u16(at + O.e_healthMax, full);
        u8(at + O.e_entry, foe.entry ?? i);
        u32(at + O.e_state, foe.state ?? 0);
        u32(at + O.e_carries, foe.carries ?? 0);
        u8(at + O.e_growth, foe.growth ?? 0);
    });

    if (f.at !== null) {
        u32(RE4_SYMBOLS.player, PLAYER);
        (f.at ?? [1000, 200, -3000]).forEach((n, i) => f32(PLAYER + O.p_position + i * 4, n));
        f32(PLAYER + O.p_turnY, f.turn ?? 0);
    }
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export function fakeRe4Memory(mem: Uint8Array, fails: (address: number, reads: number) => boolean = () => false): GameMemory {
    let reads = 0;
    const read = (address: bigint, length: number): Bytes | null => {
        const at = Number(address) - MEM1_START;
        reads++;
        if (at < 0 || at + length > mem.length || fails(Number(address), reads)) return null;
        return new Bytes(mem.slice(at, at + length));
    };
    return {
        buildId: RE4_US_BUILD,
        commandLine: [],
        moduleBase: 0n,
        read,
        isValidRange: (address, length) => read(address, length) !== null,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
}
