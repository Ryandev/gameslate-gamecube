import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MEM1_END, MEM1_START } from '../../gamecube/mem1.js';
import { fakePikminMemory } from '../../pikmin/fixtures/fake-pikmin.js';
import { COURSE, DEBT_PAID, EARNED, FIRST_SPRAY_TOLD, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S, STATE, STORY_FUNCTIONS, STORY_MODE } from '../addresses.js';
import { AREAS, PIKMIN2_US_BUILD } from '../stages.js';
import { TREASURE_LISTS, type TreasureList } from '../treasures.js';

/*
 * Hand-made Pikmin 2 memory for tests: a MEM1 with only what the pack reads written into it, at the
 * places addresses.ts names. Values are made up; none is copied from a save.
 */
const PLACE = { system: 0x80600000, section: 0x80601000, state: 0x80602000, course: 0x80603000, time: 0x80604000, movies: 0x80605000, map: 0x80606000, play: 0x80607000, inside: 0x80608000, told: 0x80609000, found: 0x8060a000, pod: 0x8060b000, marks: 0x8060c000, courses: 0x8060d000, ground: 0x8060d100, caves: 0x8060d200, cave: 0x8060e000, captains: 0x80610000, free: 0x80611000, list: 0x80612000, settings: 0x80614000, pad: 0x80616000, titles: 0x80617000 } as const;
const CAVE_BYTES = 0x100;
const VISITS = 0x80;
const LIST_BYTES = 0x200;
const MOST_CAPTAINS = 2;

export interface FakeCaptain {
    readonly at?: readonly [number, number, number];
    readonly facing?: number;
    readonly health?: number;
}

export interface FakeArea {
    readonly open?: boolean;
    readonly visited?: boolean;
    readonly ground?: number;
    /** cave by cave: how often he has been down, and what he has found there */
    readonly caves?: readonly (readonly [visits: number, found: number])[];
}

export interface FakePikmin2 {
    /** false: the game has made nothing yet */
    made?: boolean;
    titles?: boolean;
    /** a battle, or the challenge */
    other?: boolean;
    mode?: number;
    state?: number;
    map?: boolean;
    film?: boolean;
    day?: number;
    hour?: number;
    course?: number;
    /** the four letters of the cave he is in, and how many floors he has gone down */
    cave?: readonly [code: string, level: number];
    captains?: readonly FakeCaptain[];
    played?: number;
    pokos?: number;
    debtPaid?: boolean;
    /** the ship's, by list and place */
    treasures?: readonly (readonly [TreasureList, number])[];
    /** seen, and not yet the ship's */
    seen?: readonly (readonly [TreasureList, number])[];
    pod?: readonly (readonly [TreasureList, number])[];
    /** how many of the longer list the game says it has */
    listed?: number;
    areas?: readonly FakeArea[];
    /** a test cave the game keeps after an area's own */
    spareCave?: boolean;
    onions?: number;
    met?: number;
    inside?: readonly (readonly [number, number, number])[];
    alive?: readonly number[];
    seeds?: readonly number[];
    sprays?: readonly { readonly made?: boolean; readonly count: number; readonly berries: number }[];
}

type Put = ReturnType<typeof putter>;

function putter(mem: Uint8Array) {
    const v = new DataView(mem.buffer);
    return {
        u32: (at: number, value: number): void => v.setUint32(at - MEM1_START, value),
        u8: (at: number, value: number): void => v.setUint8(at - MEM1_START, value),
        u16: (at: number, value: number): void => v.setUint16(at - MEM1_START, value),
        f32: (at: number, value: number): void => v.setFloat32(at - MEM1_START, value),
        or: (at: number, value: number): void => v.setUint8(at - MEM1_START, v.getUint8(at - MEM1_START) | value),
    };
}

function putLists(put: Put, at: number, bytes: number, f: { readonly had: FakePikmin2['treasures']; readonly seen?: FakePikmin2['seen']; readonly listed?: number; readonly mark: number }): void {
    (['treasure', 'kit'] as const).forEach((list, i) => {
        const own = at + (list === 'kit' ? O.k_kit : O.k_treasure);
        put.u16(own, list === 'treasure' ? (f.listed ?? TREASURE_LISTS[list]) : TREASURE_LISTS[list]);
        put.u32(own + O.k_bytes, bytes + i * LIST_BYTES);
        for (const [which, index] of f.seen ?? []) if (which === list) put.u8(bytes + i * LIST_BYTES + index, 1);
        for (const [which, index] of f.had ?? []) if (which === list) put.or(bytes + i * LIST_BYTES + index, f.mark);
    });
}

function putStory(put: Put, f: FakePikmin2): void {
    put.u32(S.play, PLACE.play);
    put.u32(PLACE.play + O.p_pokos, f.pokos ?? 0);
    /* its other marks say nothing of the debt */
    put.u8(PLACE.play + O.p_story, 0xfe & ~DEBT_PAID);
    if (f.debtPaid) put.or(PLACE.play + O.p_story, DEBT_PAID);
    put.u8(PLACE.play + O.p_onions, f.onions ?? 0b010);
    put.u8(PLACE.play + O.p_met, f.met ?? 0b00010);
    put.u32(PLACE.play + O.p_inside, PLACE.inside);
    (f.inside ?? []).forEach((grown, c) => grown.forEach((n, g) => put.u32(PLACE.inside + (c * 3 + g) * 4, n)));
    put.u32(PLACE.play + O.p_told, PLACE.told);
    (f.sprays ?? []).forEach((s, i) => {
        const bit = FIRST_SPRAY_TOLD + i;
        if (s.made ?? true) put.or(PLACE.told + (bit >> 3), 1 << (bit & 7));
        put.u32(PLACE.play + O.p_sprays + i * 4, s.count);
        put.u32(PLACE.play + O.p_berries + i * 4, s.berries);
    });
    put.u32(PLACE.play + O.p_found, PLACE.found);
    putLists(put, PLACE.found, PLACE.marks, { had: f.treasures, seen: f.seen, listed: f.listed, mark: EARNED });
    put.u32(PLACE.play + O.p_pod, PLACE.pod);
    putLists(put, PLACE.pod, PLACE.marks + 2 * LIST_BYTES, { had: f.pod, mark: 1 });
    put.u32(PLACE.play + O.p_courses, PLACE.courses);
    put.u32(PLACE.play + O.p_ground, PLACE.ground);
    put.u32(PLACE.play + O.p_caves, PLACE.caves);
    AREAS.forEach((area, i) => {
        const his = f.areas?.[i] ?? {};
        put.u8(PLACE.courses + i, (his.open ? COURSE.open : 0) | (his.visited ? COURSE.visited : 0));
        put.u8(PLACE.ground + i, his.ground ?? 0);
        const [own, bytes] = [PLACE.caves + i * O.o_bytes, PLACE.cave + i * CAVE_BYTES];
        put.u8(own + O.o_count, area.caves.length + (f.spareCave ? 1 : 0));
        put.u32(own + O.o_found, bytes);
        put.u32(own + O.o_visits, bytes + VISITS);
        (his.caves ?? []).forEach(([visits, found], k) => {
            put.u8(bytes + k, found);
            put.u32(bytes + VISITS + k * 4, visits);
        });
    });
}

function putPlace(put: Put, f: FakePikmin2): void {
    put.u32(PLACE.section + O.g_course, PLACE.course);
    put.u32(PLACE.course + O.c_index, f.course ?? 1);
    put.u8(PLACE.system + O.s_cave, f.cave ? 1 : 0);
    [...(f.cave?.[0] ?? '')].forEach((c, i) => put.u8(PLACE.section + O.g_caveId + i, c.charCodeAt(0)));
    put.u32(PLACE.section + O.g_level, f.cave?.[1] ?? 0);
    (f.alive ?? []).forEach((n, c) => put.u32(S.alive + 4 + c * 4, n));
    (f.seeds ?? []).forEach((n, c) => put.u32(S.seeds + 4 + c * 4, n));
    put.u32(S.captains, PLACE.captains);
    put.u32(PLACE.captains + O.n_most, MOST_CAPTAINS);
    put.u32(PLACE.captains + O.n_list, PLACE.list);
    put.u32(PLACE.captains + O.n_free, PLACE.free);
    put.u32(PLACE.captains + O.n_settings, PLACE.settings);
    put.f32(PLACE.settings + O.n_full, 200);
    const his = f.captains ?? [{}];
    for (let i = 0; i < MOST_CAPTAINS; i++) {
        const [captain, own] = [his[i], PLACE.list + i * O.a_bytes];
        put.u8(PLACE.free + i, captain ? 0 : 1);
        (captain?.at ?? [10, 20, -30]).forEach((n, k) => put.f32(own + O.a_position + k * 4, n));
        put.f32(own + O.a_facing, captain?.facing ?? 0);
        put.f32(own + O.a_health, captain?.health ?? 200);
        put.u32(own + O.a_pad, i === (f.played ?? 0) ? PLACE.pad : 0);
    }
}

export function fakePikmin2Mem1(f: FakePikmin2 = {}): Uint8Array {
    const mem = new Uint8Array(MEM1_END - MEM1_START);
    if (f.made === false) return mem;
    const put = putter(mem);
    put.u32(S.system, PLACE.system);
    put.u32(PLACE.system + O.s_ticks, 777);
    put.u32(PLACE.system + O.s_time, PLACE.time);
    put.u32(PLACE.system + O.s_mode, f.mode ?? STORY_MODE);
    put.u32(PLACE.system + O.s_section, PLACE.section);
    put.u32(S.treasures, f.titles ? 0 : PLACE.titles);
    put.u32(PLACE.section, f.other ? STORY_FUNCTIONS + 0x100 : STORY_FUNCTIONS);
    put.u32(PLACE.section + O.g_state, PLACE.state);
    put.u32(PLACE.state + O.m_state, f.state ?? (f.cave ? STATE.cave : STATE.area));
    put.u32(S.movies, PLACE.movies);
    put.u32(PLACE.movies + O.v_state, f.film ? 1 : 0);
    put.u32(S.map, f.map === false ? 0 : PLACE.map);
    put.f32(PLACE.time + O.t_hour, f.hour ?? 13);
    put.f32(PLACE.time + O.t_endHour, 19);
    put.f32(PLACE.time + O.t_daySeconds, 1200);
    /* the game counts its days from 0 */
    put.u32(PLACE.time + O.t_day, (f.day ?? 8) - 1);
    putStory(put, f);
    putPlace(put, f);
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export const fakePikmin2Memory = (mem: Uint8Array, fails?: (address: number) => boolean): GameMemory => ({ ...fakePikminMemory(mem, fails), buildId: PIKMIN2_US_BUILD });
