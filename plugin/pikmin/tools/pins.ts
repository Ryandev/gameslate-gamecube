/*! Derived from projectPiki/pikmin (CC0-1.0): which of its files a day loads (GameCoreSection's generators), when an onion stands where (GenObjectItem::birth), and what each wall and bridge is (its ObjTypes, WorkObjectMgr's names) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { COLOUR_NAMES, colourAt, DAY_COUNTER, hasBeen, hasMet, hasOnion, onionPin, waitingOnionPin, workFlag } from '../flags.js';
import { hasPart, movedPin, PARTS, partMoved, partSeen, UNSEEN_PART, unseenPin } from '../parts.js';
import { CREATURES } from '../creatures.js';
import { creatureTitle, type CreatureId } from '../guide/creature-notes.js';
import { SURPRISES } from '../met.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import type { Area } from '../stages.js';
import type { Generator } from './gen.js';
import type { Load } from './tables.js';

/*
 * An area's pins, from what the game places there. Its files are for every day, for the first
 * visit, or for some days only.
 */

export interface PlacedOn {
    readonly things: readonly Generator[];
    /** the days it counts for, the first being 0; undefined for all of them */
    readonly days: readonly [number, number] | undefined;
}

type Pin = Pick<MapLandmark, 'id' | 'label' | 'category'> & Partial<MapLandmark>;

/* a colour each, for the Map draws most kinds of pin in one: an Onion has its own, so blue is only the blue one's */
const PART_TINT = 'orange';
const LEFT_TINT = 'grey';
const SHIP_TINT = 'green';
const BOMB_TINT = 'purple';
const TINTS = { blue: 'blue', red: 'red', yellow: 'yellow' } as const;
/* the name of a generator the game uses only while its onion hasn't been found */
const NOT_YET = 'next';

const WALLS: Readonly<Record<string, { readonly label: string; readonly how: string }>> = {
    'sluice soft': { label: 'Soft wall', how: 'Any Pikmin can knock it down.' },
    'sluice hard': { label: 'Hard wall', how: 'Any Pikmin can knock it down; it takes longer than a soft one.' },
    'sluice bomb': { label: 'Stone wall', how: 'Only bomb rocks break it: yellow Pikmin carry them.' },
    'sluice bombhard': { label: 'Thick stone wall', how: 'Only bomb rocks break it, and more of them than a plain stone wall: yellow Pikmin carry them.' },
};
const BUILD = 'Any Pikmin can build it.';
const BRIDGES: Readonly<Record<string, string>> = { 'bridge 4': 'Short bridge', 'bridge 13': 'Long bridge', 'slope up 4': 'Ramp up', 'slope down 4': 'Ramp down' };

function onion(colour: number, name: string): Pin | undefined {
    const which = colourAt(colour);
    if (!which) return undefined;
    const waiting = name === NOT_YET;
    return {
        id: waiting ? waitingOnionPin(which) : onionPin(which),
        label: `${COLOUR_NAMES[which]} Onion`,
        category: PIN_CATEGORIES.onions,
        tint: TINTS[which],
        hiddenWhen: waiting ? hasOnion(which) : { not: hasOnion(which) },
        ...(waiting ? { context: 'It waits here until the captain comes near.' } : {}),
    };
}

/* three pins in one spot, one of them there at a time: a part goes by its name once he has seen it, as in the game */
function part(id: string, loads: readonly Load[], held: boolean, area: Area): Pin[] {
    const known = PARTS.find(p => p.id === id);
    if (!known) return [];
    const load = loads.find(l => l.id === id);
    const context = [
        held ? 'A creature here holds it: beat it first.' : undefined,
        load && `It takes ${load.least} Pikmin to carry it; there is room for ${load.most}.`,
        known.optional ? 'The ship can fly home without it.' : undefined,
    ]
        .filter(l => l !== undefined)
        .join(' ');
    const lies: Pick<Pin, 'category' | 'tint' | 'collectedBy' | 'context'> = { category: PIN_CATEGORIES.parts, tint: PART_TINT, collectedBy: hasPart(id), ...(context ? { context } : {}) };
    return [
        { id: unseenPin(id), label: UNSEEN_PART, ...lies, revealWhen: hasBeen(area.id), hiddenWhen: { any: [partSeen(id), partMoved(id)] } },
        { id, label: known.name, ...lies, revealWhen: partSeen(id), hiddenWhen: { any: [{ not: partSeen(id) }, partMoved(id)] } },
        {
            id: movedPin(id),
            label: 'A ship part lay here',
            category: PIN_CATEGORIES.parts,
            tint: LEFT_TINT,
            hiddenWhen: { not: partMoved(id) },
            context: 'It lies where it was dropped or put down since. While you are in this area the Map shows that spot too.',
        },
    ];
}

/** The big ones, by the numbers an area's file gives them: not all are those the game keeps them by (GenBossID). */
const PLACED_BIG: ReadonlyMap<number, CreatureId> = new Map([
    [0, 'long-legs'],
    [1, 'snagret'],
    [2, 'goolix'],
    [3, 'emperor'],
    [7, 'snagret'],
]);
/** The great egg: what comes out of it is the smoky one. */
const EGG = 21;

export function placedAs(thing: Generator['thing']): CreatureId | undefined {
    if (thing.kind === 'boss') return PLACED_BIG.get(thing.boss);
    if (thing.kind !== 'creature') return undefined;
    return thing.type === EGG ? 'smoky-progg' : CREATURES.get(thing.type);
}

/** One worth a mark of its own, for nobody expects it: "?" until he has met it. Done once the part this very one held is on the ship: others of its kind may hold none. */
function boss({ thing, at }: Generator, area: Area, holds?: string): Pin[] {
    const is = placedAs(thing);
    if (is === undefined || !SURPRISES.some(s => s.id === is)) return [];
    return [
        {
            id: `boss_${is}_${Math.trunc(at[0])}_${Math.trunc(at[2])}`,
            label: creatureTitle(is),
            category: PIN_CATEGORIES.bosses,
            revealWhen: { all: [hasBeen(area.id), hasMet(is)] },
            ...(PARTS.some(p => p.id === holds) && holds !== undefined ? { collectedBy: hasPart(holds) } : {}),
        },
    ];
}

function pinsOf(placed: Generator, area: Area, loads: readonly Load[]): Pin[] {
    const { thing } = placed;
    switch (thing.kind) {
        case 'pellet':
            return part(thing.pellet, loads, false, area);
        case 'creature':
            return [...part(thing.pellet, loads, true, area), ...boss(placed, area, thing.pellet)];
        case 'boss': {
            const held = thing.carries === undefined ? undefined : loads[thing.carries]?.id;
            return [...(held === undefined ? [] : part(held, loads, true, area)), ...boss(placed, area, held)];
        }
        case 'item':
        case 'work':
        case 'other': {
            const pin = fixedPin(placed, area);
            return pin ? [pin] : [];
        }
    }
}

function fixedPin({ thing, name, at }: Generator, area: Area): Pin | undefined {
    const spot = `${Math.trunc(at[0])}_${Math.trunc(at[2])}`;
    const done = (x: number, z: number): Condition => ({ flag: workFlag(area.stage, x, z) });
    switch (thing.kind) {
        case 'item': {
            if (thing.item === 'goal') return onion(thing.colour, name);
            if (thing.item === 'ufo') return { id: 'ship', label: 'The Dolphin', category: PIN_CATEGORIES.onions, tint: SHIP_TINT, context: 'Parts are carried here.' };
            /* the heap they come out of is there too, under them */
            if (thing.item === 'bomb') return { id: `bombs_${spot}`, label: 'Bomb rocks', category: PIN_CATEGORIES.bombs, tint: BOMB_TINT, context: 'Yellow Pikmin can pick them up.' };
            const wall = WALLS[thing.item];
            return wall && { id: `wall_${spot}`, label: wall.label, category: PIN_CATEGORIES.works, collectedBy: done(at[0], at[2]), context: wall.how };
        }
        case 'work': {
            if (thing.to) return { id: `box_${spot}`, label: 'Box to push', category: PIN_CATEGORIES.works, collectedBy: done(thing.to[0], thing.to[2]), context: `It takes ${thing.pushers} Pikmin to push it out of the way.` };
            const bridge = BRIDGES[thing.shape];
            return bridge === undefined ? undefined : { id: `bridge_${spot}`, label: bridge, category: PIN_CATEGORIES.works, collectedBy: done(at[0], at[2]), context: BUILD };
        }
        case 'pellet':
        case 'creature':
        case 'boss':
        case 'other':
            return undefined;
    }
}

/** Gone on the days it doesn't count for; the player's day counts from 1, and with no game running nothing is gone. */
const awayOutside = ([first, last]: readonly [number, number]): Condition => ({ any: [{ counter: DAY_COUNTER, lte: first }, { counter: DAY_COUNTER, gte: last + 2 }] });
const both = (a: Condition | undefined, b: Condition | undefined): Condition | undefined => (a && b ? { any: [a, b] } : (a ?? b));

/** Every pin of an area. */
export function areaPins(area: Area, placed: readonly PlacedOn[], loads: readonly Load[]): MapLandmark[] {
    const pins: MapLandmark[] = [];
    const ids = new Map<string, number>();
    for (const { things, days } of placed)
        for (const [g, pin] of things.flatMap(g => pinsOf(g, area, loads).map(pin => [g, pin] as const))) {
            const hiddenWhen = both(pin.hiddenWhen, days && awayOutside(days));
            /* a spot with bomb rocks on several days has a pin for each */
            const no = ids.get(pin.id) ?? 0;
            ids.set(pin.id, no + 1);
            pins.push({ kind: 'poi', world: [Math.round(g.at[0]), Math.round(g.at[1]), Math.round(g.at[2])], area: area.id, ...pin, id: no ? `${pin.id}_${no}` : pin.id, ...(hiddenWhen ? { hiddenWhen } : {}) });
        }
    return pins;
}
