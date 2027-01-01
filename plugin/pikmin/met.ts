/*! Derived from projectPiki/pikmin (CC0-1.0): which page of his log each creature has, and when the game notes that he met it (ResultFlags, Boss::insideAndInSearch) */
import { PAGE, PIKMIN_OFFSETS as O } from './addresses.js';
import type { Mem1Reader } from '../gamecube/mem1.js';
import type { PikminRaw } from './source.js';

/*
 * The creatures nobody expects, which Ref and the Map keep to themselves until he has been near one, or has
 * seen the part it holds. The game notes most of them for his log. At the end of the day it keeps the
 * one his log tells of and a few kinds he has beaten, and forgets the rest; so what is seen here is
 * kept for as long as he plays on. No page says that one is beaten: the day's own looks the same.
 */

export interface Surprise {
    readonly id: string;
    /** its page in his log */
    readonly page: number;
    /** the ship part it holds */
    readonly holds?: string;
}

export const SURPRISES: readonly Surprise[] = [
    { id: 'snagret', page: PAGE.snagret, holds: 'uf06' },
    { id: 'breadbug', page: PAGE.breadbug, holds: 'un09' },
    { id: 'puffstool', page: PAGE.puffstool, holds: 'uf09' },
    { id: 'long-legs', page: PAGE.longLegs, holds: 'uf03' },
    { id: 'emperor', page: PAGE.emperor, holds: 'un11' },
    { id: 'goolix', page: PAGE.goolix },
    { id: 'mamuta', page: PAGE.mamuta },
    { id: 'smoky-progg', page: PAGE.progg },
];

const PAGES_A_BYTE = 4;

/** The creatures his log has a page for. */
export function readMet(r: Mem1Reader, player: number): Set<string> {
    const pages = r.u32(player + O.p_pages);
    return new Set(SURPRISES.filter(({ page }) => ((r.u8(pages + Math.floor(page / PAGES_A_BYTE)) >> ((page % PAGES_A_BYTE) * 2)) & 3) !== 0).map(s => s.id));
}

/* about as near as the game itself takes for having met one */
const NEAR = 300;

/** Those he stands by now: the radar says where the holder of a part is. */
function near(area: PikminRaw['area']): string[] {
    const captain = area?.captain;
    if (!area || !captain) return [];
    const by = area.parts.filter(p => p.from === null && Math.hypot(p.at[0] - captain.at[0], p.at[2] - captain.at[2]) < NEAR).map(p => p.id);
    return SURPRISES.filter(s => s.holds !== undefined && by.includes(s.holds)).map(s => s.id);
}

export type MetKeeper = (raw: PikminRaw) => ReadonlySet<string>;

/** Those whose part he has seen, or has. */
const knownByPart = (story: PikminRaw['story']): string[] => SURPRISES.filter(({ holds }) => holds !== undefined && (story?.seen.has(holds) === true || story?.parts.get(holds) === true)).map(s => s.id);

/** Whom he has met so far, from one read to the next, until he leaves for the titles. */
export function metKeeper(): MetKeeper {
    const met = new Set<string>();
    return raw => {
        if (!raw.playing) met.clear();
        for (const id of [...(raw.story?.met ?? []), ...near(raw.area), ...knownByPart(raw.story)]) met.add(id);
        return met;
    };
}
