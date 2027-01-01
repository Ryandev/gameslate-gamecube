/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): how a fight draws what is left behind (src/battle/battle_information.c) and where its odds lie (include/driver/npcdrv.h) */
import { BADGES, ITEMS } from '../items.js';
import { fightsOf, type Group } from './foe-battle.js';
import type { Rel, Target } from './rel.js';

/*
 * What each foe leaves behind, and how often. A fight first draws whether anything is left at all: what its front
 * foe may drop, what one of them holds, or nothing. Then it draws which, by the odds of the foe's own table.
 */

export interface Drop {
    readonly item: number;
    /** of a fight with this foe alone */
    readonly chance: number;
}

/** The pack's own id of what is dropped, by the game's number. */
const PACK_IDS = new Map([...ITEMS, ...BADGES].map(i => [i.no, i.id]));
export const packIdOf = (item: number): string | undefined => PACK_IDS.get(item);

const TABLE_AT = 0x2c;
const ROW = { bytes: 8, held: 4, dropped: 6 } as const;
const ROWS_MAX = 60;
const ODDS = { held: 8, dropped: 12, nothing: 16 } as const;

type ReadWord = (address: number) => number;
interface Row {
    readonly item: number;
    readonly held: number;
    readonly dropped: number;
}

/** A foe's table, which lies in the area's file or in the main program. */
function rowsAt(rel: Rel, table: Target, main: ReadWord): Row[] {
    const word = (at: number): number => (table.own ? rel.bytes.readUInt32BE(at) : main(at));
    const rows: Row[] = [];
    for (let at = table.at; rows.length < ROWS_MAX; at += ROW.bytes) {
        const [item, odds] = [word(at), word(at + ROW.held)];
        /* a row for nothing at all has odds of its own; one without any ends the table */
        if (item === 0 && odds === 0) break;
        rows.push({ item, held: odds >>> 16, dropped: odds & 0xffff });
    }
    return rows;
}

const shareOf = (part: number, whole: number): number => (whole > 0 ? part / whole : 0);

function dropsOf(rel: Rel, { at }: Group, rows: readonly Row[]): Drop[] {
    const [held, dropped, nothing] = [rel.bytes.readUInt32BE(at + ODDS.held), rel.bytes.readUInt32BE(at + ODDS.dropped), rel.bytes.readUInt32BE(at + ODDS.nothing)];
    const all = held + dropped + nothing;
    const [allHeld, allDropped] = [rows.reduce((n, r) => n + r.held, 0), rows.reduce((n, r) => n + r.dropped, 0)];
    return rows.flatMap(({ item, ...odds }) => {
        const chance = shareOf(held, all) * shareOf(odds.held, allHeld) + shareOf(dropped, all) * shareOf(odds.dropped, allDropped);
        return item > 0 && chance > 0 ? [{ item, chance }] : [];
    });
}

/** What each foe of the area's fights leaves, by its own number: as in most of the fights it is in. */
export function readDrops(rel: Rel, main: ReadWord): Map<number, Drop[]> {
    const seen = new Map<number, Map<string, { drops: Drop[]; times: number }>>();
    for (const group of fightsOf(rel).flatMap(f => (f.leavesThings ? f.groups : []))) {
        group.foes.forEach(({ unit, place }) => {
            const table = rel.pointers.get(place + TABLE_AT);
            const drops = table ? dropsOf(rel, group, rowsAt(rel, table, main)) : [];
            if (unit === undefined || drops.length === 0) return;
            const kinds = seen.get(unit) ?? new Map<string, { drops: Drop[]; times: number }>();
            const key = JSON.stringify(drops);
            kinds.set(key, { drops, times: (kinds.get(key)?.times ?? 0) + 1 });
            seen.set(unit, kinds);
        });
    }
    return new Map([...seen].map(([unit, kinds]) => [unit, [...kinds.values()].sort((a, b) => b.times - a.times)[0]?.drops ?? []]));
}
