import { nextArea, nextCave, nextDown, nextFlag, nextFlower, nextGrow, nextLanding, nextOnion, NEXT_GROW, NEXT_GROW_CHOOSING } from './next-flags.js';
import { CAVE_NEEDS, FLOWER_CAVES, TREASURE_HELPERS } from './guide/next-needs.js';
import { TREASURE_NOTES, type TreasureNotes } from './guide/treasure-notes.js';
import { AREAS, COLOURS, ONION_COLOURS, type Area, type Cave, type Colour, type ShipColour } from './stages.js';

/** How many of each colour he has, outside and at home together. */
export type Pikmin = Readonly<Record<Colour, number>>;

const MOST_OUT = 100;
/* a purple one has the strength, and the weight, of ten */
const PURPLE = 10;
/* fewer than this are soon lost down a cave, and there are no more to be had there */
const A_GROUP = 20;

const inAll = (has: Pikmin): number => COLOURS.reduce((sum, c) => sum + has[c], 0);

/** What a hundred of his own can lift or weigh down. */
export function strength(has: Pikmin): number {
    const purple = Math.min(has.purple, MOST_OUT);
    return purple * PURPLE + Math.min(MOST_OUT - purple, inAll(has) - has.purple);
}

const hasSome = (has: Pikmin, colours: readonly Colour[]): boolean => colours.every(c => has[c] > 0);

/** Whether the Pikmin he has can bring a treasure home. */
export function canFetch({ id, least, only, wet, up }: TreasureNotes, has: Pikmin): boolean {
    if (!hasSome(has, [...(only ? [only] : []), ...(TREASURE_HELPERS[id] ?? [])])) return false;
    if (wet) return has.blue >= least;
    if (up === 'yellow') return has.yellow >= least;
    return strength(has) >= least;
}

/** Whether he can get into a cave, with enough to be of use down there. */
export function canEnter({ id }: Cave, has: Pikmin): boolean {
    const { colours = [], weight = 0, blueOnly = false } = CAVE_NEEDS[id] ?? {};
    return hasSome(has, colours) && strength(has) >= weight && (blueOnly ? has.blue : inAll(has)) >= A_GROUP;
}

export interface Now {
    /** where he is; undefined on the choice of areas */
    readonly area: Area | undefined;
    /** the cave he is down */
    readonly cave: Cave | undefined;
    /** the areas the game lets him choose */
    readonly open: ReadonlySet<string>;
    readonly onions: ReadonlySet<Colour>;
    readonly has: Pikmin;
    readonly onShip: (treasure: string) => boolean;
    /** the treasures found down a cave */
    readonly found: (cave: string) => number;
}

/** What opens the next area, while it is shut: the game's own two. */
const OPENS = [
    { shut: 'awakening-wood', area: 'valley-of-repose', cave: 'emergence-cave' },
    { shut: 'perplexing-pool', area: 'awakening-wood', treasure: 'kit-11' },
] as const;

/* where each Onion waits, and whom it takes to get there */
export const ONION_WAITS: readonly { readonly colour: 'red' | 'yellow' | 'blue'; readonly area: string; readonly needs?: Colour }[] = [
    { colour: 'red', area: 'valley-of-repose' },
    { colour: 'yellow', area: 'perplexing-pool' },
    { colour: 'blue', area: 'awakening-wood', needs: 'yellow' },
];

/** Everything he could go for in an area with the Pikmin he has, the best first. */
function goalsIn(area: Area, { onions, has, open, onShip, found }: Now): string[] {
    const onion = ONION_WAITS.filter(o => o.area === area.id && !onions.has(o.colour) && (!o.needs || has[o.needs] > 0)).map(o => nextOnion(o.colour));
    const treasures = TREASURE_NOTES.filter(t => t.area === area.id && !onShip(t.id) && canFetch(t, has)).map(t => nextFlag(t.id));
    const caves = area.caves.filter(c => found(c.id) < c.treasures && canEnter(c, has)).map(c => nextCave(c.id));
    /* what opens another area comes before the rest */
    const opens = OPENS.filter(o => o.area === area.id && !open.has(o.shut)).map(o => ('cave' in o ? nextCave(o.cave) : nextFlag(o.treasure)));
    const all = [...treasures, ...caves];
    return [...onion, ...all.filter(g => opens.includes(g)), ...all.filter(g => !opens.includes(g))];
}

const openAreas = ({ area, open }: Now): Area[] => AREAS.filter(a => a === area || open.has(a.id));

/** Whether there would be something to go for with plenty of these colours too. */
function helps(now: Now, more: readonly Colour[]): boolean {
    const has = { ...now.has };
    for (const c of more) has[c] = Math.max(has[c], MOST_OUT);
    return openAreas(now).some(a => goalsIn(a, { ...now, has }).length > 0);
}

/* white first, for one trip is enough; its flowers wait behind a bag that takes purple ones, so only once he has been in */
const canPick = ({ found }: Now, colour: ShipColour): boolean => colour === 'purple' || found(FLOWER_CAVES.white.cave) > 0;

/**
 * What more Pikmin would help. Those of an Onion first: of the ones that help by themselves, or else of
 * all, the one he has fewest of. With all of them plentiful and still nothing to go for, it is a colour
 * that only the flowers down a cave make.
 */
function short(now: Now): string {
    const { onions, has, area } = now;
    const own = ONION_COLOURS.filter(c => onions.has(c)).sort((a, b) => has[a] - has[b]);
    /* those he can spare for the flowers: never the ones no Onion grows */
    const spare = ONION_COLOURS.reduce((sum, c) => sum + has[c], 0);
    if (!helps(now, own) && spare >= A_GROUP) {
        const flowers = (['white', 'purple'] as const).filter(c => canPick(now, c));
        const colour = flowers.find(c => helps(now, [...own, c])) ?? (helps(now, [...own, ...flowers]) ? flowers[0] : undefined);
        if (colour) return nextFlower(colour);
    }
    if (!area) return NEXT_GROW_CHOOSING;
    const colour = own.find(c => helps(now, [c])) ?? own[0];
    return colour === undefined ? NEXT_GROW : nextGrow(colour);
}

const isLeft = ({ onShip, found }: Now): boolean => TREASURE_NOTES.some(t => !onShip(t.id)) || AREAS.some(a => a.caves.some(c => found(c.id) < c.treasures));

/** The one flag of NEXT_FLAGS that holds; undefined with every treasure on the ship. It is no plan for the days. */
export function pickNext(now: Now): string | undefined {
    const { area, cave, open } = now;
    if (cave) return nextDown(cave.id);
    if (!isLeft(now)) return undefined;
    const [here] = area ? goalsIn(area, now) : [];
    if (here !== undefined) return here;
    const worth = (a: Area): number => goalsIn(a, now).length;
    const [other] = AREAS.filter(a => a !== area && open.has(a.id) && worth(a) > 0).sort((a, b) => worth(b) - worth(a));
    if (other) return area ? nextArea(other.id) : nextLanding(other.id);
    return short(now);
}

export const NEXT_FLAGS: readonly string[] = [
    ...TREASURE_NOTES.map(t => nextFlag(t.id)),
    ...AREAS.flatMap(a => [nextArea(a.id), nextLanding(a.id), ...a.caves.flatMap(c => [nextCave(c.id), nextDown(c.id)])]),
    ...ONION_COLOURS.flatMap(c => [nextOnion(c), nextGrow(c)]),
    nextFlower('purple'),
    nextFlower('white'),
    NEXT_GROW,
    NEXT_GROW_CHOOSING,
];
