/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): how a script's words are laid out (include/manager/evtmgr.h, include/evt/evt_cmd.h) */
import type { Point3 } from '../units.js';
import { textAt, type Rel, type Target } from './rel.js';

/*
 * The game's rooms are set up by scripts: lists of words, a command's number of words and its kind
 * in the first. Each room has one it runs as it is entered; what that calls, and the scripts it
 * starts, name everything put in the room.
 */

const END_SCRIPT = 1;
/* what runs only sometimes: an IF to its END_IF, a SWITCH to its END_SWITCH */
const opensChoice = (kind: number): boolean => (kind >= 12 && kind <= 31) || kind === 34 || kind === 35;
const closesChoice = (kind: number): boolean => kind === 33 || kind === 49;
const IF_EQUAL = 24;
const IF_AT_LEAST = 29;
const ELSE = 32;
const RUN_CHILD = 94;
const SET = 50;
const CALL = 91;
const LAST_COMMAND = 118;
const WORDS_MAX = 24;
const COMMANDS_MAX = 20000;
const TABLE_BYTES = 0x1000;
/* LW(0), a script's first variable: how a script hands a table to a function that takes no words */
const FIRST_VARIABLE = -30000000;
/* relSetEvtAddr, the main program's: a room's name and its script */
const SET_SCRIPT = 0x80039088;
/* evt_mapobj_flag_onoff and evt_hitobj_onoff: a shape shown or hidden, and there to walk on or not */
const SHOW_SHAPE = 0x80038468;
const SOLID_SHAPE = 0x80074664;
const HIDDEN = 1;
const ROOM_NAME = /^[a-z]{3}_\w{2,}$/;
/* the code before a call that makes up its two arguments */
const ARGUMENT_CODE = 32;

/** A word a script hands to a function: a number, or a pointer. */
export type Word = number | Target;

/** What a script asks before it does something: that a saved value is a number, or has come that far. */
export interface Asked {
    readonly of: Word;
    readonly value: number;
    readonly orMore: boolean;
}

export interface Call {
    readonly fn: Target;
    readonly args: readonly Word[];
    /** what has to hold for it to run, as far as a script says so in plain numbers */
    readonly asked: readonly Asked[];
    /** the table last put in the script's first variable */
    readonly table: Target | undefined;
}

export const isTarget = (w: Word | undefined): w is Target => typeof w === 'object';

/* what a scene will bring is kept this far under the floor until then */
export const OFF_STAGE = -500;

/* a script's number with a fraction: what is over this, in 1024ths */
const FRACTIONS = -230000000;
const FRACTIONS_WIDE = 10000000;
const FRACTION = 1024;
/** A number as a script writes it; none for one it works out as it runs. */
function plainNumber(w: Word | undefined): number | undefined {
    if (typeof w !== 'number') return undefined;
    if (Math.abs(w) < 1e6) return w;
    return Math.abs(w - FRACTIONS) < FRACTIONS_WIDE ? (w - FRACTIONS) / FRACTION : undefined;
}

/** Three plain numbers a script puts something at; none for a place it works out as it runs. */
export function plainPlace(args: readonly Word[], from: number): Point3 | undefined {
    const [x, y, z] = [0, 1, 2].map(i => plainNumber(args[from + i]));
    return x !== undefined && y !== undefined && z !== undefined && y > OFF_STAGE ? [x, y, z] : undefined;
}

/** Each room's own script, by the room's name: what the area's program registers as it starts. */
export function roomScripts(rel: Rel): Map<string, number> {
    const out = new Map<string, number>();
    let before = 0;
    for (const [at, to] of [...rel.calls].sort(([a], [b]) => a - b)) {
        const since = Math.max(before, at - ARGUMENT_CODE);
        before = at;
        if (to.own || to.at !== SET_SCRIPT) continue;
        const own = [...rel.made].filter(([p, t]) => t.own && p > since && p < at).map(([, t]) => t.at);
        const name = own.find(n => ROOM_NAME.test(textAt(rel, n)));
        /* another call's words may be made up among this one's: only a script reads as one */
        const script = own.find(n => n !== name && commandsOf(rel, n).length > 0);
        if (name !== undefined && script !== undefined) out.set(textAt(rel, name), script);
    }
    return out;
}

/** The commands of the script at `at`, or nothing when there is no script there. */
export function commandsOf(rel: Rel, at: number): { kind: number; args: Word[] }[] {
    const out: { kind: number; args: Word[] }[] = [];
    for (let p = at; p + 4 <= rel.bytes.length && out.length < COMMANDS_MAX; ) {
        const head = rel.bytes.readUInt32BE(p);
        const [count, kind] = [head >>> 16, head & 0xffff];
        if (rel.pointers.has(p) || kind === 0 || kind > LAST_COMMAND || count > WORDS_MAX) return [];
        if (kind === END_SCRIPT) return out;
        out.push({ kind, args: Array.from({ length: count }, (_, i) => rel.pointers.get(p + 4 + i * 4) ?? rel.bytes.readInt32BE(p + 4 + i * 4)) });
        p += 4 + count * 4;
    }
    return [];
}

/** The pointers in the table at `at`: it ends where the next thing anything points at begins. */
function tableAt(rel: Rel, at: number): Target[] {
    const out: Target[] = [];
    for (let p = at; p === at || !rel.starts.has(p); p += 4) {
        if (p - at > TABLE_BYTES) break;
        const to = rel.pointers.get(p);
        if (to) out.push(to);
    }
    return out;
}

function askedBy(kind: number, [of, value]: readonly Word[]): Asked | undefined {
    if ((kind !== IF_EQUAL && kind !== IF_AT_LEAST) || of === undefined || typeof value !== 'number') return undefined;
    return { of, value, orMore: kind === IF_AT_LEAST };
}

/** The questions open at each command, one inside another; what comes after an ELSE is asked by none. */
function openQuestions(): (command: { readonly kind: number; readonly args: readonly Word[] }) => Asked[] {
    const open: (Asked | undefined)[] = [];
    return ({ kind, args }) => {
        if (kind === ELSE || closesChoice(kind)) open.pop();
        if (kind === ELSE || opensChoice(kind)) open.push(kind === ELSE ? undefined : askedBy(kind, args));
        return open.filter(q => q !== undefined);
    };
}

/** Every function the script at `at` calls, and those of the scripts it names, or that a table
 * it names does: the bushes and trees of a room are such a table. */
export function callsFrom(rel: Rel, at: number): Call[] {
    const out: Call[] = [];
    const seen = new Set<number>();
    const queue: { readonly at: number; readonly asked: readonly Asked[] }[] = [{ at, asked: [] }];
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        const { at: from, asked: before } = next;
        if (seen.has(from)) continue;
        seen.add(from);
        let table: Target | undefined;
        const commands = commandsOf(rel, from);
        if (commands.length === 0) for (const t of tableAt(rel, from)) if (t.own) queue.push({ at: t.at, asked: before });
        const ask = openQuestions();
        for (const { kind, args } of commands) {
            const asked = [...before, ...ask({ kind, args })];
            const [fn, ...rest] = args;
            if (kind === SET && fn === FIRST_VARIABLE) table = isTarget(rest[0]) ? rest[0] : undefined;
            if (kind === CALL && isTarget(fn)) out.push({ fn, args: rest, asked, table });
            for (const a of args) if (isTarget(a) && a.own) queue.push({ at: a.at, asked });
        }
    }
    return out;
}

/** The shapes a room puts away as it is entered, whatever the story: another chapter's ship, an upstairs. */
export interface PutAway {
    readonly drawn: ReadonlySet<string>;
    readonly walked: ReadonlySet<string>;
}

export function putAway(rel: Rel, script: number): PutAway {
    const out = { drawn: new Set<string>(), walked: new Set<string>() };
    const set = (away: Set<string>, name: Word | undefined, off: boolean): void => {
        if (!isTarget(name) || !name.own) return;
        if (off) away.add(textAt(rel, name.at));
        else away.delete(textAt(rel, name.at));
    };
    const run = (at: number, seen: readonly number[]): void => {
        let choices = 0;
        for (const { kind, args } of commandsOf(rel, at)) {
            const [fn, a, b, c, d] = args;
            if (opensChoice(kind)) choices++;
            else if (closesChoice(kind)) choices--;
            if (choices > 0 || !isTarget(fn)) continue;
            if (kind === RUN_CHILD && fn.own && !seen.includes(fn.at)) run(fn.at, [...seen, at]);
            if (kind !== CALL || fn.own) continue;
            if (fn.at === SHOW_SHAPE && d === HIDDEN) set(out.drawn, c, b === 1);
            if (fn.at === SOLID_SHAPE) set(out.walked, a, c === 0);
        }
    };
    run(script, []);
    return out;
}
