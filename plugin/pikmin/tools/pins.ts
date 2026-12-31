/*! Derived from projectPiki/pikmin (CC0-1.0): which of its files a day loads (GameCoreSection's generators), when an onion stands where (GenObjectItem::birth), and what each wall and bridge is (its ObjTypes, WorkObjectMgr's names) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { COLOUR_NAMES, colourAt, DAY_COUNTER, hasOnion, workFlag } from '../flags.js';
import { hasPart, PARTS } from '../parts.js';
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
        id: waiting ? `${which}-onion-waiting` : `${which}-onion`,
        label: `${COLOUR_NAMES[which]} Onion`,
        category: PIN_CATEGORIES.onions,
        tint: TINTS[which],
        hiddenWhen: waiting ? hasOnion(which) : { not: hasOnion(which) },
        ...(waiting ? { context: 'It waits here until the captain comes near.' } : {}),
    };
}

function part(id: string, loads: readonly Load[], held: boolean): Pin | undefined {
    const known = PARTS.find(p => p.id === id);
    if (!known) return undefined;
    const load = loads.find(l => l.id === id);
    const lines = [
        held ? 'A creature here holds it: beat it first.' : undefined,
        load && `It takes ${load.least} Pikmin to carry it; there is room for ${load.most}.`,
        known.optional ? 'The ship can fly home without it.' : undefined,
    ].filter(l => l !== undefined);
    return { id, label: known.name, category: PIN_CATEGORIES.parts, tint: PART_TINT, collectedBy: hasPart(id), ...(lines.length ? { context: lines.join(' ') } : {}) };
}

function pinOf({ thing, name, at }: Generator, area: Area, loads: readonly Load[]): Pin | undefined {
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
            return part(thing.pellet, loads, false);
        case 'creature':
            return part(thing.pellet, loads, true);
        case 'boss':
            return thing.carries === undefined ? undefined : part(loads[thing.carries]?.id ?? '', loads, true);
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
        for (const g of things) {
            const pin = pinOf(g, area, loads);
            if (!pin) continue;
            const hiddenWhen = both(pin.hiddenWhen, days && awayOutside(days));
            /* a spot with bomb rocks on several days has a pin for each */
            const no = ids.get(pin.id) ?? 0;
            ids.set(pin.id, no + 1);
            pins.push({ kind: 'poi', world: [Math.round(g.at[0]), Math.round(g.at[1]), Math.round(g.at[2])], area: area.id, ...pin, id: no ? `${pin.id}_${no}` : pin.id, ...(hiddenWhen ? { hiddenWhen } : {}) });
        }
    return pins;
}
