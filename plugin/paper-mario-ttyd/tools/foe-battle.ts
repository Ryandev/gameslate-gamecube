/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): what a fighter's record and its parts hold (include/battle/battle_unit.h), and how an area lists its fights (include/driver/npcdrv.h) */
import { textAt, type Rel } from './rel.js';

/*
 * How each foe fights, from the programs of the areas it is met in: its Defense against each kind of
 * blow, and what touching it does. And the fights each area has, by the numbers its scripts call them.
 */

/** The kinds of blow, in the game's own order. */
export const BLOWS = ['blows', 'fire', 'ice', 'explosions', 'electricity'] as const;

export interface FoeBattle {
    /** its Defense against each kind of blow, and what else that kind does to it */
    readonly defense: readonly number[];
    readonly takes: readonly number[];
    readonly ceiling: boolean;
    readonly risesAgain: boolean;
    /** the hammer reaches some part of it a blow can be aimed at */
    readonly hammerReaches: boolean;
    /** what it does to whoever touches it, and what can reach it or tip it over, as the game's own bits */
    readonly touch: number;
    readonly body: number;
}

/** What a kind of blow does to it beside its Defense. */
export const TAKES = { weak: 1, immune: 2, heals: 3, immuneToo: 4 } as const;
export const TOUCH = { spikyTop: 0x1, spikyFront: 0x2, fiery: 0x10, explosive: 0x1000 } as const;
export const BODY = { main: 0x1, alsoAimedAt: 0x2, winged: 0x800, shell: 0x1000, blastTips: 0x2000, noHammer: 0x200000 } as const;

const FIGHTER_NAME = /^btl_/;
const FIGHTER = { name: 4, flags: 0xac, partCount: 0xb4, parts: 0xb8, bytes: 0xc4 } as const;
const PART = { bytes: 0x4c, defense: 0x38, takes: 0x3c, body: 0x40, touch: 0x44 } as const;
const PARTS_MAX = 40;
const [CEILING, RISES_AGAIN] = [0x2, 0x10000];

/** relSetBtlAddr, the main program's: an area's list of fights. */
const SET_FIGHTS = 0x80038fd8;
/* the code before a call that makes up its arguments */
const ARGUMENT_CODE = 40;
const FIGHT = { bytes: 0x44, choices: 0x14, flags: 0x18 } as const;
const NO_ITEM = 0x8;
const CHOICE_BYTES = 0xc;
const GROUP_FOES_AT = 4;
const PLACE_BYTES = 0x30;
const [FIGHTS_MAX, CHOICES_MAX, FOES_MAX] = [400, 30, 12];

/** The place a pointer in the area's own file leads to. */
const own = (rel: Rel, at: number): number | undefined => {
    const to = rel.pointers.get(at);
    return to?.own ? to.at : undefined;
};

/** The fighter's record at `at`, if there is one: it is named as a fighter and has parts. */
function battleAt(rel: Rel, at: number): FoeBattle | undefined {
    const { bytes } = rel;
    if (at < 0 || at + FIGHTER.bytes > bytes.length) return undefined;
    const name = own(rel, at + FIGHTER.name);
    const parts = own(rel, at + FIGHTER.parts);
    const count = bytes.readUInt8(at + FIGHTER.partCount);
    if (name === undefined || parts === undefined || count < 1 || count > PARTS_MAX || !FIGHTER_NAME.test(textAt(rel, name))) return undefined;
    const places = Array.from({ length: count }, (_, i) => parts + i * PART.bytes);
    const main = places.find(p => bytes.readUInt32BE(p + PART.body) & BODY.main) ?? parts;
    const five = (table: number | undefined): number[] => (table === undefined ? [] : BLOWS.map((_, i) => bytes.readInt8(table + i)));
    const flags = bytes.readUInt32BE(at + FIGHTER.flags);
    return {
        defense: five(own(rel, main + PART.defense)),
        takes: five(own(rel, main + PART.takes)),
        ceiling: (flags & CEILING) !== 0,
        risesAgain: (flags & RISES_AGAIN) !== 0,
        hammerReaches: places.map(p => bytes.readUInt32BE(p + PART.body)).some(body => (body & (BODY.main | BODY.alsoAimedAt)) !== 0 && (body & BODY.noHammer) === 0),
        touch: bytes.readUInt32BE(main + PART.touch),
        body: bytes.readUInt32BE(main + PART.body),
    };
}

/** Every fighter an area's program has, by the foe's own number. */
export function readBattles(rel: Rel): Map<number, FoeBattle> {
    const out = new Map<number, FoeBattle>();
    for (const at of rel.pointers.keys()) {
        const battle = battleAt(rel, at - FIGHTER.name);
        if (battle) out.set(rel.bytes.readUInt32BE(at - FIGHTER.name), battle);
    }
    return out;
}

/** One of the line-ups a fight may have: where its record is, and who stands in it. */
export interface Group {
    readonly at: number;
    readonly foes: readonly { readonly place: number; readonly unit: number | undefined }[];
}
/** A fight's line-ups, one of which is drawn by lot, and whether it can leave anything behind. */
export interface Fight {
    /** where its record is */
    readonly at: number;
    readonly groups: readonly Group[];
    readonly leavesThings: boolean;
}

function groupAt(rel: Rel, at: number): Group {
    const count = rel.bytes.readUInt32BE(at);
    const first = own(rel, at + GROUP_FOES_AT);
    if (first === undefined || count > FOES_MAX) return { at, foes: [] };
    return {
        at,
        foes: Array.from({ length: count }, (_, i) => {
            const place = first + i * PLACE_BYTES;
            const kind = own(rel, place);
            return { place, unit: kind === undefined ? undefined : rel.bytes.readUInt32BE(kind) };
        }),
    };
}

/** The fights listed at `table`; whatever isn't such a list gives none. */
function fightsAt(rel: Rel, table: number): Fight[] {
    const { bytes } = rel;
    const fights: Fight[] = [];
    for (let at = table; fights.length < FIGHTS_MAX && at + FIGHT.bytes <= bytes.length && rel.pointers.has(at); at += FIGHT.bytes) {
        const groups: Group[] = [];
        for (let c = own(rel, at + FIGHT.choices) ?? bytes.length; groups.length < CHOICES_MAX && c + CHOICE_BYTES <= bytes.length && bytes.readUInt32BE(c) !== 0; c += CHOICE_BYTES) {
            const group = own(rel, c + 4);
            if (group === undefined) break;
            groups.push(groupAt(rel, group));
        }
        fights.push({ at, groups, leavesThings: (bytes.readUInt32BE(at + FIGHT.flags) & NO_ITEM) === 0 });
    }
    return fights;
}

/** The area's fights, in the order its scripts number them. */
export function fightsOf(rel: Rel): Fight[] {
    const calls = [...rel.calls].flatMap(([at, to]) => (!to.own && to.at === SET_FIGHTS ? [at] : []));
    /* each call is handed the area's name and two lists: the fights, and a short one by number */
    const handed = [...rel.made].flatMap(([p, to]) => (to.own && calls.some(call => p > call - ARGUMENT_CODE && p < call) ? [fightsAt(rel, to.at)] : []));
    return handed.reduce<Fight[]>((longest, list) => (list.length > longest.length ? list : longest), []);
}

/** The foes' numbers of each of the area's fights. */
export const readFights = (rel: Rel): number[][] => fightsOf(rel).map(({ groups }) => [...new Set(groups.flatMap(g => g.foes.flatMap(f => f.unit ?? [])))]);
