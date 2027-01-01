import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { BOX_FUNCTIONS, BOX_IN_PLACE, BRIDGE_FUNCTIONS, KIND, PAGE, PAGE_BYTES, PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S, SCREEN, SECTION } from '../addresses.js';
import { MEM1_END, MEM1_START } from '../../gamecube/mem1.js';
import { PARTS } from '../parts.js';
import { fakeStore, type FakeAreaLeft } from './fake-store.js';
import { PIKMIN_US_BUILD } from '../stages.js';

/*
 * Hand-made Pikmin memory for tests: a MEM1 with only what the pack reads written into it, at the
 * places addresses.ts names. Values are made up; none is copied from a save.
 */
const PLACE = { settings: 0x80500000, movies: 0x80501000, area: 0x80502000, system: 0x80503000, player: 0x80504000, parts: 0x80505000, items: 0x80510000, fixed: 0x80511000, works: 0x80512000, captains: 0x80513000, list: 0x80513100, captain: 0x80514000, props: 0x80516000, map: 0x80518000, told: 0x80519000, pages: 0x80519800, radar: 0x8051a000, kept: 0x8051b000, keptAreas: 0x8051c000, keptBytes: 0x80520000, lying: 0x80700000, things: 0x80600000, creatures: 0x80540000, bigOnes: 0x80800000 } as const;
const THING_BYTES = 0x1000;
const PART_BYTES = 0xe0;

export type FakeWork =
    | { readonly kind: 'wall'; readonly at: readonly [number, number]; readonly stage: number }
    | { readonly kind: 'bridge'; readonly at: readonly [number, number]; readonly built: number }
    | { readonly kind: 'box'; readonly at: readonly [number, number]; readonly to: readonly [number, number]; readonly inPlace: boolean }
    /** the ship, on the walls' list */
    | { readonly kind: 'ship'; readonly at: readonly [number, number] }
    /** a thing on the same list that is none of them: an onion */
    | { readonly kind: 'onion' };

export interface FakeLying {
    readonly id: string;
    readonly at: readonly [number, number, number];
    /** where it lay at first; absent: where it is */
    readonly from?: readonly [number, number, number];
    /** who has it */
    readonly in?: 'creature' | 'big';
}

/** A creature of the area, by the game's number for its kind. */
export interface FakeCreature {
    readonly kind: number;
    readonly at: readonly [number, number, number];
    readonly left?: number;
    /** still in the ground */
    readonly buried?: boolean;
    /** its place in the list is free: what stood there is gone */
    readonly gone?: boolean;
    /** it has no life gauge */
    readonly noGauge?: boolean;
}
/** One the game runs as a boss, by the number of its list. */
export interface FakeBig {
    readonly list: number;
    readonly at: readonly [number, number, number];
    readonly left?: number;
    readonly full?: number;
    readonly dead?: boolean;
    /** a snagret that has dug itself in */
    readonly under?: boolean;
    /** not out yet: it has no size */
    readonly hidden?: boolean;
}
/** What every kind has when well, in this made-up game. */
export const fullOf = (kind: number): number => 100 + kind;

export interface FakePikmin {
    creatures?: readonly FakeCreature[];
    /** how many the list says there is room for, when not one more than there are */
    room?: number;
    big?: readonly FakeBig[];
    section?: number;
    screen?: number;
    loading?: boolean;
    /** false: no level is made */
    map?: boolean;
    film?: boolean;
    dayEnd?: boolean;
    challenge?: boolean;
    firstDay?: boolean;
    stage?: number;
    day?: number;
    hour?: number;
    /** the ids of the parts on the ship */
    parts?: readonly string[];
    /** the names the ship's parts go by, from the first, where they aren't ours */
    partNames?: readonly string[];
    /** how many parts the ship is said to have */
    partCount?: number;
    /** bit by bit: blue, red, yellow; above them, which has been opened */
    onions?: number;
    /** colour by colour, its leaves, buds and flowers */
    inside?: readonly (readonly [number, number, number])[];
    /** colour by colour, with him, idle, at work, in the ground */
    outside?: readonly (readonly [number, number, number, number])[];
    works?: readonly FakeWork[];
    /** the parts the radar shows */
    lying?: readonly FakeLying[];
    /** the ids of the parts he has come near */
    seen?: readonly string[];
    /** the pages of his log, by the game's place for each: 1 met today, 2 beaten */
    pages?: Readonly<Record<number, 1 | 2>>;
    /** the card's best games, ranks left out as the game leaves them: parts and days, Pikmin alive at the end, Pikmin lost */
    best?: { readonly games?: readonly (readonly [parts: number, days: number])[]; readonly alive?: readonly number[]; readonly lost?: readonly number[] };
    /** bit by bit, the areas open to him */
    open?: number;
    /** the areas he has left */
    left?: readonly FakeAreaLeft[];
    at?: readonly [number, number, number] | null;
    facing?: number;
    health?: number;
}

const STAGES = 3;

interface Write {
    readonly u32: (at: number, value: number) => void;
    readonly u8: (at: number, value: number) => void;
    readonly f32: (at: number, value: number) => void;
    readonly vec: (at: number, v: readonly [number, number, number]) => void;
}

const KINDS = 35;
const LISTS = 12;

function writeCreatures(f: FakePikmin, { u32, u8, f32, vec }: Write): void {
    const list = PLACE.creatures;
    const [things, states, settings, each] = [list + 0x1000, list + 0x2000, list + 0x3000, list + 0x10000];
    const creatures = f.creatures ?? [];
    u32(S.creatures, list);
    const room = f.room ?? creatures.length + 1;
    u32(list + O.q_most, room);
    u32(list + O.q_things, things);
    u32(list + O.q_states, states);
    for (let kind = 0; kind < KINDS; kind++) {
        const set = settings + kind * 0x200;
        const [numbers, floats, first] = [set + 0x100, set + 0x110, set + 0x120];
        u32(list + O.q_settings + kind * 4, set);
        u32(set + O.q_numbers, numbers);
        u32(numbers + O.q_floats, floats);
        u32(floats, first);
        f32(first, fullOf(kind));
    }
    /* the places after them were never used */
    for (let i = creatures.length; i < room; i++) u32(states + i * 4, 0xffffffff);
    creatures.forEach((c, i) => {
        const at = each + i * THING_BYTES;
        u32(things + i * 4, at);
        u32(states + i * 4, c.gone ? 0xffffffff : 0);
        u32(at + O.e_kind, c.kind);
        u32(at + O.e_marks, c.buried ? O.MARK_ALIVE : O.MARK_ALIVE | O.MARK_SHADOW | (c.noGauge ? 0 : O.MARK_GAUGE));
        f32(at + O.t_health, c.left ?? fullOf(c.kind));
        vec(at + O.t_position, c.at);
    });
    u32(S.bigOnes, PLACE.bigOnes);
    const lists = PLACE.bigOnes + 0x100;
    u32(PLACE.bigOnes + O.q_big, lists);
    const ends = Array.from({ length: LISTS }, (_, no) => lists + no * O.q_bigBytes + O.q_bigFirst);
    (f.big ?? []).forEach((b, i) => {
        const at = PLACE.bigOnes + (i + 1) * THING_BYTES;
        const link = at + 0x800;
        u32(ends[b.list] ?? 0, link);
        ends[b.list] = link + O.o_next;
        u32(link + O.o_thing, at);
        u8(at + O.g_alive, b.dead ? 0 : 1);
        u8(at + O.g_visible, 1);
        /* only a snagret is told by it; the others have what the game starts them with */
        u8(at + O.g_shadow, [1, 9].includes(b.list) && !b.under ? 1 : 0);
        f32(at + O.t_size, b.hidden ? 0 : 1);
        f32(at + O.g_left, b.left ?? 500);
        f32(at + O.g_full, b.full ?? 500);
        vec(at + O.t_position, b.at);
    });
}

export function fakePikminMem1(f: FakePikmin = {}): Uint8Array {
    const mem = new Uint8Array(MEM1_END - MEM1_START);
    const v = new DataView(mem.buffer);
    const u32 = (at: number, value: number) => v.setUint32(at - MEM1_START, value);
    const u8 = (at: number, value: number) => v.setUint8(at - MEM1_START, value);
    const u16 = (at: number, value: number) => v.setUint16(at - MEM1_START, value);
    const f32 = (at: number, value: number) => v.setFloat32(at - MEM1_START, value);

    const flow = S.gameflow;
    u32(flow + O.f_ticks, 777);
    u32(flow + O.f_section, f.section ?? SECTION.story);
    u32(flow + O.f_screen, f.screen ?? SCREEN.area);
    u32(flow + O.f_settings, PLACE.settings);
    f32(PLACE.settings + O.s_startHour, 7);
    f32(PLACE.settings + O.s_endHour, 19);
    u32(flow + O.f_movies, PLACE.movies);
    u8(PLACE.movies + O.m_active, f.film ? 1 : 0);
    u16(flow + O.f_dayEnd, f.dayEnd ? 1 : 0);
    u32(flow + O.f_challenge, f.challenge ? 1 : 0);
    f32(flow + O.f_hour, f.hour ?? 13);
    f32(flow + O.f_hourSeconds, 60);
    u32(flow + O.f_day, f.day ?? 8);
    u32(flow + O.f_open, f.open ?? 0b1111);
    for (let rank = 0; rank < 5; rank++) {
        const [parts, days] = f.best?.games?.[rank] ?? [0, 30];
        u32(flow + O.f_best + rank * 8, parts);
        u32(flow + O.f_best + rank * 8 + 4, days);
        u32(flow + O.f_best + 40 + rank * 4, f.best?.alive?.[rank] ?? 0);
        u32(flow + O.f_best + 60 + rank * 4, f.best?.lost?.[rank] ?? 9999);
    }
    u32(S.system, PLACE.system);
    u32(PLACE.system + O.y_loading, f.loading ? 1 : 0);
    u32(S.flowCont + O.c_area, PLACE.area);
    u16(PLACE.area + O.a_stage, f.stage ?? 1);
    u32(S.map, f.map === false ? 0 : PLACE.map);

    u32(S.player, PLACE.player);
    u32(PLACE.player + O.p_count, f.partCount ?? PARTS.length);
    u32(PLACE.player + O.p_parts, PLACE.parts);
    u8(PLACE.player + O.p_onions, f.onions ?? 0b010);
    u8(PLACE.player + O.p_firstDay, f.firstDay ? 1 : 0);
    /* back to front: a part goes by its id, never by its place in the list */
    PARTS.forEach(({ id }, i) => {
        /* on the choice of areas the game hasn't written their names yet (seen on the gaming PC, 2026-12-31) */
        if (f.screen !== SCREEN.areas) [...(f.partNames?.[i] ?? id)].forEach((c, k) => u8(PLACE.parts + i * PART_BYTES + O.u_id + k, c.charCodeAt(0)));
        u8(PLACE.parts + i * PART_BYTES + O.u_got, f.parts?.includes(id) ? 1 + (i % 2) : 0);
    });
    (f.inside ?? []).forEach((grown, c) => grown.forEach((n, g) => u32(S.onions + (c * 3 + g) * 4, n)));
    (f.outside ?? []).forEach((where, c) => [O.n_formation, O.n_free, O.n_work, O.n_me].forEach((list, i) => u32(S.stats + list + c * 4, where[i] ?? 0)));

    u32(S.items, PLACE.items);
    u32(PLACE.items + O.i_fixed, PLACE.fixed);
    u32(S.works, PLACE.works);
    const ends = { fixed: PLACE.fixed + O.o_first, works: PLACE.works + O.o_first };
    (f.works ?? []).forEach((w, i) => {
        const thing = PLACE.things + i * THING_BYTES;
        const link = thing + THING_BYTES - 0x20;
        const list = w.kind === 'wall' || w.kind === 'onion' || w.kind === 'ship' ? 'fixed' : 'works';
        u32(ends[list], link);
        u32(link + O.o_thing, thing);
        ends[list] = link + O.o_next;
        if (w.kind === 'onion') return u32(thing + O.t_kind, 16);
        f32(thing + O.t_position, w.at[0]);
        f32(thing + O.t_position + 8, w.at[1]);
        if (w.kind === 'ship') {
            u32(thing + O.t_kind, KIND.ship);
        } else if (w.kind === 'wall') {
            u32(thing + O.t_kind, KIND.firstWall + (i % 4));
            u32(thing + O.w_stages, STAGES);
            u32(thing + O.w_stage, w.stage);
        } else if (w.kind === 'box') {
            u32(thing, BOX_FUNCTIONS);
            f32(thing + O.x_to, w.to[0]);
            f32(thing + O.x_to + 8, w.to[1]);
            u8(thing + O.x_state, w.inPlace ? BOX_IN_PLACE : 1);
        } else {
            const [joints, shape, shown] = [thing + 0x500, thing + 0x700, thing + 0x800];
            u32(thing, BRIDGE_FUNCTIONS);
            u32(thing + O.b_count, STAGES);
            u32(thing + O.b_joints, joints);
            u32(thing + O.b_shape, shape);
            u32(shape + O.d_shown, shown);
            for (let j = 0; j < STAGES * 2; j++) {
                const joint = thing + 0x900 + j * 0x40;
                /* the shape numbers its joints the other way round */
                const index = STAGES * 2 - j;
                u32(joints + j * 4, joint);
                u32(joint + O.j_index, index);
                /* a stretch has a joint for its place and one that shows once it is built */
                if (j % 2 === 1 && j < w.built * 2) u8(shown + index, 1);
            }
        }
    });
    const text = (at: number, letters: string) => [...letters].forEach((c, k) => u8(at + k, c.charCodeAt(0)));
    const vec = (at: number, v: readonly [number, number, number]) => v.forEach((n, i) => f32(at + i * 4, n));

    u32(PLACE.player + O.p_told, PLACE.told);
    /* the four bytes of the parts lie behind others, which say nothing of them */
    u32(PLACE.told, 0xffffffff);
    PARTS.forEach(({ id }, i) => f.seen?.includes(id) && u8(PLACE.told + 4 + (i >> 3), (mem[PLACE.told + 4 + (i >> 3) - MEM1_START] ?? 0) | (1 << (i & 7))));

    u32(PLACE.player + O.p_pages, PLACE.pages);
    /* every page but those asked after is one he has read */
    const asked = new Set<number>(Object.values(PAGE));
    for (let page = 0; page < PAGE_BYTES * 4; page++) {
        const [at, shift] = [PLACE.pages + (page >> 2), (page & 3) * 2];
        u8(at, (mem[at - MEM1_START] ?? 0) | ((f.pages?.[page] ?? (asked.has(page) ? 0 : 2)) << shift));
    }

    u32(S.radar, PLACE.radar);
    let shown = PLACE.radar + O.r_first;
    (f.lying ?? []).forEach((part, i) => {
        const thing = PLACE.lying + i * THING_BYTES;
        const [link, who] = [thing + 0x800, thing + 0x900];
        u32(shown, link);
        u32(link + O.r_thing, thing);
        shown = link + O.r_next;
        vec(thing + O.t_position, part.at);
        if (part.in === 'creature') {
            u32(thing + O.t_kind, KIND.creature);
            u32(thing + O.e_who, who);
            text(who + O.e_holds, part.id);
        } else if (part.in === 'big') {
            u32(thing + O.t_kind, KIND.firstBig + 3);
            text(thing + O.g_holds, part.id);
        } else {
            u32(thing + O.t_kind, KIND.thing);
            u32(thing + O.l_what, who);
            text(who + O.l_id, part.id);
            vec(thing + O.l_from, part.from ?? part.at);
        }
    });

    writeCreatures(f, { u32, u8, f32, vec });
    u32(S.kept, PLACE.kept);
    u32(PLACE.kept + O.k_bytes, PLACE.keptBytes);
    let last = PLACE.kept + O.k_first;
    let from = 0;
    (f.left ?? []).forEach((area, i) => {
        const at = PLACE.keptAreas + i * 0x40;
        const { data, sizes } = fakeStore(area);
        u32(last, at);
        last = at + O.k_next;
        u32(at + O.k_stage, area.stage);
        u32(at + O.k_at, from);
        u32(at + O.k_total, data.length);
        sizes.bytes.forEach((n, k) => u32(at + O.k_sizes + k * 4, n));
        [sizes.placers, sizes.things, sizes.parts].forEach((n, k) => u32(at + O.k_counts + k * 4, n));
        mem.set(data, PLACE.keptBytes + from - MEM1_START);
        from += data.length;
    });
    if (f.at === null) return mem;
    u32(S.captains, PLACE.captains);
    u32(PLACE.captains + O.v_list, PLACE.list);
    u32(PLACE.captains + O.v_count, 1);
    u32(PLACE.list, PLACE.captain);
    u32(PLACE.captain + O.t_kind, KIND.captain);
    (f.at ?? [100, 20, -30]).forEach((n, i) => f32(PLACE.captain + O.t_position + i * 4, n));
    f32(PLACE.captain + O.t_facing, f.facing ?? 0);
    f32(PLACE.captain + O.t_health, f.health ?? 100);
    u32(PLACE.captain + O.t_settings, PLACE.props);
    f32(PLACE.props + O.h_full, 100);
    return mem;
}

/** The memory a source reads; `fails` says which addresses can't be read now. */
export function fakePikminMemory(mem: Uint8Array, fails: (address: number) => boolean = () => false): GameMemory {
    const read = (address: bigint, length: number): Bytes | null => {
        const at = Number(address) - MEM1_START;
        return fails(Number(address)) || at < 0 || at + length > mem.length ? null : new Bytes(mem.slice(at, at + length));
    };
    return {
        buildId: PIKMIN_US_BUILD,
        commandLine: [],
        moduleBase: 0n,
        read,
        isValidRange: (address, length) => read(address, length) !== null,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
}
