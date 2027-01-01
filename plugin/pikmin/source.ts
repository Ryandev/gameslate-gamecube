/*! Derived from projectPiki/pikmin (CC0-1.0): what each field means; the places are addresses.ts' */
import type { GameState, NpcActor } from '@mabelguide/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';
import { BEST_SET, readBest } from './best.js';
import { enemiesOf, readCreatures, type Creature } from './creatures.js';
import { readAreasLeft, type AreaLeft } from './areas-left.js';
import { BOX_FUNCTIONS, BOX_IN_PLACE, BRIDGE_FUNCTIONS, KIND, PART_COUNT, PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S, SCREEN, SECTION } from './addresses.js';
import { beenFlag, DAY_COUNTER, GROWTH, grownCounter, inFieldCounter, inOnionCounter, metFlag, NEEDED_COUNTER, onionFlag, openFlag, PARTS_COUNTER, workFlag } from './flags.js';
import { keeper, type Keeper } from './keeper.js';
import { readLyingParts, type LyingPart } from './lying-parts.js';
import { readMet, SURPRISES } from './met.js';
import { NEXT_FLAGS, pickNext } from './next.js';
import { movedFlag, partFlag, PARTS, seenFlag, UNSEEN_PART } from './parts.js';
import { linked, readFloat, readVec, type Vec } from './reads.js';
import { areaOfStage, AREAS, COLOURS, PIKMIN_US_BUILD } from './stages.js';

export const PIKMIN_GAME_ID = 'pikmin';
export const PIKMIN_MENUS_ID = 'menus';

const ONLY_ROOM = 0;
const FULL_TURN = 360;
const WORD = 4;
const PART_BYTES = 0xe0;
/* what he has been told of the parts begins here, in the game's own order of them, which is ours */
const FIRST_TOLD_PART = 32;

export interface PikminRaw {
    readonly section: number;
    readonly screen: number;
    readonly loading: boolean;
    /** a game is under way: not the titles, nor the choice of files */
    readonly playing: boolean;
    /** a film plays over the area, or the day is ending */
    readonly film: boolean;
    readonly story: {
        /** the first is 1 */
        readonly day: number;
        /** every part by its id, and whether it is on the ship */
        readonly parts: ReadonlyMap<string, boolean>;
        /** the parts he has come near, or been told of */
        readonly seen: ReadonlySet<string>;
        /** the areas he has left, each as it was */
        readonly left: readonly AreaLeft[];
        /** the creatures his log tells of (met.ts) */
        readonly met: ReadonlySet<string>;
        /** bit by bit, the areas open to him, by the game's own number */
        readonly open: number;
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
        /** the ship's parts still lying in it, or held there */
        readonly parts: readonly LyingPart[];
        readonly creatures: readonly Creature[];
        readonly ship: Vec | null;
        /** null until he is there */
        readonly captain: {
            readonly at: Vec;
            /** radians: 0 looks along +z, and it grows towards +x */
            readonly facing: number;
            readonly health: number;
            readonly full: number;
        } | null;
    } | null;
    /** the card's best results as the game keeps them (best.ts); null while no story is under way */
    readonly best: readonly number[] | null;
    /** in the onions, colour by colour, each its leaves, buds and flowers */
    readonly inside: readonly (readonly number[])[];
}

/** Every thing on one of the game's own lists. */
const listed = (r: Mem1Reader, list: number): number[] => linked(r, r.u32(list + O.o_first), O.o_next).map(link => r.u32(link + O.o_thing));

/** A bridge is built from this side to that, so it is done once its last stretch shows. */
function isBuilt(r: Mem1Reader, bridge: number): boolean {
    const stretches = r.u32(bridge + O.b_count);
    if (stretches === 0) return false;
    const last = r.u32(r.u32(bridge + O.b_joints) + (stretches * 2 - 1) * WORD);
    return r.u8(r.u32(r.u32(bridge + O.b_shape) + O.d_shown) + r.u32(last + O.j_index)) !== 0;
}

type Area = NonNullable<PikminRaw['area']>;

function readWorks(r: Mem1Reader, fixed: readonly number[]): Area['works'] {
    const found: Area['works'][number][] = [];
    const add = (at: number, done: boolean): void => {
        const [x, , z] = readVec(r, at);
        found.push({ spot: [x, z], done });
    };
    for (const thing of fixed) {
        const kind = r.u32(thing + O.t_kind);
        if (kind >= KIND.firstWall && kind <= KIND.lastWall) add(thing + O.t_position, r.u32(thing + O.w_stage) >= r.u32(thing + O.w_stages));
    }
    const works = r.u32(S.works);
    for (const thing of works === 0 ? [] : listed(r, works)) {
        const is = r.u32(thing);
        if (is === BOX_FUNCTIONS) add(thing + O.x_to, r.u8(thing + O.x_state) === BOX_IN_PLACE);
        if (is === BRIDGE_FUNCTIONS) add(thing + O.t_position, isBuilt(r, thing));
    }
    return found;
}

/** The walls, the Onions and the ship. */
function readFixed(r: Mem1Reader): number[] {
    const items = r.u32(S.items);
    const fixed = items === 0 ? 0 : r.u32(items + O.i_fixed);
    return fixed === 0 ? [] : listed(r, fixed);
}

function readCaptain(r: Mem1Reader): Area['captain'] {
    const list = r.u32(S.captains);
    if (list === 0 || r.u32(list + O.v_count) === 0) return null;
    const captain = r.u32(r.u32(list + O.v_list));
    if (captain === 0 || r.u32(captain + O.t_kind) !== KIND.captain) return null;
    return {
        at: readVec(r, captain + O.t_position),
        facing: readFloat(r, captain + O.t_facing),
        health: readFloat(r, captain + O.t_health),
        full: readFloat(r, r.u32(captain + O.t_settings) + O.h_full),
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
    const ends = readFloat(r, r.u32(S.gameflow + O.f_settings) + O.s_endHour);
    const left = (ends - readFloat(r, S.gameflow + O.f_hour)) * readFloat(r, S.gameflow + O.f_hourSeconds);
    const fixed = readFixed(r);
    const ship = fixed.find(thing => r.u32(thing + O.t_kind) === KIND.ship);
    return {
        stage,
        secondsLeft: still ? null : Math.max(0, left),
        field: readField(r),
        works: readWorks(r, fixed),
        parts: readLyingParts(r),
        creatures: readCreatures(r),
        ship: ship === undefined ? null : readVec(r, ship + O.t_position),
        captain: readCaptain(r),
    };
}

function readSeen(r: Mem1Reader, player: number): Set<string> {
    const told = r.bytes(r.u32(player + O.p_told) + FIRST_TOLD_PART / 8, Math.ceil(PART_COUNT / 8));
    return new Set(PARTS.filter((_, i) => (told.readUInt8(i >> 3) & (1 << (i & 7))) !== 0).map(p => p.id));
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
        parts: new Map(PARTS.map(({ id }, i) => {
            const at = i * PART_BYTES;
            /* the game writes the names in once an area is loaded: on the choice of areas they are still empty */
            if (list.readUInt32BE(at + O.u_id) !== 0 && list.toString('latin1', at + O.u_id, at + O.u_id + WORD) !== id) throw new Unread(`pikmin: part ${i} isn't ${id}`);
            return [id, list.readUInt8(at + O.u_got) !== 0];
        })),
        seen: readSeen(r, player),
        left: readAreasLeft(r),
        met: readMet(r, player),
        open: r.u32(S.gameflow + O.f_open),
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
                const story = told && !loading ? readStory(r) : null;
                return {
                    section,
                    screen,
                    loading,
                    playing: told,
                    film,
                    story,
                    best: story ? readBest(r) : null,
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

type Flags = Record<string, boolean>;
type Story = NonNullable<PikminRaw['story']>;

const isOpenStage = (story: Story, stage: number): boolean => (story.open & (1 << stage)) !== 0;

/** What the areas he has left hold, and which he has been to: said of every one, for a flag left out is one nobody knows. */
function areaFlags(raw: PikminRaw, story: Story, keep: Keeper): Flags {
    const flags: Flags = {};
    const moved = new Set((raw.area?.parts ?? []).filter(keep.isMoved).map(p => p.id));
    const been = new Set(raw.area ? [raw.area.stage] : []);
    for (const left of story.left) {
        const { works, parts } = keep.areaLeft(left);
        been.add(left.stage);
        for (const { spot, done } of works) flags[workFlag(left.stage, spot[0], spot[1])] = done;
        for (const part of parts.filter(keep.isMoved)) moved.add(part.id);
    }
    for (const { id, stage } of AREAS) {
        flags[beenFlag(id)] = been.has(stage);
        flags[openFlag(id)] = been.has(stage) || isOpenStage(story, stage);
    }
    for (const { id } of PARTS) flags[movedFlag(id)] = moved.has(id) && story.parts.get(id) !== true;
    return flags;
}

/** What to do next, as one flag of many. */
function nextFlags({ area, inside }: PikminRaw, story: Story): Flags {
    const total = (colour: number): number => (area?.field[colour] ?? 0) + (inside[colour] ?? []).reduce((sum, n) => sum + n, 0);
    const fromShip = (id: string): number => {
        const at = area?.parts.find(p => p.id === id)?.at;
        return at && area.ship ? Math.hypot(at[0] - area.ship[0], at[2] - area.ship[2]) : Infinity;
    };
    const next = pickNext({
        area: area ? areaOfStage(area.stage)?.id : undefined,
        open: new Set(AREAS.filter(a => isOpenStage(story, a.stage)).map(a => a.id)),
        onions: new Set(COLOURS.filter((_, c) => (story.onions & (1 << c)) !== 0)),
        has: { blue: total(0), red: total(1), yellow: total(2) },
        onShip: id => story.parts.get(id) === true,
        fromShip,
    });
    return Object.fromEntries(NEXT_FLAGS.map(flag => [flag, flag === next]));
}

/** What the story has so far; empty in the challenge, which has no days, parts or onions to find. */
function storyState(raw: PikminRaw, keep: Keeper): { counters: Record<string, number>; flags: Flags; met: ReadonlySet<string> } {
    const counters: Record<string, number> = {};
    const { story, inside } = raw;
    if (!raw.playing) keep.forget();
    const met = keep.met(raw);
    if (!story) return { counters, flags: {}, met };
    const flags = areaFlags(raw, story, keep);
    Object.assign(flags, nextFlags(raw, story));
    for (const { id } of SURPRISES) flags[metFlag(id)] = met.has(id);
    counters[DAY_COUNTER] = story.day;
    const has = PARTS.filter(p => story.parts.get(p.id) === true);
    counters[PARTS_COUNTER] = has.length;
    counters[NEEDED_COUNTER] = has.filter(p => !p.optional).length;
    for (const [id, got] of story.parts) {
        flags[partFlag(id)] = got;
        flags[seenFlag(id)] = got || story.seen.has(id);
    }
    COLOURS.forEach((colour, c) => {
        const his = (story.onions & (1 << c)) !== 0;
        flags[onionFlag(colour)] = his;
        if (!his) return;
        const grown = inside[c] ?? [];
        counters[inOnionCounter(colour)] = grown.reduce((sum, n) => sum + n, 0);
        GROWTH.forEach((growth, g) => (counters[grownCounter(colour, growth)] = grown[g] ?? 0));
    });
    return { counters, flags, met };
}

/** A part that isn't where it first lay, as someone to follow: a pin stands still. By its name once he knows it. */
function movedParts(area: Area, flags: Flags, keep: Keeper): NpcActor[] {
    return area.parts.filter(keep.isMoved).map(({ id, at: [x, y, z] }) => ({ id, label: (flags[seenFlag(id)] ? PARTS.find(p => p.id === id)?.name : undefined) ?? UNSEEN_PART, x, y, z, roomId: ONLY_ROOM }));
}

export function pikminState(raw: PikminRaw, asOf: number, keep = keeper()): GameState {
    const { counters, flags, met } = storyState(raw, keep);
    const nowhere = { provenance: { source: 'ram' as const, asOf }, locationId: PIKMIN_MENUS_ID, position: null, objectives: {}, flags, ...(raw.best ? { flagSets: { [BEST_SET]: [...raw.best] } } : {}) };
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
        npcs: movedParts(area, flags, keep),
        enemies: enemiesOf(area.creatures, met),
    };
}

export const pikminSource: GamePlugin = {
    gameId: PIKMIN_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'map_2d'],
    supportedBuildIds: new Map([[PIKMIN_US_BUILD, { region: 'Pikmin (US, GPIE01, revision 1)' }]]),
    executableHints: [],
    createSession: memory => {
        const keep = keeper();
        return {
            poll: () => {
                const raw = readPikminRaw(memory);
                return raw ? pikminState(raw, Date.now(), keep) : null;
            },
            close: () => undefined,
        };
    },
};
