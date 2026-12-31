import { nextArea, nextFlag, nextGrow, nextLanding, nextOnion, NEXT_GROW, NEXT_GROW_CHOOSING } from './flags.js';
import { PART_NOTES, type PartNotes } from './guide/part-notes.js';
import { PARTS } from './parts.js';
import { AREAS, COLOURS, FIRST_COLOUR, type Area, type Colour } from './stages.js';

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

/**
 * The game counts the first Onion as found from the start, so it is told by his having no Pikmin and
 * nothing on the ship: on the first day, until he walks up to it. Later, with every Pikmin lost, he knows where it is.
 */
const firstOnion = ({ onion }: Area, { has, onShip }: Now): Colour | undefined => (onion === FIRST_COLOUR && COLOURS.every(c => has[c] === 0) && !PARTS.some(p => onShip(p.id)) ? onion : undefined);

/** How many more a part asks for, and of which colours; without one, any will do. */
function lacking({ least, carriers, helpers = {} }: PartNotes, has: Pikmin): { readonly many: number; readonly colours: readonly Colour[] } {
    const short = COLOURS.map(colour => ({ colour, many: Math.max(0, (helpers[colour] ?? 0) - has[colour], carriers === colour ? least - has[colour] : 0) })).filter(s => s.many > 0);
    const inAll = carriers ? 0 : least - COLOURS.reduce((sum, c) => sum + has[c], 0);
    return { many: Math.max(inAll, short.reduce((sum, s) => sum + s.many, 0)), colours: short.map(s => s.colour) };
}

/**
 * The colour to grow: the one that brings him nearest to fetching a part that is left here, else one in another
 * area that is open; where any will do, the one he has most of. A part that asks for a colour whose Onion he hasn't
 * found is no use yet; undefined with none but those, for no one place would help.
 */
function shortOf(now: Now, left: readonly PartNotes[]): Colour | undefined {
    const [most] = COLOURS.filter(c => now.onions.has(c)).sort((a, b) => now.has[b] - now.has[a]);
    const nearest = (parts: readonly PartNotes[]) => parts.map(p => lacking(p, now.has)).filter(l => l.colours.every(c => now.onions.has(c))).sort((a, b) => a.many - b.many)[0];
    const asks = nearest(left.filter(p => p.area === now.area)) ?? nearest(left.filter(p => now.open.has(p.area)));
    return asks && (asks.colours[0] ?? most);
}

/** The one flag of NEXT_FLAGS that holds; undefined with every part on the ship. It is no plan for the days. */
export function pickNext(now: Now): string | undefined {
    const left = PART_NOTES.filter(p => !now.onShip(p.id));
    if (left.length === 0) return undefined;
    const can = left.filter(p => canFetch(p, now.has)).sort((a, b) => now.fromShip(a.id) - now.fromShip(b.id));
    const newOnion = ({ onion }: Area): Colour | undefined => (onion && !now.onions.has(onion) ? onion : undefined);
    const here = AREAS.find(a => a.id === now.area);
    if (here) {
        /* a new colour opens more than any one part, and it is found by walking there */
        const colour = newOnion(here) ?? firstOnion(here, now);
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
    if (!here) return NEXT_GROW_CHOOSING;
    const colour = shortOf(now, left);
    return colour === undefined ? NEXT_GROW : nextGrow(colour);
}

export const NEXT_FLAGS: readonly string[] = [...PART_NOTES.map(p => nextFlag(p.id)), ...COLOURS.map(nextOnion), ...AREAS.flatMap(a => [nextArea(a.id), nextLanding(a.id)]), NEXT_GROW, ...COLOURS.map(nextGrow), NEXT_GROW_CHOOSING];
