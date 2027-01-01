import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MEM1_END, MEM1_START } from '../../gamecube/mem1.js';
import { fakePikminMemory } from '../../pikmin/fixtures/fake-pikmin.js';
import { BEST, CARD_DEBT_PAID, BLOYSTERS, FOE_KINDS, COURSE, MARK, DEBT_PAID, EARNED, FIRST_SPRAY_TOLD, LEVEL, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S, PLACES_ITEM, STATE, STORY_FUNCTIONS, STORY_MODE, WORK_KINDS } from '../addresses.js';
import { fakeKept, type FakeThing } from './fake-kept.js';
import { LEVELS } from '../challenge.js';
import { AREAS, PIKMIN2_US_BUILD } from '../stages.js';
import { TREASURE_LISTS, type TreasureList } from '../treasures.js';

/*
 * Hand-made Pikmin 2 memory for tests: a MEM1 with only what the pack reads written into it, at the
 * places addresses.ts names. Values are made up; none is copied from a save.
 */
const PLACE = { system: 0x80600000, section: 0x80601000, state: 0x80602000, course: 0x80603000, time: 0x80604000, movies: 0x80605000, map: 0x80606000, play: 0x80607000, inside: 0x80608000, told: 0x80609000, found: 0x8060a000, pod: 0x8060b000, marks: 0x8060c000, courses: 0x8060d000, ground: 0x8060d100, caves: 0x8060d200, cave: 0x8060e000, captains: 0x80610000, free: 0x80611000, list: 0x80612000, settings: 0x80614000, pad: 0x80616000, titles: 0x80617000, kept: 0x80618000, heap: 0x80619000, courses2: 0x80624000, placers: 0x80625000, objects: 0x80626000, things: 0x80627000, managers: 0x8062a000, foes: 0x8062b000, families: 0x80630000, gauges: 0x80638000, live: 0x80640000, sys: 0x80700000, card: 0x80701000, best: 0x80702000, levels: 0x80706000 } as const;
const CAVE_BYTES = 0x100;
const VISITS = 0x80;
const LIST_BYTES = 0x200;
/** Seen in the running game, 2026-12-31: full health lies here in the captains' settings. */
const FULL_HEALTH_AT = 0x9d0;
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
    /** by the game's number of the kind: how many he has beaten, and how many Pikmin it cost him */
    foes?: Readonly<Record<number, readonly [beaten: number, cost: number]>>;
    /** how many kinds the game says its log has */
    foeKinds?: number;
    /** false: the store is not made yet */
    store?: boolean;
    /** what is kept of the areas he has left, by the game's number of each */
    left?: readonly { readonly course: number; readonly things: readonly FakeThing[] }[];
    /** how far into the store the first of them stands */
    leftFrom?: number;
    /** what the area he is in places */
    here?: readonly FakeHere[];
    /** the creatures about, and the managers of their kinds */
    live?: readonly FakeFoe[];
    /** false: neither the managers nor the gauges are made yet */
    gauges?: false;
    /** false: the gauges are there, the managers are not */
    managers?: false;
    /** the card's best results once a debt is paid: by the game's number of each, its ranks */
    best?: { readonly paid?: FakeRanks; readonly all?: FakeRanks; readonly unpaid?: boolean };
    /** Challenge Mode's levels: each its marks; one not given is closed. Without it the mode can't be played, and its first five are open all the same */
    levels?: readonly number[];
    /** how many levels the game says it has */
    levelCount?: number;
    /** how many ranks the game says each has */
    ranks?: number;
    sprays?: readonly { readonly made?: boolean; readonly count: number; readonly berries: number }[];
}

export type FakeRanks = Readonly<Record<number, readonly number[]>>;

export interface FakeFoe {
    readonly kind: number;
    readonly at?: readonly [number, number, number];
    readonly left?: number;
    readonly full?: number;
    /** its gauge is not to be seen: it hides, or its kind has none */
    readonly noGauge?: boolean;
    readonly unseen?: boolean;
    /** no spray can touch it, as while it waits in the ground */
    readonly untouched?: boolean;
    readonly dead?: boolean;
}

export interface FakeHere {
    readonly kind: keyof typeof WORK_KINDS | 'rock' | 'creature';
    readonly at: readonly [number, number];
    readonly off?: readonly [number, number];
    /** how many of its parts are down or built, or whether a bag is flat */
    readonly come?: number;
    readonly seesaw?: boolean;
    /** the game keeps nothing of it */
    readonly unkept?: boolean;
    /** nothing of it is there: knocked out, or not made yet */
    readonly without?: 'dead' | 'unmade';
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
    /* where the running game has it, not where the reader looks: a wrong place there passed every test */
    put.f32(PLACE.settings + FULL_HEALTH_AT, 200);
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

const PARTS = 5;
const HERE_BYTES = 0x400;

function putHere(put: Put, here: readonly FakeHere[]): void {
    here.forEach(({ kind, at, off = [0, 0], come = 0, seesaw = false, unkept = false, without }, i) => {
        const [placer, object, thing, manager] = [PLACE.placers + i * O.e_bytes, PLACE.objects + i * 0x40, PLACE.things + i * HERE_BYTES, PLACE.managers + i * 4];
        put.u32(i === 0 ? PLACE.kept + O.h_placers : placer - O.e_bytes + O.l_next, placer);
        put.u32(placer + O.e_object, object);
        put.u32(placer + O.e_id, kind === 'creature' ? 0x74656b69 : PLACES_ITEM);
        put.u16(placer + O.e_keeps, unkept ? 0 : 3);
        put.u32(placer + O.e_thing, without ? 0 : thing);
        put.u32(placer + O.e_deaths, without === 'dead' ? 1 : 0);
        [at[0], 0, at[1]].forEach((n, k) => put.f32(placer + O.e_position + k * 4, n));
        [off[0], 0, off[1]].forEach((n, k) => put.f32(placer + O.e_offset + k * 4, n));
        if (kind === 'creature') return;
        put.u32(object + O.i_kind, manager);
        put.u32(manager, kind === 'rock' ? 0x804b0000 : WORK_KINDS[kind]);
        if (kind === 'gate' || kind === 'electricGate') {
            put.u32(thing + O.w_gateDown, come);
            put.u32(thing + O.w_gateParts, PARTS);
        } else if (kind === 'bridge') {
            put.u32(thing + O.w_bridgeBuilt, come);
            put.u32(thing + O.w_bridgeParts, PARTS);
        } else if (kind === 'bag') {
            put.u8(thing + O.w_bagType, seesaw ? 1 : 0);
            put.u8(thing + O.w_bagPressed, come);
        }
    });
}

function putStore(put: Put, { left = [], leftFrom = 0, here = [] }: FakePikmin2): void {
    put.u32(S.kept, PLACE.kept);
    put.u32(PLACE.kept + O.h_bytes, PLACE.heap);
    let from = leftFrom;
    left.forEach(({ course, things }, i) => {
        const { data, sizes } = fakeKept(things);
        const own = PLACE.courses2 + i * 0x40;
        put.u32(i === 0 ? PLACE.kept + O.l_first : own - 0x40 + O.l_next, own);
        put.u32(own + O.h_course, course);
        put.u32(own + O.h_at, from);
        put.u32(own + O.h_total, data.length);
        put.u32(own + O.h_placerCount, sizes.placers);
        put.u32(own + O.h_thingCount, sizes.things);
        put.u32(own + O.h_placerBytes, sizes.bytes[0]);
        put.u32(own + O.h_thingBytes, sizes.bytes[1]);
        data.forEach((byte, k) => put.u8(PLACE.heap + from + k, byte));
        from += data.length;
    });
    putHere(put, here);
}

function putFoes(put: Put, { foes = {}, foeKinds = FOE_KINDS }: FakePikmin2): void {
    put.u32(PLACE.play + O.p_foes, PLACE.foes);
    put.u32(PLACE.play + O.p_foeCount, foeKinds);
    for (const [kind, [beaten, cost]] of Object.entries(foes)) {
        put.u32(PLACE.foes + Number(kind) * O.y_bytes + O.y_beaten, beaten);
        put.u32(PLACE.foes + Number(kind) * O.y_bytes + O.y_cost, cost);
    }
}

const LIVE_BYTES = 0x400;
const GAUGE_BYTES = 0x40;
/* both bloysters are the one manager's, and each says which it is */
const BLOYSTER_KINDS: readonly number[] = [71, 101];

/* a chain of managers, and two of gauges: the captain's is the first of those that show */
function putLive(put: Put, live: readonly FakeFoe[], managers = true): void {
    if (managers) put.u32(S.foes, PLACE.families);
    put.u32(S.gauges, PLACE.gauges);
    const familyOf = ({ kind }: FakeFoe): number => (BLOYSTER_KINDS.includes(kind) ? BLOYSTERS : kind);
    const families = [...new Set(live.map(familyOf))];
    const manager = (i: number): number => PLACE.families + 0x4000 + i * 0x20;
    families.forEach((kind, i) => {
        const link = PLACE.families + 0x100 + i * 0x40;
        put.u32(i === 0 ? PLACE.families + O.q_first : link - 0x40 + O.l_next, link);
        put.u32(link + O.q_kind, kind);
        put.u32(link + O.q_kind + 4, manager(i));
    });
    const ends: Record<'shown' | 'hidden', number> = { shown: PLACE.gauges, hidden: PLACE.gauges + O.j_hidden };
    const hang = (chain: keyof typeof ends, no: number, whose: number): void => {
        const gauge = PLACE.gauges + 0x100 + no * GAUGE_BYTES;
        put.u32(ends[chain] + O.j_next, gauge);
        put.u32(gauge + O.j_whose, whose);
        ends[chain] = gauge;
    };
    hang('shown', 0, PLACE.list);
    live.forEach((foe, i) => {
        const { at = [0, 0, 0], left = 100, full = 100, noGauge = false, unseen = false, untouched = false, dead = false } = foe;
        const own = PLACE.live + i * LIVE_BYTES;
        put.u32(own + O.b_manager, manager(families.indexOf(familyOf(foe))));
        if (familyOf(foe) === BLOYSTERS) put.u32(own + O.b_bloyster, foe.kind);
        put.u32(own + O.b_marks, (dead ? 0 : MARK.alive) + (noGauge ? 0 : MARK.gauge) + (unseen ? MARK.unseen : 0) + (untouched ? MARK.untouched : 0));
        at.forEach((n, k) => put.f32(own + O.b_position + k * 4, n));
        put.f32(own + O.b_left, left);
        put.f32(own + O.b_full, full);
        hang(noGauge ? 'hidden' : 'shown', i + 1, own);
    });
}

const NO_RESULT = 0xffffffff;

/* two lists of pointers to a result, each of which points to its ranks */
function putBest(put: Put, { best, ranks = BEST.ranks }: FakePikmin2): void {
    put.u32(S.card, PLACE.sys);
    put.u32(PLACE.sys + O.r_common, PLACE.card);
    /* its other marks say nothing of the debt */
    put.u8(PLACE.card + O.r_marks, best && !best.unpaid ? 0xff : 0xff & ~CARD_DEBT_PAID);
    ([[O.r_paid, best?.paid], [O.r_all, best?.all]] as const).forEach(([field, his], list) => {
        const table = PLACE.best + list * 0x1000;
        put.u32(PLACE.card + field, table);
        for (let kind = 0; kind < BEST.kinds; kind++) {
            const [own, at] = [table + 0x100 + kind * 0x10, table + 0x800 + kind * 0x10];
            put.u32(table + kind * 4, own);
            put.u32(own + O.r_ranks, at);
            put.u32(own + O.r_count, ranks);
            for (let rank = 0; rank < BEST.ranks; rank++) put.u32(at + rank * 4, his?.[kind]?.[rank] ?? NO_RESULT);
        }
    });
}

const FIRST_OPEN = [1, 1, 1, 1, 1];

/*
 * Each level's marks, then the scores it keeps, which aren't marks. The places are written out, not taken
 * from addresses.ts: in the memory of the running game, 2027-01-01, thirty levels lie here, five of them open.
 */
const LEVEL_BYTES = 28;
function putLevels(put: Put, { levels, levelCount = LEVELS.length }: FakePikmin2): void {
    put.u32(PLACE.card + 12, levelCount);
    put.u32(PLACE.card + 16, PLACE.levels);
    put.u8(PLACE.card + 20, levels ? 0xff : 0xff & ~LEVEL.playable);
    LEVELS.forEach((_, i) => {
        for (let at = 4; at < LEVEL_BYTES; at += 4) put.u32(PLACE.levels + i * LEVEL_BYTES + at, NO_RESULT);
        put.u16(PLACE.levels + i * LEVEL_BYTES, (levels ?? FIRST_OPEN)[i] ?? 0);
    });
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
    if (f.store !== false) putStore(put, f);
    putFoes(put, f);
    putBest(put, f);
    putLevels(put, f);
    if (f.gauges !== false) putLive(put, f.live ?? [], f.managers);
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export const fakePikmin2Memory = (mem: Uint8Array, fails?: (address: number) => boolean): GameMemory => ({ ...fakePikminMemory(mem, fails), buildId: PIKMIN2_US_BUILD });
