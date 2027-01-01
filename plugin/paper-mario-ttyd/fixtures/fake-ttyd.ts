import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MEM1_START } from '../../gamecube/mem1.js';
import { TTYD_CHARACTER as N, TTYD_FIGHTERS, TTYD_OFFSETS as O, TTYD_PLANE, TTYD_SEQUENCE, TTYD_SIZES, TTYD_SYMBOLS } from '../addresses.js';
import { TTYD_US_BUILD } from '../rooms.js';

/*
 * Hand-made Thousand-Year Door memory for tests: a MEM1 with only what the pack reads written into
 * it, at the places addresses.ts names. Values are made up; none is copied from a save.
 */
const MEM1_BYTES = 24 * 1024 * 1024;
const SAVE = 0x80400000;
const PLAYER = 0x80500000;
const POUCH = 0x80600000;
const PLANE = 0x80700000;
const BATTLE = 0x80800000;
const FIGHTER = 0x80810000;
const RUN_INTO = 0x80900000;
const CHARACTERS = 0x80910000;
const GROUPS = 0x80940000;
const FOLLOWERS = 0x80980000;

/** Someone set up in the room; the one in slot 0 is the first. */
export interface FakeCharacter {
    at: readonly [number, number, number];
    flags?: number;
    /** the bytes of the game's own name, in hex */
    called?: string;
    /** the row of the table of characters, none at all without one */
    row?: number;
    talks?: boolean;
    /** the first foe of its fight */
    unit?: number;
}
export interface FakeFoe {
    unit: number;
    hp: readonly [left: number, full: number];
    at?: readonly [number, number, number];
    /** on Mario's side, or nobody's */
    side?: 0 | 2;
}

export interface FakeTtyd {
    sequence?: number;
    map?: string;
    story?: number;
    /** the Trouble Center's job in hand, and its count */
    job?: readonly [no: number, count: number];
    /** the numbers of the saved flags that are set */
    flags?: readonly number[];
    /** null: no player object yet */
    at?: readonly [number, number, number] | null;
    direction?: number;
    /** folded into a plane, and which way it flies */
    plane?: 'left' | 'right';
    /** false: what Mario carries isn't made yet */
    carries?: boolean;
    hp?: readonly [number, number];
    fp?: readonly [number, number];
    coins?: number;
    level?: number;
    starPoints?: number;
    starPieces?: number;
    shineSprites?: number;
    bp?: readonly [number, number];
    /** Mario's points as the battle he is in has them, after its stage and a foe or two; 'setup': nobody there yet */
    battle?: { readonly hp: number; readonly fp: number; readonly partner?: { readonly kind: number; readonly hp: number } } | 'setup';
    /** in that battle, after those: the foes, and the slot of who he ran into */
    foes?: readonly FakeFoe[];
    metAs?: number;
    characters?: readonly FakeCharacter[];
    sp?: readonly [number, number];
    /** who is out with him, by number, and the points of one in a battle */
    out?: number;
    partnerHp?: readonly [number, number];
    /** who has joined, by number; and the rank of each, else none */
    partners?: readonly number[];
    ranks?: Readonly<Record<number, number>>;
    keyItems?: readonly number[];
    items?: readonly number[];
    badges?: readonly number[];
    worn?: readonly number[];
    /** whole blocks of a real save, laid in place of the made-up ones */
    save?: Uint8Array;
    pouch?: Uint8Array;
}

type Put = (at: number, value: number) => void;

function putCharacters({ u32, f32, u8 }: { u32: Put; f32: Put; u8: Put }, all: readonly FakeCharacter[]): void {
    u32(TTYD_SYMBOLS.characters, all.length);
    /* room for one more, who isn't there */
    u32(TTYD_SYMBOLS.characters + N.listMax, all.length + 1);
    u32(TTYD_SYMBOLS.characters + N.listEntries, CHARACTERS);
    all.forEach(({ at, flags = 0, called = '', row, talks = false, unit }, slot) => {
        const entry = CHARACTERS + slot * N.bytes;
        u32(entry, (flags | N.inUse) >>> 0);
        for (let i = 0; i < called.length; i += 2) u8(entry + N.name + i / 2, parseInt(called.slice(i, i + 2), 16));
        if (row !== undefined) u32(entry + N.kind, TTYD_SYMBOLS.characterKinds + row * N.kindBytes);
        at.forEach((n, i) => f32(entry + N.position + i * 4, n));
        u32(entry + N.talk, talks ? 0x80a00000 : 0);
        if (unit === undefined) return;
        /* the group, its first fighter, that one's kind, and the number it starts with */
        const group = GROUPS + slot * 0x40;
        u32(entry + N.fight, group);
        u32(group + 4, group + 0x10);
        u32(group + 0x10, group + 0x20);
        u32(group + 0x20, unit);
    });
}

export function fakeTtydMem1(f: FakeTtyd = {}): Uint8Array {
    const mem = new Uint8Array(MEM1_BYTES);
    const v = new DataView(mem.buffer);
    const u32 = (at: number, value: number) => v.setUint32(at - MEM1_START, value);
    const u16 = (at: number, value: number) => v.setUint16(at - MEM1_START, value);
    const s16 = (at: number, value: number) => v.setInt16(at - MEM1_START, value);
    const f32 = (at: number, value: number) => v.setFloat32(at - MEM1_START, value);
    u32(TTYD_SYMBOLS.sequence, f.sequence ?? TTYD_SEQUENCE.play);
    u32(TTYD_SYMBOLS.save, SAVE);
    if (f.save) mem.set(f.save, SAVE - MEM1_START);
    else {
        u32(SAVE + O.s_retraces, 4321);
        [...(f.map ?? 'gor_01')].forEach((c, i) => v.setUint8(SAVE + O.s_map + i - MEM1_START, c.charCodeAt(0)));
        u32(SAVE + O.s_story, f.story ?? 0);
        (f.job ?? [0, 0]).forEach((n, i) => v.setUint8(SAVE + (i === 0 ? O.s_job : O.s_jobWork) - MEM1_START, n));
        for (const flag of f.flags ?? []) {
            const word = SAVE + O.s_flags + Math.floor(flag / 32) * 4;
            u32(word, (v.getUint32(word - MEM1_START) | (1 << flag % 32)) >>> 0);
        }
    }
    putCharacters({ u32, f32, u8: (at, value) => v.setUint8(at - MEM1_START, value) }, f.characters ?? []);
    if (f.battle) {
        u32(TTYD_SYMBOLS.battle, BATTLE);
        u32(SAVE + O.s_fight, RUN_INTO);
        if (f.metAs !== undefined) u32(RUN_INTO + N.metAs, CHARACTERS + f.metAs * N.bytes);
        (f.foes ?? []).forEach(({ unit: kind, hp, at = [0, 0, 0], side }, i) => {
            const unit = FIGHTER + (i + 8) * 0x1000;
            u32(BATTLE + O.b_units + (i + 8) * 4, unit);
            u32(unit + O.u_kind, kind);
            v.setInt8(unit + O.u_side - MEM1_START, side ?? TTYD_FIGHTERS.foes);
            at.forEach((n, axis) => f32(unit + O.u_position + axis * 4, n));
            s16(unit + O.u_hp, hp[0]);
            s16(unit + O.u_hpMax, hp[1]);
        });
        /* the first place is empty, the second somebody else's */
        const fighters = f.battle === 'setup' ? [] : [{ kind: 0x17, hp: 20, fp: 0 }, { kind: TTYD_FIGHTERS.mario, hp: f.battle.hp, fp: f.battle.fp }, ...(f.battle.partner ? [{ ...f.battle.partner, fp: 0 }] : [])];
        fighters.forEach(({ kind, hp, fp }, i) => {
            const unit = FIGHTER + i * 0x1000;
            u32(BATTLE + O.b_units + (i + 1) * 4, unit);
            u32(unit + O.u_kind, kind);
            s16(unit + O.u_hp, hp);
            s16(unit + O.u_fp, fp);
        });
    }
    if (f.at !== null) {
        u32(TTYD_SYMBOLS.player, PLAYER);
        (f.at ?? [100, 20, -30]).forEach((n, i) => f32(PLAYER + O.p_position + i * 4, n));
        f32(PLAYER + O.p_direction, f.direction ?? 0);
        /* the second of the two pointers, so that the number is read */
        v.setInt8(PLAYER + O.p_partner - MEM1_START, f.out === undefined ? -1 : 1);
        if (f.out !== undefined) {
            u32(TTYD_SYMBOLS.followers + 4, FOLLOWERS);
            v.setInt8(FOLLOWERS + O.f_member - MEM1_START, f.out);
        }
        if (f.plane) {
            u16(PLAYER + O.p_motion, TTYD_PLANE.motion);
            u32(PLAYER + O.p_motionWork, PLANE);
            /* another flag beside it, as in a dive */
            u32(PLANE, 0x10 + (f.plane === 'right' ? TTYD_PLANE.flagRight : 0));
        }
    }
    if (f.carries === false) return mem;
    u32(TTYD_SYMBOLS.pouch, POUCH);
    if (f.pouch) {
        mem.set(f.pouch, POUCH - MEM1_START);
        return mem;
    }
    const [hp, hpMax] = f.hp ?? [10, 11];
    const [fp, fpMax] = f.fp ?? [5, 6];
    const plain = [
        [O.c_hp, hp], [O.c_hpMax, hpMax], [O.c_fp, fp], [O.c_fpMax, fpMax], [O.c_coins, f.coins ?? 7], [O.c_level, f.level ?? 1],
        [O.c_bp, f.bp?.[0] ?? 3], [O.c_bpMax, f.bp?.[1] ?? 4],
        [O.c_starPoints, f.starPoints ?? 8], [O.c_starPieces, f.starPieces ?? 9], [O.c_shineSprites, f.shineSprites ?? 12],
        [O.c_sp, f.sp?.[0] ?? 0], [O.c_spMax, f.sp?.[1] ?? 0],
    ] as const;
    for (const [at, value] of plain) s16(POUCH + at, value);
    /* a partner who hasn't joined has a record too, with everything but the bit */
    for (let no = 0; no < 8; no++) {
        const record = POUCH + O.c_partners + no * TTYD_SIZES.partner;
        s16(record, (f.partners ?? []).includes(no) ? 3 : 2);
        s16(record + TTYD_SIZES.partnerHp, f.partnerHp?.[0] ?? 13 + no);
        s16(record + TTYD_SIZES.partnerHpMax, f.partnerHp?.[1] ?? 23 + no);
        s16(record + TTYD_SIZES.partnerRank, f.ranks?.[no] ?? 0);
    }
    const lists = [[O.c_keyItems, f.keyItems], [O.c_items, f.items], [O.c_badges, f.badges], [O.c_worn, f.worn]] as const;
    for (const [at, list] of lists) (list ?? []).forEach((no, i) => s16(POUCH + at + i * 2, no));
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export function fakeTtydMemory(mem: Uint8Array, fails: (address: number) => boolean = () => false): GameMemory {
    const read = (address: bigint, length: number): Bytes | null => {
        const at = Number(address) - MEM1_START;
        return fails(Number(address)) || at < 0 || at + length > mem.length ? null : new Bytes(mem.slice(at, at + length));
    };
    return {
        buildId: TTYD_US_BUILD,
        commandLine: [],
        moduleBase: 0n,
        read,
        isValidRange: (address, length) => read(address, length) !== null,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
}
