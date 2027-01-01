/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): what a script's commands do (include/manager/evtmgr.h, src/manager/evtmgr_cmd.c) and how somebody is set up in a room (include/evt/evt_npc.h) */
import type { Point3 } from '../units.js';
import { textAt, type Rel, type Target } from './rel.js';
import { commandsOf, isTarget, OFF_STAGE, plainPlace, type Word } from './scripts.js';

/*
 * Who stands where in a room, at a step of the story: the room's file says where each is put, and the scripts
 * that run as the room is entered move some of them, asking how far the story is. Those scripts are followed
 * here with the story's number filled in, and everything else they ask taken for a 0.
 */

const STORY_WORD = -170000000;
/* the job of the Trouble Center in hand, GSW(1420) */
const JOB_WORD = STORY_WORD + 1420;
/* LW(0) to LW(15), a script's own variables: every word under them is something else that is kept */
const VARIABLES = { from: -30000000, count: 16 } as const;
const KEPT = -10000000;

const OP = {
    ifEqual: 24, ifNotEqual: 25, ifSmall: 26, ifLarge: 27, ifSmallEqual: 28, ifLargeEqual: 29,
    firstIf: 12, lastIf: 31, orElse: 32, endIf: 33, pick: 34, pickPlain: 35,
    caseEqual: 36, caseNotEqual: 37, caseSmall: 38, caseLarge: 39, caseSmallEqual: 40, caseLargeEqual: 41, caseEtc: 42, caseOr: 43, caseBetween: 47,
    firstCase: 36, caseEnd: 46, endPick: 49, set: 50, call: 91, run: 92, runAs: 93, runChild: 94,
} as const;
const DEEPEST = 12;

const STANDS = 0x80053158;
const SETS_UP = 0x8005323c;
const SET_UP = { bytes: 0x5c, first: 0xc, max: 64 } as const;
const ITSELF = 'me';
/* the name in a room's own file, and where it puts them */
const IN_THE_FILE = /<Npc>\s*<name>\s*"([^"]*)"[\s\S]*?<position>\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)/g;

/** Where a room's own file puts each, by the game's own name for them, its bytes one to a letter. */
export const readPlaces = (file: string): Map<string, Point3> => new Map([...file.matchAll(IN_THE_FILE)].map(([, name = '', x, y, z]) => [name, [Number(x), Number(y), Number(z)]]));

const holds = (op: number, a: number, b: number, c = b): boolean => {
    switch (op) {
        case OP.ifEqual:
        case OP.caseEqual:
        case OP.caseOr:
            return a === b;
        case OP.ifNotEqual:
        case OP.caseNotEqual:
            return a !== b;
        case OP.ifSmall:
        case OP.caseSmall:
            return a < b;
        case OP.ifLarge:
        case OP.caseLarge:
            return a > b;
        case OP.ifSmallEqual:
        case OP.caseSmallEqual:
            return a <= b;
        case OP.ifLargeEqual:
        case OP.caseLargeEqual:
            return a >= b;
        case OP.caseBetween:
            return b <= a && a <= c;
        case OP.caseEtc:
            return true;
        default:
            /* a text, a flag or a fraction: nothing here knows it */
            return false;
    }
};

interface Open {
    /** what is asked about, in a choice of many */
    readonly of?: number;
    /** whether any part of it has run */
    taken: boolean;
    runs: boolean;
    /** whether what runs is shared by several cases in a row */
    shares?: boolean;
}

/** When he comes in: how far the story is, and the number of the job he has taken, if any. */
export interface Then {
    readonly story: number;
    readonly job?: number;
}

class Stage {
    readonly stands = new Map<string, Point3 | undefined>();
    private readonly vars = new Map<number, number>();

    constructor(
        private readonly rel: Rel,
        private readonly file: ReadonlyMap<string, Point3>,
        private readonly then: Then,
    ) {}

    private valueOf(word: Word | undefined): number {
        if (typeof word !== 'number') return 0;
        if (word === STORY_WORD) return this.then.story;
        if (word === JOB_WORD) return this.then.job ?? 0;
        if (word > KEPT) return word;
        return word >= VARIABLES.from && word < VARIABLES.from + VARIABLES.count ? (this.vars.get(word) ?? 0) : 0;
    }

    /** Opens, turns or closes a choice; true when the command was one. */
    private choose(open: Open[], op: number, args: readonly Word[]): boolean {
        const [a, b] = [this.valueOf(args[0]), this.valueOf(args[1])];
        const top = open.at(-1);
        if (op >= OP.firstIf && op <= OP.lastIf) {
            const runs = holds(op, a, b);
            open.push({ taken: runs, runs });
        } else if (op === OP.pick || op === OP.pickPlain) open.push({ of: a, taken: false, runs: false });
        else if (op === OP.endIf || op === OP.endPick) open.pop();
        else if (top && op === OP.orElse) top.runs = !top.taken;
        else if (top && op === OP.caseEnd) top.runs = false;
        else if (top?.of !== undefined && op >= OP.firstCase && op < OP.endPick) {
            /* one of several that share what follows them stays on through the next */
            const on = op === OP.caseOr && top.runs && top.shares === true;
            top.runs = on || (!top.taken && holds(op, top.of, a, b));
            top.shares = op === OP.caseOr;
            top.taken ||= top.runs;
        } else return false;
        return true;
    }

    run(script: number, self: string | undefined, depth = 0): void {
        const open: Open[] = [];
        for (const { kind, args } of commandsOf(this.rel, script)) {
            if (this.choose(open, kind, args) || open.some(o => !o.runs)) continue;
            const [first, second] = args;
            if (kind === OP.set && typeof first === 'number') this.vars.set(first, this.valueOf(second));
            else if (kind === OP.call && isTarget(first) && !first.own) this.call(first, args.slice(1), self, depth);
            else if ((kind === OP.run || kind === OP.runAs || kind === OP.runChild) && isTarget(first) && first.own && depth < DEEPEST) this.run(first.at, self, depth + 1);
        }
    }

    private call(fn: Target, args: readonly Word[], self: string | undefined, depth: number): void {
        const [who] = args;
        if (!isTarget(who) || !who.own) return;
        if (fn.at === SETS_UP) return this.setUp(who.at, depth);
        if (fn.at !== STANDS) return;
        const name = textAt(this.rel, who.at);
        const called = name === ITSELF ? self : name;
        if (called !== undefined) this.stands.set(called, plainPlace(args, 1));
    }

    private setUp(table: number, depth: number): void {
        for (let at = table, n = 0; n < SET_UP.max; at += SET_UP.bytes, n++) {
            const name = this.rel.pointers.get(at);
            if (!name?.own) return;
            const called = textAt(this.rel, name.at);
            this.stands.set(called, this.file.get(called));
            const init = this.rel.pointers.get(at + SET_UP.first);
            if (init?.own && depth < DEEPEST) this.run(init.at, called, depth + 1);
        }
    }
}

/** Where each stands who is on the stage then, by the game's own name for them. */
export function castAt(rel: Rel, script: number, file: ReadonlyMap<string, Point3>, then: Then): Map<string, Point3> {
    const stage = new Stage(rel, file, then);
    stage.run(script, undefined);
    return new Map([...stage.stands].flatMap(([name, at]) => (at === undefined || at[1] < OFF_STAGE ? [] : [[name, at] as const])));
}
