/*! Derived from projectPiki/pikmin2 (CC0-1.0): when an Onion stands where (ItemOnyon::Mgr::generatorBirth) and what each gate, bridge and weight is (GateColor, BRIDGETYPE, DFTYPE) */
import { guard, guardNotNull, type MapLandmark } from '@mabelguide/sdk';
import { BIG_ONES } from '../creatures.js';
import { caveCounter, caveFlag, COLOUR_NAMES, hasBeen, hasOnion, readable, seenFlag, sprayFlag, SPRAYS, workFlag } from '../flags.js';
import { bigTitle, bossPin } from '../guide/big-ones.js';
import { BERRY_PLANT, PIN_CATEGORIES } from '../pin-categories.js';
import { COLOURS, type Area } from '../stages.js';
import { GROUND_TREASURES, hasTreasure, treasureId, unknownPin, UNKNOWN_TREASURE, type TreasureList } from '../treasures.js';
import type { Load, Placed, Thing } from './places.js';

type Pin = Pick<MapLandmark, 'id' | 'label' | 'category'> & Partial<MapLandmark>;
export type Loads = Readonly<Record<TreasureList, readonly Load[]>>;

const TREASURE_TINT = 'orange' as const;
const CAVE_TINT = 'purple' as const;
const SHIP_TINT = 'green' as const;
const TINTS = ['blue', 'red', 'yellow'] as const;
const SHIP = 4;

const BRIDGES: Readonly<Record<number, string>> = { 0: 'Short bridge', 1: 'Ramp', 2: 'Long bridge' };

function onion(which: number, landed: boolean): Pin | undefined {
    if (which === SHIP) return { id: 'ship', label: 'The ship', category: PIN_CATEGORIES.onions, tint: SHIP_TINT, context: 'Treasures are carried here.' };
    const colour = COLOURS[which];
    const tint = TINTS[which];
    if (!colour || !tint) return undefined;
    return {
        id: landed ? `${colour}-onion` : `${colour}-onion-waiting`,
        label: `${COLOUR_NAMES[colour]} Onion`,
        category: PIN_CATEGORIES.onions,
        tint,
        hiddenWhen: landed ? { not: hasOnion(colour) } : hasOnion(colour),
        ...(landed ? {} : { context: 'It stands here until a captain finds it.' }),
    };
}

/* no colour is named here that he may not have met (PIKTWO-07): Missions says which, once he has */
const MOST_OUT = 100;
const STRONGER = ` No more than ${MOST_OUT} can be out at once, so it needs stronger ones.`;
const BURIED = { no: '', partly: ' Part of it is in the ground: any Pikmin dig it out.', whole: ' It is wholly in the ground, where most Pikmin walk right over it.' } as const;

/* two pins in one spot, one of them there at a time: the game names a treasure once the ship has it */
function treasure({ list, index }: { readonly list: TreasureList; readonly index: number }, held: boolean, loads: Loads, area: Area): Pin[] {
    const id = treasureId(list, index);
    const known = GROUND_TREASURES.find(t => t.id === id);
    guardNotNull(known, () => `${area.name} has ${id} lying in it, which the pack does not name`);
    const load = loads[list][index];
    guardNotNull(load, () => `nothing says how many carry ${id}`);
    const takes = load.least > MOST_OUT ? `It takes the strength of ${readable(load.least)} to carry it.${STRONGER}` : `It takes ${load.least} Pikmin to carry it${held ? '' : `; there is room for ${load.most}`}.`;
    const context = held ? `A creature here has it: beat it first. ${takes}` : takes + BURIED[load.buried];
    const shared = { category: PIN_CATEGORIES.treasures, tint: TREASURE_TINT, collectedBy: hasTreasure(id), context };
    return [
        { id: unknownPin(id), label: UNKNOWN_TREASURE, ...shared, revealWhen: hasBeen(area.id), hiddenWhen: hasTreasure(id) },
        { id, label: known.name, ...shared, revealWhen: hasTreasure(id), hiddenWhen: { not: hasTreasure(id) } },
    ];
}

/** One of the big ones: "?" until he has met it. Done once the ship has what this very one held; one that held nothing comes back, and is never done. */
function boss({ foe, holds }: Extract<Thing, { kind: 'creature' }>, area: Area): Pin[] {
    const is = BIG_ONES.find(b => b.kind === foe);
    if (!is) return [];
    return [
        {
            id: bossPin(is.id),
            label: bigTitle(is.id),
            category: PIN_CATEGORIES.bosses,
            revealWhen: { all: [hasBeen(area.id), { flag: seenFlag(is.id) }] },
            ...(holds ? { collectedBy: hasTreasure(treasureId(holds.list, holds.index)) } : {}),
        },
    ];
}

/* a clog that lies on a cave's mouth has no mark of its own: a finger could never tell the two apart */
const UNDER_CLOG = ' A clog under water lies on its mouth: once blue Pikmin have knocked it out, the water runs off and the way down is open.';

/* named once he has been down it, as in the game; a clog on it is gone by then */
function caveMouth(code: string, area: Area, clogged: boolean): Pin[] {
    const cave = area.caves.find(c => c.code === code);
    if (!cave) return [];
    const been = { flag: caveFlag(cave.id) };
    const shared = { category: PIN_CATEGORIES.caves, tint: CAVE_TINT, collectedBy: { counter: caveCounter(cave.id), gte: cave.treasures }, context: `${cave.treasures} treasures are down there. The day’s clock stands still meanwhile.` };
    return [
        { id: unknownPin(cave.id), label: 'A cave', ...shared, context: shared.context + (clogged ? UNDER_CLOG : ''), revealWhen: hasBeen(area.id), hiddenWhen: been },
        { id: cave.id, label: cave.name, ...shared, revealWhen: been, hiddenWhen: { not: been } },
    ];
}

function gate(electric: boolean, black: boolean): Pick<Pin, 'label' | 'context'> {
    if (electric) return { label: 'Electric gate', context: 'Only yellow Pikmin can knock it down: it kills the others.' };
    return black ? { label: 'Black gate', context: 'Any Pikmin can knock it down; it takes longer than a white one.' } : { label: 'White gate', context: 'Any Pikmin can knock it down.' };
}

function weight(pikmin: number, seesaw: boolean): Pick<Pin, 'label' | 'context'> {
    return seesaw ? { label: 'Seesaw block', context: 'Pikmin thrown on it push it down, and its other end up.' } : { label: 'Paper bag', context: `The weight of ${pikmin} Pikmin on top flattens it.${pikmin > MOST_OUT ? STRONGER : ''}` };
}

/* which spray they make is told once the ship makes it, as the game does */
const MAKES = { spicy: 'Its berries are red: ten make an ultra-spicy spray.', bitter: 'Its berries are purple: ten make an ultra-bitter spray.', either: 'Its berries are red or purple: ten of a colour make a spray.' } as const;
const berries = (which: keyof typeof MAKES, spot: string): Pin => ({
    id: `plant_${spot}`,
    label: BERRY_PLANT,
    category: PIN_CATEGORIES.berries,
    tint: 'red',
    context: MAKES[which],
    contextRevealWhen: which === 'either' ? { all: SPRAYS.map(s => ({ flag: sprayFlag(s) })) } : { flag: sprayFlag(which) },
});

/* closer than a captain is wide */
const ONE_SPOT = 20;
const isOnOneSpot = (a: Placed, b: Placed): boolean => Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < ONE_SPOT;
const leadsDown = ({ thing }: Placed, area: Area): boolean => thing.kind === 'cave' && area.caves.some(c => c.code === thing.code);

function pinsOf(placed: Placed, area: Area, loads: Loads, all: readonly Placed[]): Pin[] {
    const { thing, at, kept } = placed;
    const here = all.filter(p => p !== placed && isOnOneSpot(p, placed));
    const spot = `${Math.trunc(at[0])}_${Math.trunc(at[2])}`;
    /* a seesaw goes up and down again: nothing of it is kept */
    const work = { category: PIN_CATEGORIES.works, ...(kept ? { collectedBy: { flag: workFlag(area.id, kept) } } : {}) };
    switch (thing.kind) {
        case 'treasure':
            return treasure(thing, false, loads, area);
        case 'creature':
            return [...(thing.holds ? treasure(thing.holds, true, loads, area) : []), ...boss(thing, area)];
        case 'onion': {
            const pin = onion(thing.which, thing.landed);
            return pin ? [pin] : [];
        }
        case 'cave':
            return caveMouth(thing.code, area, here.some(p => p.thing.kind === 'clog'));
        case 'gate':
            return [{ id: `gate_${spot}`, ...work, ...gate(thing.electric, thing.black) }];
        case 'bridge':
            return [{ id: `bridge_${spot}`, label: BRIDGES[thing.shape] ?? 'Bridge', ...work, context: 'Any Pikmin can build it.' }];
        case 'weight':
            return [{ id: `weight_${spot}`, ...work, ...weight(thing.pikmin, thing.seesaw) }];
        case 'plant':
            return [berries(thing.berries, spot)];
        /* the chat is told of them (things.ts); a mark for each would bury the rest */
        case 'mould':
        case 'patch':
            return [];
        case 'clog':
            if (here.some(p => leadsDown(p, area))) return [];
            return [{ id: `clog_${spot}`, label: 'Clog', ...work, context: 'Knocked out, it lets the water run off.' }];
    }
}

/** Every pin of an area. */
export function areaPins(area: Area, placed: readonly Placed[], loads: Loads): MapLandmark[] {
    const pins = placed.flatMap(p => pinsOf(p, area, loads, placed).map((pin): MapLandmark => ({ kind: 'poi', world: [Math.round(p.at[0]), Math.round(p.at[1]), Math.round(p.at[2])], area: area.id, ...pin })));
    guard(new Set(pins.map(p => p.id)).size === pins.length, () => `${area.name} has two pins of one name`);
    return pins;
}
