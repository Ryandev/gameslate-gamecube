import { nextArea, nextFlag, nextLanding, nextOnion, NEXT_GROW, NEXT_GROW_CHOOSING } from './flags.js';
import { PART_NOTES, type PartNotes } from './guide/part-notes.js';
import { PARTS } from './parts.js';
import { AREAS, COLOURS, type Area, type Colour } from './stages.js';

/** How many of each colour he has, outside and in the Onions together. */
export type Pikmin = Readonly<Record<Colour, number>>;

/** Whether the Pikmin he has can bring a part home: enough who can lift it, and as many of each colour as the way there and back takes. */
export function canFetch({ least, carriers, helpers = {} }: PartNotes, has: Pikmin): boolean {
    const lifting = carriers ? has[carriers] : COLOURS.reduce((sum, c) => sum + has[c], 0);
    return lifting >= least && COLOURS.every(c => has[c] >= (helpers[c] ?? 0));
}

export interface Now {
    /** where he is; undefined on the choice of areas */
    readonly area: string | undefined;
    /** the areas the game lets him choose */
    readonly open: ReadonlySet<string>;
    /** the colours whose Onion he has found */
    readonly onions: ReadonlySet<Colour>;
    readonly has: Pikmin;
    readonly onShip: (part: string) => boolean;
    readonly fromShip: (part: string) => number;
}

const isNeeded = (id: string): boolean => PARTS.some(p => p.id === id && !p.optional);

/** The one flag of NEXT_FLAGS that holds; undefined with every part on the ship. It is no plan for the days. */
export function pickNext(now: Now): string | undefined {
    const left = PART_NOTES.filter(p => !now.onShip(p.id));
    if (left.length === 0) return undefined;
    const can = left.filter(p => canFetch(p, now.has)).sort((a, b) => now.fromShip(a.id) - now.fromShip(b.id));
    const newOnion = ({ onion }: Area): Colour | undefined => (onion && !now.onions.has(onion) ? onion : undefined);
    const here = AREAS.find(a => a.id === now.area);
    if (here) {
        /* a new colour opens more than any one part, and it is found by walking there */
        const colour = newOnion(here);
        if (colour) return nextOnion(colour);
        const lies = can.filter(p => p.area === here.id);
        const first = lies.find(p => isNeeded(p.id)) ?? lies[0];
        if (first) return nextFlag(first.id);
    }
    const others = AREAS.filter(a => a !== here && now.open.has(a.id));
    const worth = (area: Area, counts: (part: PartNotes) => boolean): number => can.filter(p => p.area === area.id && counts(p)).length;
    const most = (counts: (part: PartNotes) => boolean): Area | undefined => others.filter(a => worth(a, counts) > 0).sort((a, b) => worth(b, counts) - worth(a, counts))[0];
    const area = others.find(newOnion) ?? most(p => isNeeded(p.id)) ?? most(() => true);
    if (area) return here ? nextArea(area.id) : nextLanding(area.id);
    return here ? NEXT_GROW : NEXT_GROW_CHOOSING;
}

export const NEXT_FLAGS: readonly string[] = [...PART_NOTES.map(p => nextFlag(p.id)), ...COLOURS.map(nextOnion), ...AREAS.flatMap(a => [nextArea(a.id), nextLanding(a.id)]), NEXT_GROW, NEXT_GROW_CHOOSING];
