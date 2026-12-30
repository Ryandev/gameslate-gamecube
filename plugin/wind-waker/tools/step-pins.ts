import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { missions } from '../guide/missions.js';
import { SIDE_SPOTS } from '../guide/side-spots.js';
import { getStepSpot, spotPinId, stepPinId, UNMARKED_STEPS, wayPinId, type Spot, type StepSpot } from '../guide/step-spots.js';
import { walkthrough } from '../guide/walkthrough.js';
import { chestPinId } from '../pin-ids.js';
import { placeId, TWW_SEA_LOADING } from '../places.js';
import { TWW_SEA_ROOMS } from '../stages.js';
import type { ActorEntry } from './actors.js';
import { doorways, islandMiddle, ON_SEA, sectorSquare, type RoomData, type SeaSector } from './maps.js';

/*
 * The story's pins (TWW-70): each walkthrough step's spot, found on the player's disc by what
 * step-spots.ts names there. A pin stands for its step's goal, so the app draws it only while Next
 * is that step. A step's pin is on its place's map, and on the whole Great Sea at the spot itself or,
 * for a step inside somewhere, at the island it's reached from. A boss with a room of its own is marked in it, and at the
 * door to it in the place before, for the same goal. Where a quest's Show on map goes to
 * a step's spot, a second pin stands there that's no goal, since the Map draws a goal's pin only
 * while Next is it (TWW-71).
 */

export type SearchedRoom = RoomData & { readonly actors: readonly ActorEntry[] };
type World = MapLandmark['world'];

interface StepGoal {
    readonly spot: StepSpot;
    readonly locationId: string;
    /** the pin without where it is */
    readonly pin: Omit<MapLandmark, 'world'>;
}

const GOALS: readonly StepGoal[] = walkthrough.chapters.flatMap(c =>
    c.steps.filter(s => !UNMARKED_STEPS.has(s.id)).map(s => {
        const spot = getStepSpot(s.id);
        const locationId = placeId(spot.place);
        const pinId = stepPinId(s.id);
        const gates = [c.revealWhen, s.revealWhen].filter((g): g is Condition => g !== undefined);
        const pin = {
            id: pinId,
            label: s.title,
            kind: 'poi' as const,
            goal: { locationId, pinId },
            ...(gates.length > 0 ? { revealWhen: { all: gates } } : {}),
        };
        return { spot, locationId, pin };
    }),
);

/** The way to a boss's room, for the same goal as the pin in it. */
const WAYS: readonly StepGoal[] = walkthrough.chapters.flatMap(c =>
    c.steps.flatMap(s => {
        const goal = GOALS.find(g => g.pin.id === stepPinId(s.id));
        const way = goal?.spot.way;
        return goal && way ? [{ spot: { ...way, island: goal.spot.island }, locationId: placeId(way.place), pin: { ...goal.pin, id: wayPinId(s.id) } }] : [];
    }),
);

const STEP_DONE: ReadonlyMap<string, Condition | undefined> = new Map(walkthrough.chapters.flatMap(c => c.steps.map(s => [s.id, s.done] as const)));
const QUEST_PINS: ReadonlySet<string> = new Set(missions.flatMap(m => (m.pins ?? []).map(p => p.pinId)));

/** A goal's pin, and the quest's own beside it when a quest goes there. */
function withQuestPin(pin: MapLandmark, stepPin: string): MapLandmark[] {
    const step = stepPin.slice(stepPinId('').length);
    const spot = spotPinId(step);
    const done = STEP_DONE.get(step);
    if (!QUEST_PINS.has(spot)) return [pin];
    const { goal: _goal, ...plain } = pin;
    return [pin, { ...plain, id: `${spot}${pin.id.slice(stepPin.length)}`, category: 'quest-spots', ...(done ? { collectedBy: done } : {}) }];
}

/** Where the side quests go beyond the story's own spots (TWW-81): no goal's, so drawn whatever Next is. */
const SIDE_GOALS: readonly StepGoal[] = [...SIDE_SPOTS].map(([id, { spot, label, done, revealWhen }]) => ({
    spot,
    locationId: placeId(spot.place),
    pin: { id: spotPinId(id), label, kind: 'poi', category: 'quest-spots', collectedBy: done, ...(revealWhen ? { revealWhen } : {}) },
}));

const round = (n: number): number => Math.round(n * 10) / 10;

const worldOf = (a: ActorEntry): World => [round(a.x), round(a.y), round(a.z)];

/* daObj_Hole_c::getArg: the exit a hole drops Link through, 0xff for none */
const HOLE = 'Pitfall';
const HOLE_EXIT_MASK = 0xff;
/* daTag_Event_c::getEventNo: the event the tag starts, of its stage's list */
const EVENT_TAG = 'TagEv';
const EVENT_NO_SHIFT = 24;

/** Everywhere in a room a spot is. */
function worldsOf(spot: Spot, room: SearchedRoom): World[] {
    /* at the door's sill, where Link stands to go through, so it's on that floor's map */
    if ('door' in spot) {
        const walked = doorways(room, d => d.stage).flatMap((d): World[] => (d.dest.stage === spot.door && (spot.exit === undefined || d.exitId === spot.exit) ? [[d.pin.world[0], round(d.sillY), d.pin.world[2]]] : []));
        const dropped = room.actors.filter(a => a.name === HOLE && room.exits[a.params & HOLE_EXIT_MASK]?.stage === spot.door);
        return [...walked, ...dropped.map(worldOf)];
    }
    if ('event' in spot) return room.actors.filter(a => a.name === EVENT_TAG && a.params >>> EVENT_NO_SHIFT === spot.event).map(worldOf);
    if ('actor' in spot) {
        const at = room.actors.filter(a => a.name === spot.actor && (spot.layers === undefined || (a.layer !== undefined && spot.layers.includes(a.layer))));
        return (spot.every ? at : at.slice(0, 1)).map(worldOf);
    }
    if ('chest' in spot) {
        const [table, no] = spot.chest;
        const chest = room.pins.find(p => p.id === chestPinId(table, no));
        return chest ? [chest.world] : [];
    }
    if ('chartSpots' in spot) return room.pins.filter(p => p.id.startsWith(`chart_${room.room}_${spot.chartSpots}_`)).map(p => p.world);
    const middle = islandMiddle(room);
    return middle ? [middle] : [];
}

/** A step's pins among some rooms: its first spot any of them has, a pin at each place it is there
 * (a door drawn twice is one door), the first under the step's own id. */
function pinsAmong(goal: StepGoal, rooms: readonly SearchedRoom[]): Array<{ room: number; pin: MapLandmark }> {
    for (const spot of goal.spot.find) {
        const found = rooms.flatMap(r => worldsOf(spot, r).map(world => ({ room: r.room, world })));
        const kept = 'chartSpots' in spot || ('actor' in spot && spot.every) ? found : found.slice(0, 1);
        if (kept.length > 0) return kept.map(({ room, world }, i) => ({ room, pin: { ...goal.pin, id: i === 0 ? goal.pin.id : `${goal.pin.id}_${i + 1}`, world } }));
    }
    return [];
}

/** A place's rooms with the pins of the steps there added to the rooms they're in. A spot the disc
 * hasn't leaves its step without a pin on this map; the disc test holds that every step has one. */
export function withStepPins<R extends SearchedRoom>(locationId: string, rooms: readonly R[]): R[] {
    const placed = [...GOALS, ...WAYS].filter(g => g.locationId === locationId).flatMap(g => pinsAmong(g, rooms).map(({ room, pin }) => ({ room, pins: withQuestPin(pin, g.pin.id) })));
    const side = SIDE_GOALS.filter(g => g.locationId === locationId).flatMap(g => pinsAmong(g, rooms).map(({ room, pin }) => ({ room, pins: [pin] })));
    return rooms.map(r => ({ ...r, pins: [...r.pins, ...[...placed, ...side].filter(p => p.room === r.room).flatMap(p => p.pins)] }));
}

/** Where a sector is on the sea: its island's middle, or its square's where it has no ground. */
function sectorSpot(island: string, sectors: readonly SeaSector[]): World {
    const no = TWW_SEA_ROOMS.indexOf(island) + 1;
    const sector = sectors.find(s => s.room.room === no);
    const square = sectorSquare(no);
    return (sector && islandMiddle(sector.room)) ?? [(square.xMin + square.xMax) / 2, 0, (square.zMin + square.zMax) / 2];
}

/** Every step's marks on the whole sea, from sectors that hold their own steps' pins. */
export function seaGoalPins(sectors: readonly SeaSector[]): MapLandmark[] {
    const onSea = new Set(sectors.map(s => s.locationId));
    /* a side quest's spot is on its island's close-up; a sector with no ground has only this map (greatSeaMaps) */
    const side = SIDE_GOALS.flatMap(goal => {
        const own = sectors.flatMap(s => s.room.pins.filter(p => p.id === goal.pin.id));
        return own.length > 0 ? own : [{ ...goal.pin, world: sectorSpot(goal.spot.island, sectors) }];
    });
    const story = GOALS.flatMap(goal => {
        if (goal.locationId === TWW_SEA_LOADING.id) {
            const found = pinsAmong(goal, sectors.map(s => ({ ...s.room, actors: s.actors }))).map(p => p.pin);
            return (found.length > 0 ? found : [{ ...goal.pin, world: sectorSpot(goal.spot.island, sectors) }]).flatMap(p => withQuestPin(p, goal.pin.id));
        }
        /* its own spot's, or its way's where that is on an island */
        const own = sectors.flatMap(s => s.room.pins.filter(p => p.goal?.pinId === goal.pin.id));
        /* a sector's step with no ground and no spot of its own keeps its id: this is its only pin */
        if (own.length > 0) return onSea.has(goal.locationId) ? own.flatMap(p => withQuestPin(p, goal.pin.id)) : own;
        const world = sectorSpot(goal.spot.island, sectors);
        return onSea.has(goal.locationId) ? withQuestPin({ ...goal.pin, world }, goal.pin.id) : [{ ...goal.pin, id: `${goal.pin.id}${ON_SEA}`, world }];
    });
    return [...story, ...side];
}
