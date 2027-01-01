/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): how a script sets somebody up, stands them in a room and starts their fight (src/event/evt_npc.c, include/evt/evt_npc.h) */
import { actorLabelToSlug, type MapLandmark } from '@mabelguide/sdk';
import { BOSSES, metWhen, type Boss } from '../guide/foes.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { toMap, type Point3 } from '../units.js';
import { readFights } from './foe-battle.js';
import type { Foe } from './foe-notes.js';
import { textAt, type Rel } from './rel.js';
import { callsFrom, isTarget, plainPlace, type Call, type Word } from './scripts.js';

/*
 * A mark for each boss, where the room's own scripts stand it before the fight. It is there once the boss
 * has been met, as its card is, and ticked once it is beaten.
 */

const SETS_FIGHT = 0x8004f090;
const STANDS = 0x80053158;
const SETS_UP = 0x8005323c;
/* one set up in a room: its name, then the scripts it runs as it is made and as it is talked to */
const SET_UP = { bytes: 0x5c, first: 0xc, last: 0x28, max: 64 } as const;
/* how a script of its own calls it */
const ITSELF = 'me';
/* marks that would lie on one another stand this far apart */
const APART = 80;

const nameOf = (rel: Rel, word: Word | undefined): string | undefined => (isTarget(word) && word.own ? textAt(rel, word.at) : undefined);

/** Everybody the room's scripts set up, each with the calls of its own scripts. */
function setUp(rel: Rel, calls: readonly Call[]): { name: string; calls: Call[] }[] {
    return calls.flatMap(({ fn, args: [table] }) => {
        if (fn.own || fn.at !== SETS_UP || !isTarget(table) || !table.own) return [];
        const out: { name: string; calls: Call[] }[] = [];
        for (let at = table.at; out.length < SET_UP.max; at += SET_UP.bytes) {
            const name = nameOf(rel, rel.pointers.get(at));
            if (name === undefined) break;
            const scripts = Array.from({ length: (SET_UP.last - SET_UP.first) / 4 + 1 }, (_, i) => rel.pointers.get(at + SET_UP.first + i * 4));
            out.push({ name, calls: scripts.flatMap(s => (s?.own ? callsFrom(rel, s.at) : [])) });
        }
        return out;
    });
}

/** Where the one whose fight it is stands, by the first place a script puts it in plain numbers. */
function standsAt(rel: Rel, calls: readonly Call[], unit: number): Point3 | undefined {
    const fights = readFights(rel);
    const starts = (c: Call): boolean => !c.fn.own && c.fn.at === SETS_FIGHT && typeof c.args[1] === 'number' && (fights[c.args[1]]?.includes(unit) ?? false);
    const placed = (from: readonly Call[], name: string): Point3 | undefined => {
        const stands = from.filter(c => !c.fn.own && c.fn.at === STANDS && nameOf(rel, c.args[0]) === name);
        /* a place it only takes once something has happened, as one who was beaten steps aside, is the last to go by */
        return [...stands.filter(c => c.asked.length === 0), ...stands].map(c => plainPlace(c.args, 1)).find(p => p !== undefined);
    };
    const name = nameOf(rel, calls.find(starts)?.args[0]);
    if (name === undefined) return undefined;
    if (name !== ITSELF) return placed(calls, name);
    const itself = setUp(rel, calls).find(one => one.calls.some(starts));
    return itself && (placed(itself.calls, ITSELF) ?? placed(calls, itself.name));
}

export interface BossRoom {
    readonly room: string;
    readonly rel: Rel;
    readonly script: number;
    /** the middle of the room's floor: for a fight whose boss no script stands anywhere in plain numbers */
    readonly middle: Point3;
}

export function bossPins({ room, rel, script, middle }: BossRoom, foes: readonly Foe[]): MapLandmark[] {
    const here = BOSSES.filter(b => b.room === room);
    if (here.length === 0) return [];
    const calls = callsFrom(rel, script);
    const taken: Point3[] = [];
    const beside = ([x, y, z]: Point3): Point3 => {
        const free: Point3 = taken.some(([tx, ty]) => Math.abs(tx - x) < APART && Math.abs(ty - y) < APART) ? beside([x + APART, y, z]) : [x, y, z];
        taken.push(free);
        return free;
    };
    return here.flatMap(({ unit, beaten, fightOf = unit }: Boss, i) => {
        const foe = foes.find(f => f.unit === unit);
        if (!foe) return [];
        const met = metWhen(unit);
        const world = toMap(room, beside(standsAt(rel, calls, fightOf) ?? middle)).map(n => Math.round(n * 10) / 10);
        const [x = 0, y = 0, z = 0] = world;
        return [{ id: `boss_${i}`, kind: 'poi' as const, label: foe.title, category: PIN_CATEGORIES.bosses, notes: actorLabelToSlug(foe.title), world: [x, y, z], collectedBy: beaten, revealWhen: met, hiddenWhen: { not: met } }];
    });
}
