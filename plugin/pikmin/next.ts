import { PART_NOTES, type PartNotes } from './guide/part-notes.js';
import { NEXT_AREA, NEXT_GROW, nextFlag } from './flags.js';
import { COLOURS, type Colour } from './stages.js';

/** How many of each colour he has, outside and in the Onions together. */
export type Pikmin = Readonly<Record<Colour, number>>;

/** Whether the Pikmin he has can bring a part home: enough to lift it, and some of each colour the way there takes. */
export function canFetch({ least, carriers, helpers = [] }: PartNotes, has: Pikmin): boolean {
    const lifting = carriers ? has[carriers] : COLOURS.reduce((sum, c) => sum + has[c], 0);
    return lifting >= least && helpers.every(c => has[c] > 0);
}

/**
 * The one flag of `nextFlag`, NEXT_AREA and NEXT_GROW that holds. A part of the area he is in comes
 * first, the nearest to the ship: the way it has to be carried. It is no plan for the day.
 */
export function pickNext(now: { readonly area: string | undefined; readonly been: ReadonlySet<string>; readonly has: Pikmin; readonly onShip: (part: string) => boolean; readonly fromShip: (part: string) => number }): string | undefined {
    const left = PART_NOTES.filter(p => now.been.has(p.area) && !now.onShip(p.id));
    const can = left.filter(p => canFetch(p, now.has));
    const here = can.filter(p => p.area === now.area).sort((a, b) => now.fromShip(a.id) - now.fromShip(b.id));
    const nearest = here[0];
    if (nearest) return nextFlag(nearest.id);
    if (can.length > 0) return NEXT_AREA;
    /* with all he knows of on the ship there is nothing to grow for: a new area is what is left */
    if (left.length > 0) return NEXT_GROW;
    return PART_NOTES.every(p => now.onShip(p.id)) ? undefined : NEXT_AREA;
}

export const NEXT_FLAGS: readonly string[] = [...PART_NOTES.map(p => nextFlag(p.id)), NEXT_AREA, NEXT_GROW];
