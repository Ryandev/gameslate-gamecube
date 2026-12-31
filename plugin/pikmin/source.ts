/*! Derived from projectPiki/pikmin (CC0-1.0): what each field means; the places are addresses.ts' */
import type { GameState } from '@mabelguide/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';
import { BOX_FUNCTIONS, BOX_IN_PLACE, BRIDGE_FUNCTIONS, KIND, PART_COUNT, PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S, SCREEN, SECTION } from './addresses.js';
import { DAY_COUNTER, GROWTH, grownCounter, inFieldCounter, inOnionCounter, onionFlag, workFlag } from './flags.js';
import { partFlag } from './parts.js';
import { areaOfStage, COLOURS, PIKMIN_US_BUILD } from './stages.js';

export const PIKMIN_GAME_ID = 'pikmin';
export const PIKMIN_MENUS_ID = 'menus';

const ONLY_ROOM = 0;
const FULL_TURN = 360;
const WORD = 4;
/* more than any area has: a chain that goes on longer is being changed */
const MOST_LINKS = 400;
const PART_BYTES = 0xe0;

export interface PikminRaw {
    readonly section: number;
    readonly screen: number;
    readonly loading: boolean;
    /** a film plays over the area, or the day is ending */
    readonly film: boolean;
    readonly story: {
        /** the first is 1 */
        readonly day: number;
        /** every part by its id, and whether it is on the ship */
        readonly parts: ReadonlyMap<string, boolean>;
        /** bit by bit, the colours whose onion he has */
        readonly onions: number;
    } | null;
    /** what the area holds; null while none is made */
    readonly area: {
        readonly stage: number;
        /** null on the first day, when it stands still */
        readonly secondsLeft: number | null;
        /** outside, colour by colour */
        readonly field: readonly number[];
        /** the spots of the walls, boxes and bridges, and whether each is dealt with */
        readonly works: readonly { readonly spot: readonly [number, number]; readonly done: boolean }[];
        /** null until he is there */
        readonly captain: {
            readonly at: readonly [number, number, number];
            /** radians: 0 looks along +z, and it grows towards +x */
            readonly facing: number;
            readonly health: number;
            readonly full: number;
        } | null;
    } | null;
    /** in the onions, colour by colour, each its leaves, buds and flowers */
    readonly inside: readonly (readonly number[])[];
}

const vec = (r: Mem1Reader, at: number): [number, number, number] => {
    const read = r.bytes(at, 3 * WORD);
    return [read.readFloatBE(0), read.readFloatBE(WORD), read.readFloatBE(2 * WORD)];
};
const f32 = (r: Mem1Reader, at: number): number => r.bytes(at, WORD).readFloatBE(0);

/** Every thing on a chain of links. */
function chained(r: Mem1Reader, list: number): number[] {
    const things: number[] = [];
    for (let link = r.u32(list + O.o_first); link !== 0; link = r.u32(link + O.o_next)) {
        if (things.length === MOST_LINKS) throw new Unread('pikmin: a list without an end');
        things.push(r.u32(link + O.o_thing));
    }
    return things;
}

/** A bridge is built from this side to that, so it is done once its last stretch shows. */
function isBuilt(r: Mem1Reader, bridge: number): boolean {
    const stretches = r.u32(bridge + O.b_count);
    if (stretches === 0) return false;
    const last = r.u32(r.u32(bridge + O.b_joints) + (stretches * 2 - 1) * WORD);
    return r.u8(r.u32(r.u32(bridge + O.b_shape) + O.d_shown) + r.u32(last + O.j_index)) !== 0;
}

type Works = NonNullable<PikminRaw['area']>['works'];

function readWorks(r: Mem1Reader): Works {
    const found: Works[number][] = [];
    const add = (at: number, done: boolean): void => {
        const [x, , z] = vec(r, at);
        found.push({ spot: [x, z], done });
    };
    const items = r.u32(S.items);
    const fixed = items === 0 ? 0 : r.u32(items + O.i_fixed);
    for (const thing of fixed === 0 ? [] : chained(r, fixed)) {
        const kind = r.u32(thing + O.t_kind);
        if (kind < KIND.firstWall || kind > KIND.lastWall) continue;
        add(thing + O.t_position, r.u32(thing + O.w_stage) >= r.u32(thing + O.w_stages));
    }
    const works = r.u32(S.works);
    for (const thing of works === 0 ? [] : chained(r, works)) {
        const is = r.u32(thing);
        if (is === BOX_FUNCTIONS) add(thing + O.x_to, r.u8(thing + O.x_state) === BOX_IN_PLACE);
        if (is === BRIDGE_FUNCTIONS) add(thing + O.t_position, isBuilt(r, thing));
    }
    return found;
}

function readCaptain(r: Mem1Reader): NonNullable<PikminRaw['area']>['captain'] {
    const list = r.u32(S.captains);
    if (list === 0 || r.u32(list + O.v_count) === 0) return null;
    const captain = r.u32(r.u32(list + O.v_list));
    if (captain === 0 || r.u32(captain + O.t_kind) !== KIND.captain) return null;
    return {
        at: vec(r, captain + O.t_position),
        facing: f32(r, captain + O.t_facing),
        health: f32(r, captain + O.t_health),
        full: f32(r, r.u32(captain + O.t_settings) + O.h_full),
    };
}

function readField(r: Mem1Reader): number[] {
    return COLOURS.map((_, colour) => [O.n_formation, O.n_free, O.n_work, O.n_me].reduce((sum, list) => sum + r.bytes(S.stats + list + colour * WORD, WORD).readInt32BE(0), 0));
}

function readArea(r: Mem1Reader): PikminRaw['area'] {
    const area = r.u32(S.flowCont + O.c_area);
    if (area === 0 || r.u32(S.map) === 0) return null;
    const stage = r.u16(area + O.a_stage);
    const player = r.u32(S.player);
    const still = player !== 0 && stage === 0 && r.u32(S.gameflow + O.f_challenge) === 0 && r.u8(player + O.p_firstDay) !== 0;
    const ends = f32(r, r.u32(S.gameflow + O.f_settings) + O.s_endHour);
    const left = (ends - f32(r, S.gameflow + O.f_hour)) * f32(r, S.gameflow + O.f_hourSeconds);
    return { stage, secondsLeft: still ? null : Math.max(0, left), field: readField(r), works: readWorks(r), captain: readCaptain(r) };
}

function readStory(r: Mem1Reader): PikminRaw['story'] {
    const player = r.u32(S.player);
    if (player === 0 || r.u32(S.gameflow + O.f_challenge) !== 0) return null;
    const parts = r.u32(player + O.p_parts);
    const count = r.u32(player + O.p_count);
    if (count !== PART_COUNT) throw new Unread(`pikmin: the ship has ${PART_COUNT} parts, not ${count}`);
    const list = r.bytes(parts, count * PART_BYTES);
    return {
        day: r.u32(S.gameflow + O.f_day),
        parts: new Map(Array.from({ length: count }, (_, i) => i * PART_BYTES).map(at => [list.toString('latin1', at + O.u_id, at + O.u_id + WORD), list.readUInt8(at + O.u_got) !== 0])),
        onions: r.u8(player + O.p_onions),
    };
}

/** One consistent read of everything the pack decodes; null while memory can't be read. */
export function readPikminRaw(memory: GameMemory): PikminRaw | null {
    const r = new Mem1Reader(memory, PIKMIN_GAME_ID);
    try {
        const sampled = seqlockSample<PikminRaw>(
            () => r.u32(S.gameflow + O.f_ticks),
            () => {
                const section = r.u32(S.gameflow + O.f_section);
                const screen = r.u32(S.gameflow + O.f_screen);
                const loading = r.u32(r.u32(S.system) + O.y_loading) !== 0;
                const told = section === SECTION.story && screen > SCREEN.files;
                /* while the next one loads, what the last screen left behind points at freed memory */
                const area = told && screen === SCREEN.area && !loading ? readArea(r) : null;
                const film = area !== null && (r.u16(S.gameflow + O.f_dayEnd) !== 0 || r.u8(r.u32(S.gameflow + O.f_movies) + O.m_active) !== 0);
                return {
                    section,
                    screen,
                    loading,
                    film,
                    story: told && !loading ? readStory(r) : null,
                    area,
                    inside: COLOURS.map((_, c) => GROWTH.map((__, g) => r.u32(S.onions + (c * GROWTH.length + g) * WORD))),
                };
            },
        );
        return sampled?.value ?? null;
    } catch (e) {
        /* a pointer that led nowhere: the game was between two states, so this poll has no sample */
        if (e instanceof Unread) return null;
        throw e;
    }
}

const SECOND_MS = 1000;

/** What the story has so far; empty in the challenge, which has no days, parts or onions to find. */
function storyState({ story, inside }: PikminRaw): { counters: Record<string, number>; flags: Record<string, boolean> } {
    const counters: Record<string, number> = {};
    const flags: Record<string, boolean> = {};
    if (!story) return { counters, flags };
    counters[DAY_COUNTER] = story.day;
    counters['parts'] = [...story.parts.values()].filter(got => got).length;
    for (const [id, got] of story.parts) flags[partFlag(id)] = got;
    COLOURS.forEach((colour, c) => {
        const his = (story.onions & (1 << c)) !== 0;
        flags[onionFlag(colour)] = his;
        if (!his) return;
        const grown = inside[c] ?? [];
        counters[inOnionCounter(colour)] = grown.reduce((sum, n) => sum + n, 0);
        GROWTH.forEach((growth, g) => (counters[grownCounter(colour, growth)] = grown[g] ?? 0));
    });
    return { counters, flags };
}

export function pikminState(raw: PikminRaw, asOf: number): GameState {
    const { counters, flags } = storyState(raw);
    const nowhere = { provenance: { source: 'ram' as const, asOf }, locationId: PIKMIN_MENUS_ID, position: null, objectives: {}, flags };
    if (raw.section !== SECTION.story || raw.screen <= SCREEN.files) return { phase: 'title', ...nowhere };
    if (raw.loading) return { phase: 'loading', ...nowhere };
    if (raw.screen === SCREEN.opening) return { phase: 'cutscene', ...nowhere };
    if (raw.screen !== SCREEN.area) return { phase: 'menu', ...nowhere, counters };
    const { area } = raw;
    const place = area && areaOfStage(area.stage);
    if (!area || !place) return { phase: 'loading', ...nowhere };
    const here = { ...nowhere, locationId: place.id };
    const { captain } = area;
    if (!captain) return { phase: 'loading', ...here };
    for (const { spot, done } of area.works) flags[workFlag(area.stage, spot[0], spot[1])] = done;
    COLOURS.forEach((colour, c) => {
        const out = area.field[c] ?? 0;
        /* a colour he has never met isn't named */
        if (out > 0 || !raw.story || flags[onionFlag(colour)]) counters[inFieldCounter(colour)] = out;
    });
    if (area.secondsLeft !== null) counters['dayLeft'] = Math.round(area.secondsLeft) * SECOND_MS;
    const [x, y, z] = captain.at;
    const turned = ((captain.facing / (2 * Math.PI)) * FULL_TURN) % FULL_TURN;
    return {
        phase: raw.film ? 'cutscene' : 'in_stage',
        ...here,
        position: { x, y, z, headingDeg: turned < 0 ? turned + FULL_TURN : turned, roomId: ONLY_ROOM },
        counters: { ...counters, health: Math.max(0, captain.health), healthMax: captain.full },
        flags,
    };
}

export const pikminSource: GamePlugin = {
    gameId: PIKMIN_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'map_2d'],
    supportedBuildIds: new Map([[PIKMIN_US_BUILD, { region: 'Pikmin (US, GPIE01, revision 1)' }]]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readPikminRaw(memory);
            return raw ? pikminState(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};
