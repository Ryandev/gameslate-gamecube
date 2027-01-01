/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): what each field means; the places are addresses.ts' */
import type { Bytes, GameState } from '@mabelguide/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';
import { TTYD_FIGHTERS, TTYD_OFFSETS as O, TTYD_PLANE, TTYD_SEQUENCE, TTYD_SIZES, TTYD_SYMBOLS } from './addresses.js';
import { COOKED, countSet, FLAG_BYTES, FLAG_SET, JOB_WORK, SHINE_SPRITE_FLAGS, STAR_PIECE_FLAGS } from './flags.js';
import { STORY } from './guide/story.js';
import { COUNTED_JOBS, JOB, jobCountId, SOLVED } from './guide/troubles.js';
import { BADGES, BOOTS, countId, CRYSTAL_STARS, HAMMERS, ITEMS, KEY_ITEMS, PARTNERS, rankId, TRICKS, wornId, type Named } from './items.js';
import { foesIn, peopleIn, readBattle, readCharacters, type Battle, type Character } from './live.js';
import { findRoom, TTYD_US_BUILD } from './rooms.js';
import { facingOnMap, ONLY_ROOM, toMap, type Point3 } from './units.js';

export const TTYD_GAME_ID = 'paper-mario-ttyd';
export const TTYD_MENUS_ID = 'menus';

const JOINED = 1;
const PLAYED: ReadonlySet<number> = new Set([TTYD_SEQUENCE.play, TTYD_SEQUENCE.battle]);
const VEC_BYTES = 12;
const WORD_BYTES = 4;

export interface TtydRaw {
    readonly sequence: number;
    /** the game's own name for the room */
    readonly map: string;
    /** how far the story is, in the game's own steps */
    readonly story: number;
    /** the saved flags, eight to a byte, the first in the lowest bit */
    readonly flags: readonly number[];
    /** the job of the Trouble Center he has taken, 0 for none, and how far its count is */
    readonly job: { readonly no: number; readonly count: number };
    readonly player: { readonly at: Point3; readonly direction: number } | null;
    /** whoever is set up in the room, and while he fights, the fight */
    readonly characters: readonly Character[];
    readonly battle: Battle | null;
    readonly carried: {
        readonly hp: readonly [number, number];
        readonly fp: readonly [number, number];
        readonly coins: number;
        readonly level: number;
        readonly starPoints: number;
        readonly starPieces: number;
        readonly shineSprites: number;
        /** what is left of his Badge Points, and all of them */
        readonly bp: readonly [number, number];
        /** who has joined, by their own numbers, and at which rank */
        readonly partners: readonly { readonly no: number; readonly rank: number }[];
        /** the game's own numbers, one for each thing */
        readonly keyItems: readonly number[];
        readonly items: readonly number[];
        readonly badges: readonly number[];
        readonly worn: readonly number[];
    } | null;
}

function mapNameIn(save: Bytes): string {
    let name = '';
    for (let i = 0; i < TTYD_SIZES.mapName; i++) {
        const code = save.readUInt8(O.s_map + i);
        if (code === 0) break;
        name += String.fromCharCode(code);
    }
    return name;
}

/** The flags are kept in words, the first in the lowest bit: in memory each word's bytes run the other way. */
const flagBytesIn = (save: Bytes): number[] => Array.from({ length: FLAG_BYTES }, (_, i) => save.readUInt8(O.s_flags + (i ^ (WORD_BYTES - 1))));

const [RIGHT, LEFT] = [90, 270];

/** A plane flies only to the right or the left, and says which itself. */
function directionOf(r: Mem1Reader, player: number): number {
    if (r.u16(player + O.p_motion) === TTYD_PLANE.motion) {
        const plane = r.u32(player + O.p_motionWork);
        if (plane !== 0) return (r.u32(plane) & TTYD_PLANE.flagRight) !== 0 ? RIGHT : LEFT;
    }
    return r.bytes(player + O.p_direction, 4).readFloatBE(0);
}

function readPlayer(r: Mem1Reader): TtydRaw['player'] {
    const at = r.u32(TTYD_SYMBOLS.player);
    if (at === 0) return null;
    const place = r.bytes(at + O.p_position, VEC_BYTES);
    return { at: [place.readFloatBE(0), place.readFloatBE(4), place.readFloatBE(8)], direction: directionOf(r, at) };
}

/** In a battle Mario's points are the battle's own; what he carries gets them back only when it ends. */
function readBattlePoints(r: Mem1Reader): { hp: number; fp: number } | null {
    const battle = r.u32(TTYD_SYMBOLS.battle);
    if (battle === 0) return null;
    const units = r.bytes(battle + O.b_units, TTYD_FIGHTERS.places * WORD_BYTES);
    for (let i = 0; i < TTYD_FIGHTERS.places; i++) {
        const unit = units.readUInt32BE(i * WORD_BYTES);
        if (unit === 0 || r.u32(unit + O.u_kind) !== TTYD_FIGHTERS.mario) continue;
        return { hp: r.bytes(unit + O.u_hp, 2).readInt16BE(0), fp: r.bytes(unit + O.u_fp, 2).readInt16BE(0) };
    }
    /* a battle being set up has nobody in it yet: what he carries is still right */
    return null;
}

function readCarried(r: Mem1Reader, fighting: boolean): TtydRaw['carried'] {
    const at = r.u32(TTYD_SYMBOLS.pouch);
    if (at === 0) return null;
    const pouch = r.bytes(at, O.c_end);
    const points = fighting ? readBattlePoints(r) : null;
    const s16 = (offset: number): number => pouch.readInt16BE(offset);
    /* an empty place holds a 0 */
    const things = (offset: number, count: number): number[] => Array.from({ length: count }, (_, i) => s16(offset + i * 2)).filter(no => no !== 0);
    const partnerAt = ({ no }: Named): number => O.c_partners + no * TTYD_SIZES.partner;
    return {
        hp: [points?.hp ?? s16(O.c_hp), s16(O.c_hpMax)],
        fp: [points?.fp ?? s16(O.c_fp), s16(O.c_fpMax)],
        coins: s16(O.c_coins),
        level: s16(O.c_level),
        starPoints: s16(O.c_starPoints),
        starPieces: s16(O.c_starPieces),
        shineSprites: s16(O.c_shineSprites),
        bp: [s16(O.c_bp), s16(O.c_bpMax)],
        partners: PARTNERS.filter(p => (pouch.readUInt16BE(partnerAt(p)) & JOINED) !== 0).map(p => ({ no: p.no, rank: s16(partnerAt(p) + TTYD_SIZES.partnerRank) })),
        keyItems: things(O.c_keyItems, TTYD_SIZES.keyItems),
        items: things(O.c_items, TTYD_SIZES.items),
        badges: things(O.c_badges, TTYD_SIZES.badges),
        worn: things(O.c_worn, TTYD_SIZES.badges),
    };
}

/** One consistent read of everything the pack decodes; null while memory can't be read. */
export function readTtydRaw(memory: GameMemory): TtydRaw | null {
    const r = new Mem1Reader(memory, TTYD_GAME_ID);
    try {
        const save = r.u32(TTYD_SYMBOLS.save);
        const sampled = seqlockSample<TtydRaw>(
            () => r.u32(save + O.s_retraces),
            () => {
                const sequence = r.u32(TTYD_SYMBOLS.sequence);
                const block = r.bytes(save, O.s_end);
                return {
                    sequence,
                    map: mapNameIn(block),
                    story: block.readInt32BE(O.s_story),
                    flags: flagBytesIn(block),
                    job: { no: block.readUInt8(O.s_job), count: block.readUInt8(O.s_jobWork) },
                    player: readPlayer(r),
                    characters: PLAYED.has(sequence) ? readCharacters(r) : [],
                    battle: sequence === TTYD_SEQUENCE.battle ? readBattle(r, save) : null,
                    carried: readCarried(r, sequence === TTYD_SEQUENCE.battle),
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

type Carried = NonNullable<TtydRaw['carried']>;

const held = (things: readonly Named[], numbers: readonly number[]): Named[] => things.filter(t => numbers.includes(t.no));

/** The best of a row and all before it: Ultra Boots still do what the Super Boots did. */
const upTo = (row: readonly Named[], numbers: readonly number[]): Named[] => row.filter((_, i) => row.slice(i).some(t => numbers.includes(t.no)));

/** Everything he has, by the pack's ids. */
function inventoryOf({ partners, keyItems, items, badges, worn }: Carried): string[] {
    const joined = PARTNERS.flatMap(p => {
        const rank = partners.find(of => of.no === p.no)?.rank;
        return rank === undefined ? [] : Array.from({ length: rank + 1 }, (_, i) => rankId(p, i));
    });
    const carried = [...held(TRICKS, keyItems), ...upTo(BOOTS, keyItems), ...upTo(HAMMERS, keyItems), ...held(CRYSTAL_STARS, keyItems), ...held(KEY_ITEMS, keyItems), ...held(ITEMS, items), ...held(BADGES, badges)];
    return [...new Set([...joined, ...carried.map(t => t.id), ...held(BADGES, worn).map(wornId)])];
}

/** The jobs that ask for so many of a thing: the game counts only for the one in hand, and keeps that a job is done. */
function jobCounts({ job, flags }: TtydRaw): Record<string, number> {
    return Object.fromEntries([...COUNTED_JOBS].map(([no, target]) => {
        const done = countSet(flags, { first: SOLVED + no, count: 1 }) === 1;
        return [jobCountId(no), done ? target : job.no === no ? Math.min(job.count, target) : 0];
    }));
}

const BEFORE_PLAY: ReadonlySet<number> = new Set([TTYD_SEQUENCE.logo, TTYD_SEQUENCE.title, TTYD_SEQUENCE.load, TTYD_SEQUENCE.demo]);

export function ttydState(raw: TtydRaw, asOf: number): GameState {
    const provenance = { source: 'ram' as const, asOf };
    const nowhere = { provenance, locationId: TTYD_MENUS_ID, position: null, objectives: {}, flags: {} };
    const played = PLAYED.has(raw.sequence);
    if (!played && raw.sequence !== TTYD_SEQUENCE.mapChange) return { phase: BEFORE_PLAY.has(raw.sequence) ? 'title' : 'menu', ...nowhere };
    const room = findRoom(raw.map);
    /* the scenes nobody plays in have no map */
    if (!room) return { phase: 'menu', ...nowhere };
    const here = { ...nowhere, locationId: room.id };
    const { player, carried } = raw;
    if (!played || !player || !carried) return { phase: 'loading', ...here };
    const [x, y, z] = toMap(room.id, player.at);
    const state: GameState = {
        phase: 'in_stage',
        ...here,
        position: { x, y, z, headingDeg: facingOnMap(room.id, player.direction), roomId: ONLY_ROOM },
        inventory: inventoryOf(carried),
        counters: {
            hp: carried.hp[0],
            hpMax: carried.hp[1],
            fp: carried.fp[0],
            fpMax: carried.fp[1],
            bp: carried.bp[0],
            bpMax: carried.bp[1],
            coins: carried.coins,
            level: carried.level,
            starPoints: carried.starPoints,
            starPieces: carried.starPieces,
            shineSprites: carried.shineSprites,
            starPiecesFound: countSet(raw.flags, STAR_PIECE_FLAGS),
            shinesFound: countSet(raw.flags, SHINE_SPRITE_FLAGS),
            dishesCooked: countSet(raw.flags, COOKED),
            [STORY]: raw.story,
            [JOB]: raw.job.no,
            ...jobCounts(raw),
            ...Object.fromEntries(held(ITEMS, carried.items).map(item => [countId(item), carried.items.filter(no => no === item.no).length])),
        },
        flagSets: { [FLAG_SET]: [...raw.flags], [JOB_WORK]: [raw.job.count] },
    };
    return { ...state, npcs: raw.battle ? [] : peopleIn(room.id, raw.characters, raw.story), enemies: foesIn(room.id, raw, { state, player: player.at }) };
}

export const ttydSource: GamePlugin = {
    gameId: TTYD_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'inventory', 'map_2d'],
    supportedBuildIds: new Map([[TTYD_US_BUILD, { region: 'Paper Mario: The Thousand-Year Door (US, G8ME01)' }]]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readTtydRaw(memory);
            return raw ? ttydState(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};
