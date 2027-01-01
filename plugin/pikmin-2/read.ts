/*! Derived from projectPiki/pikmin2 (CC0-1.0): what each field means; the places are addresses.ts' */
import { seqlockSample, type GameMemory } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';
import { readFloat, readVec, type Vec } from '../pikmin/reads.js';
import { COURSE, DEBT_PAID, EARNED, FIRST_SPRAY_TOLD, FOE_KINDS, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S, STATE, STORY_FUNCTIONS, STORY_MODE } from './addresses.js';
import { readBest } from './best.js';
import { readLevels } from './challenge.js';
import { readFoes, type LiveFoe } from './foes.js';
import { GROWTH, SPRAYS } from './flags.js';
import type { KeptWork } from './kept.js';
import { areaOfCourse, AREAS, BULBMIN, COLOURS, type Area, type Cave } from './stages.js';
import { readAreasLeft, readWorks, type AreaLeft } from './works.js';
import { TREASURE_LISTS, treasureId, type TreasureList } from './treasures.js';

export const PIKMIN2_GAME_ID = 'pikmin-2';
const WORD = 4;
const CAVE_CODE_LETTERS = 4;

export interface Captain {
    readonly at: Vec;
    /** radians: 0 looks along +z, and it grows towards +x */
    readonly facing: number;
    readonly health: number;
    /** the player has the pad on this one */
    readonly played: boolean;
}

/** What the game's own log has of a kind of creature: whether he has beaten one, and whether one has cost him Pikmin. */
export interface Logged {
    readonly beaten: boolean;
    readonly cost: boolean;
}

/** What the story has so far: what a save would hold. */
export interface Story {
    readonly pokos: number;
    readonly debtPaid: boolean;
    /** the ids of the treasures the ship has, of all of them */
    readonly treasures: ReadonlySet<string>;
    /** area by area, in the game's order */
    readonly areas: readonly {
        readonly open: boolean;
        readonly visited: boolean;
        readonly ground: number;
        readonly caves: readonly { readonly visited: boolean; readonly found: number }[];
    }[];
    /** bit by bit, the colours whose Onion he has, and those he has met */
    readonly onions: number;
    readonly met: number;
    /** in the Onions and the ship: colour by colour, each its leaves, buds and flowers */
    readonly inside: readonly (readonly number[])[];
    /** by the game's number of its kind: whether he has beaten one, or lost Pikmin to one */
    readonly foes: readonly Logged[];
    /** what the game keeps of the areas he has left */
    readonly left: readonly AreaLeft[];
    /** spicy, then bitter */
    readonly sprays: readonly { readonly made: boolean; readonly count: number; readonly berries: number }[];
}

/** The area or the cave he is in. */
export interface Place {
    readonly area: Area;
    readonly cave: { readonly cave: Cave; readonly level: number; readonly pod: number } | null;
    /** the day's clock, which stands still down a cave and on the first day's */
    readonly secondsLeft: number;
    /** out with him, colour by colour, bulbmin the last */
    readonly field: readonly number[];
    readonly captains: readonly Captain[];
    readonly full: number;
    /** the area's gates, bridges, paper bags and clogs; none down a cave, where the area is kept with the others */
    readonly works: readonly KeptWork[];
    /** the creatures about him; none down a cave, which has no map to put them on */
    /** above ground, once the game has made them */
    readonly foes: readonly LiveFoe[] | undefined;
}

export interface Pikmin2Raw {
    /** one of STATE; null at the titles, in a battle or in the challenge */
    readonly state: number | null;
    readonly film: boolean;
    readonly day: number;
    readonly story: Story | null;
    readonly place: Place | null;
    /** the memory card's best results, as best.ts has them; not there when they weren't read this time */
    readonly best?: readonly number[];
    /** what the card says of each level of Challenge Mode, read when the best results are */
    readonly levels?: readonly number[];
}

const NOWHERE: Pikmin2Raw = { state: null, film: false, day: 0, story: null, place: null };

/** One of the ship's two lists, a byte a thing. */
function kinds(r: Mem1Reader, memory: number, list: TreasureList): number[] {
    const at = memory + (list === 'kit' ? O.k_kit : O.k_treasure);
    const count = r.u16(at);
    if (count !== TREASURE_LISTS[list]) throw new Unread(`pikmin-2: ${count} of the ${list} list, not ${TREASURE_LISTS[list]}`);
    const marks = r.bytes(r.u32(at + O.k_bytes), count);
    return Array.from({ length: count }, (_, i) => marks.readUInt8(i));
}

const LISTS: readonly TreasureList[] = ['treasure', 'kit'];

function readTreasures(r: Mem1Reader, play: number): Set<string> {
    const found = r.u32(play + O.p_found);
    return new Set(LISTS.flatMap(list => kinds(r, found, list).flatMap((mark, i) => ((mark & EARNED) === 0 ? [] : [treasureId(list, i)]))));
}

/** What the cave's pod holds: marked as found when the pod takes it, unmarked again if he gives up, counted for the cave once he is out. */
function readPod(r: Mem1Reader, play: number): number {
    const pod = r.u32(play + O.p_pod);
    return LISTS.flatMap(list => kinds(r, pod, list)).reduce((sum, n) => sum + n, 0);
}

function readAreas(r: Mem1Reader, play: number): Story['areas'] {
    const [courses, ground, caves] = [r.u32(play + O.p_courses), r.u32(play + O.p_ground), r.u32(play + O.p_caves)];
    return AREAS.map(area => {
        const marks = r.u8(courses + area.course);
        const own = caves + area.course * O.o_bytes;
        const count = r.u8(own + O.o_count);
        /* a course may list one more: a test cave the game kept, always the last */
        if (count < area.caves.length) throw new Unread(`pikmin-2: ${area.id} has ${count} caves, not ${area.caves.length}`);
        return {
            open: (marks & COURSE.open) !== 0,
            visited: (marks & COURSE.visited) !== 0,
            ground: r.u8(ground + area.course),
            caves: area.caves.map((_, i) => ({ found: r.u8(r.u32(own + O.o_found) + i), visited: r.u32(r.u32(own + O.o_visits) + i * WORD) !== 0 })),
        };
    });
}

function readLog(r: Mem1Reader, play: number): Logged[] {
    const kinds = r.u32(play + O.p_foeCount);
    if (kinds !== FOE_KINDS) throw new Unread(`pikmin-2: a log of ${kinds} kinds of creature`);
    const log = r.bytes(r.u32(play + O.p_foes), kinds * O.y_bytes);
    return Array.from({ length: kinds }, (_, i) => ({ beaten: log.readUInt32BE(i * O.y_bytes + O.y_beaten) > 0, cost: log.readUInt32BE(i * O.y_bytes + O.y_cost) > 0 }));
}

function readStory(r: Mem1Reader): Story {
    const play = r.u32(S.play);
    const inside = r.u32(play + O.p_inside);
    const told = r.u32(play + O.p_told);
    return {
        pokos: r.u32(play + O.p_pokos),
        debtPaid: (r.u8(play + O.p_story) & DEBT_PAID) !== 0,
        treasures: readTreasures(r, play),
        areas: readAreas(r, play),
        onions: r.u8(play + O.p_onions),
        met: r.u8(play + O.p_met),
        foes: readLog(r, play),
        left: readAreasLeft(r),
        inside: COLOURS.map((_, c) => GROWTH.map((__, g) => r.u32(inside + (c * GROWTH.length + g) * WORD))),
        sprays: SPRAYS.map((_, i) => {
            const bit = FIRST_SPRAY_TOLD + i;
            return { made: (r.u8(told + (bit >> 3)) & (1 << (bit & 7))) !== 0, count: r.u32(play + O.p_sprays + i * WORD), berries: r.u32(play + O.p_berries + i * WORD) };
        }),
    };
}

function readCaptains(r: Mem1Reader, captains: number): Captain[] {
    const [list, free] = [r.u32(captains + O.n_list), r.u32(captains + O.n_free)];
    return Array.from({ length: r.u32(captains + O.n_most) }, (_, i) => i)
        .filter(i => r.u8(free + i) === 0)
        .map(i => {
            const captain = list + i * O.a_bytes;
            return { at: readVec(r, captain + O.a_position), facing: readFloat(r, captain + O.a_facing), health: readFloat(r, captain + O.a_health), played: r.u32(captain + O.a_pad) !== 0 };
        });
}

function readField(r: Mem1Reader): number[] {
    /* those in the ground count as his, as on the game's own screen */
    return Array.from({ length: BULBMIN + 1 }, (_, colour) => r.u32(S.alive + WORD + colour * WORD) + r.u32(S.seeds + WORD + colour * WORD));
}

/** Null while the area or the cave is still being made. */
function readPlace(r: Mem1Reader, system: number, section: number): Place | null {
    const [course, captains] = [r.u32(section + O.g_course), r.u32(S.captains)];
    if (course === 0 || captains === 0 || r.u32(S.map) === 0) return null;
    const area = areaOfCourse(r.u32(course + O.c_index));
    if (!area) return null;
    const time = r.u32(system + O.s_time);
    const left = ((readFloat(r, time + O.t_endHour) - readFloat(r, time + O.t_hour)) / 24) * readFloat(r, time + O.t_daySeconds);
    const code = r.u8(system + O.s_cave) === 0 ? undefined : r.bytes(section + O.g_caveId, CAVE_CODE_LETTERS).toString('latin1');
    const cave = area.caves.find(c => c.code === code);
    if (code !== undefined && !cave) return null;
    return {
        area,
        cave: cave ? { cave, level: r.u32(section + O.g_level) + 1, pod: readPod(r, r.u32(S.play)) } : null,
        secondsLeft: Math.max(0, left),
        field: readField(r),
        captains: readCaptains(r, captains),
        full: readFloat(r, r.u32(captains + O.n_settings) + O.n_full),
        works: cave ? [] : readWorks(r),
        foes: cave ? undefined : readFoes(r),
    };
}

/** What only the story has: a battle, the challenge and the titles read as nothing at all. */
function readSample(r: Mem1Reader, system: number, withBest: boolean): Pikmin2Raw {
    const section = system === 0 || r.u32(S.treasures) === 0 ? 0 : r.u32(system + O.s_section);
    if (section === 0 || r.u32(section) !== STORY_FUNCTIONS) return NOWHERE;
    const now = r.u32(section + O.g_state);
    if (now === 0) return NOWHERE;
    const state = r.u32(now + O.m_state);
    /* the log and its like borrow the story's screens for a while */
    const told = state !== STATE.file && r.u32(system + O.s_mode) === STORY_MODE;
    const playing = told && (state === STATE.area || state === STATE.cave);
    const movies = r.u32(S.movies);
    return {
        state,
        film: movies !== 0 && r.u32(movies + O.v_state) !== 0,
        day: told ? r.u32(r.u32(system + O.s_time) + O.t_day) + 1 : 0,
        story: told && state !== STATE.load ? readStory(r) : null,
        place: playing ? readPlace(r, system, section) : null,
        /* in the story they change at its ends only, and an area is chosen after each */
        ...(told && state !== STATE.load && (withBest || state === STATE.select) ? { best: readBest(r), levels: readLevels(r) } : {}),
    };
}

/** One consistent read of everything the pack decodes; null while memory can't be read. Without `withBest` the best results are read only while an area is chosen. */
export function readPikmin2Raw(memory: GameMemory, withBest = true): Pikmin2Raw | null {
    const r = new Mem1Reader(memory, PIKMIN2_GAME_ID);
    try {
        const sampled = seqlockSample<Pikmin2Raw>(
            () => {
                const system = r.u32(S.system);
                /* before the first section is made there is nothing to count by */
                return system === 0 ? 0 : r.u32(system + O.s_ticks);
            },
            () => readSample(r, r.u32(S.system), withBest),
        );
        return sampled?.value ?? null;
    } catch (e) {
        /* a pointer that led nowhere: the game was between two states, so this poll has no sample */
        if (e instanceof Unread) return null;
        throw e;
    }
}
