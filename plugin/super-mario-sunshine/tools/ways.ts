/*! Derived from doldecomp/sms (CC0-1.0): what takes Mario to another stage where the scene says no number of it (TSunMgr::perform, TMerrygoround::loadAfter, TMarDirector::fireStreamingMovie, evSetNextStage for the people the disc's scripts name), and how the ground under a manhole is marked (include/Map/MapData.hpp, TManhole::touchPlayer) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { heightAt } from '../../wind-waker/tools/heights.js';
import { shinesHeld, sinceEverySeventh } from '../guide/conditions.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { PLACES, type Place } from '../stages.js';
import type { ColTriangle } from './col.js';
import type { Floor } from './floors.js';
import type { PlacedThing } from './scenery.js';

/*
 * The ways a scene doesn't mark as one: a person who takes Mario somewhere, a carousel, a bottle, a spot in the
 * light. And the ways between the floors of a place: the manholes, the hotel's stairs, the holes in its floors, and
 * the grates under Pianta Village.
 */

const KIND_BITS = 0x3fff;
/* the ground a manhole is over: a jump there goes up through it */
const UNDER_A_MANHOLE = 0x108;
/* a step of the hotel's stairs that has the game show another floor */
const SHOWS_A_FLOOR = 0x202;

/* an islander's name in a scene, as the bytes it is, but for the letter that tells one from another */
const ISLANDER = '\x83\x82\x83\x93\x83e\x82';

interface Lead {
    readonly from: string;
    readonly type: string;
    /** its own name in the scene, or its class's */
    readonly name?: string;
    readonly to: string;
    /** the scenes it leads there in; every scene that has it where not said */
    readonly scenes?: readonly number[];
    readonly context: string;
    readonly revealWhen?: Condition;
}

/* what the plaza needs before the light falls */
const SHINES_FOR_THE_SUN = 20;

const LEADS: readonly Lead[] = [
    { from: 'sirena-beach', type: 'NPCMonteMB', name: `${ISLANDER}\x60`, to: 'hotel-delfino', scenes: [1, 2, 3, 4, 6, 7], context: 'Talk to the hotel’s manager here to be let in.' },
    { from: 'hotel-delfino', type: 'NPCMonteMC', name: `${ISLANDER}\x68`, to: 'casino-delfino', scenes: [2], context: 'Talk to the islander here to be let in.' },
    { from: 'delfino-plaza', type: 'NPCMonteMA', name: `${ISLANDER}\x74`, to: 'airstrip-secret-1', scenes: [2], context: 'Talk to the boatman, who goes there for ten coins.', revealWhen: sinceEverySeventh },
    { from: 'delfino-plaza', type: 'StagePositionInfo', to: 'noki-bay', context: 'Stand in the light, hold Y Button and look straight up at the sun.', revealWhen: shinesHeld(SHINES_FOR_THE_SUN) },
    { from: 'pinna-park', type: 'Merrygoround', to: 'pinna-secret-2', scenes: [3], context: 'Ride an orange Yoshi to the empty place on the carousel.' },
    { from: 'noki-bay', type: 'MapObjBase', name: 'exBottle', to: 'noki-secret-2', context: 'Go up to the islander beside the bottle.' },
];

/* the films that play on the way to another place, by the game's own number */
const FILM_LEADS: Readonly<Record<number, string>> = { 2: 'delfino-plaza', 11: 'corona-arena' };

export type WayPin = Pick<MapLandmark, 'label' | 'category' | 'kind' | 'opensPlace' | 'area'> & { context?: string; revealWhen?: Condition };

/** The pin of a way to a place, named as it is and hidden with it; undefined where it leads back to where one is. */
export function wayPin(to: Place | undefined, from: Place): WayPin | undefined {
    if (!to || to.id === from.id) return undefined;
    return { label: to.name, kind: 'exit', category: PIN_CATEGORIES.ways, opensPlace: to.id, area: to.id };
}

/** Where a thing takes Mario, which the scene itself doesn't say. */
export function leadOf({ node, name, at }: PlacedThing, place: Place, scene: number): WayPin | undefined {
    if (node.type === 'MapObjStartDemo') return wayPin(PLACES.find(p => p.id === FILM_LEADS[at.rest.copy().s32()]), place);
    const lead = LEADS.find(l => l.from === place.id && l.type === node.type && (l.name === undefined || l.name === node.name || l.name === name) && (l.scenes?.includes(scene) ?? true));
    const pin = lead && wayPin(PLACES.find(p => p.id === lead.to), place);
    return pin && lead && { ...pin, context: lead.context, ...(lead.revealWhen ? { revealWhen: lead.revealWhen } : {}) };
}

type Point = readonly [number, number, number];
interface FloorWay {
    readonly id: string;
    readonly label: string;
    /** both ends, the lower first, each with what to do there */
    readonly ends: readonly [{ at: Point; context: string }, { at: Point; context: string }];
}

const middle = ({ a, b, c }: ColTriangle): Point => [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];

function manholes(things: readonly PlacedThing[], shape: readonly ColTriangle[]): FloorWay[] {
    const jumps = shape.filter(t => (t.kind & KIND_BITS) === UNDER_A_MANHOLE);
    return things.filter(t => t.node.type === 'Manhole').flatMap(({ at: { at: [x, y, z] } }, i) => {
        const under = jumps.map(({ a, b, c }) => heightAt([a, b, c], x, z)).find(h => h !== null && h < y);
        return under === undefined || under === null ? [] : [{ id: `manhole_${i}`, label: 'Manhole', ends: [{ at: [x, under, z] as const, context: 'Jump here: Mario goes up through it.' }, { at: [x, y, z] as const, context: 'Ground pound it: Mario drops into the passages below.' }] as const }];
    });
}

/* two steps of one flight lie no further apart */
const A_STEP = 120;

/* each flight of the stairs that lead from one floor to another, by its lowest and its highest step */
function stairs(shape: readonly ColTriangle[]): FloorWay[] {
    const steps = shape.filter(t => (t.kind & KIND_BITS) === SHOWS_A_FLOOR).map(middle).sort((a, b) => a[1] - b[1]);
    const flights: Point[][] = [];
    for (const step of steps) {
        const flight = flights.find(f => f.some(s => Math.hypot(s[0] - step[0], s[1] - step[1]) <= A_STEP));
        if (flight) flight.push(step);
        else flights.push([step]);
    }
    return flights.flatMap((f, i) => {
        const [low, high] = [f[0], f.at(-1)];
        return low && high ? [{ id: `stairs_${i}`, label: 'Stairs', ends: [{ at: low, context: 'The way up.' }, { at: high, context: 'The way down.' }] as const }] : [];
    });
}

const under = (shape: readonly ColTriangle[], [x, y, z]: Point): { readonly y: number; readonly kind: number } | undefined => {
    let best: { y: number; kind: number } | undefined;
    for (const { a, b, c, kind } of shape) {
        const h = heightAt([a, b, c], x, z);
        if (h !== null && h < y && h > (best?.y ?? -Infinity)) best = { y: h, kind: kind & KIND_BITS };
    }
    return best;
};

/* ground that throws Mario up, as the hotel's beds do */
const THROWS = 7;
/* a thing that shuts a hole lies over it */
const OVER_A_HOLE = 400;
/* the stairs have a hole of their own over them */
const BY_THE_STAIRS = 800;
const SHUTS_A_HOLE = /^(PanelBreak|PanelRevolve|GlassBreak)$/;
/* the upper floor's ground, over the mark of the hole */
const OVER_THE_HOLE = 100;
const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[2] - b[2]);

function holeWords(isThrown: boolean, isShut: boolean): readonly [up: string, down: string] {
    const drop = isShut ? 'Ground pound the panel here to drop to the floor below.' : 'A hole in the floor: drop through it.';
    if (isThrown) return ['Jump on the bed here: it throws Mario up through the ceiling.', drop];
    return [isShut ? 'Mario drops in here from the floor above.' : 'There is a hole in the ceiling here: jump up through it.', drop];
}

/** The holes in the hotel's floors: where the game shows the floor above as Mario goes up, and the one below as he falls. */
function floorHoles(things: readonly PlacedThing[], shape: readonly ColTriangle[], known: readonly FloorWay[]): FloorWay[] {
    return things.filter(t => t.node.type === 'WarpArea').flatMap(({ at: { at: area } }, i) => {
        const shut = things.find(t => SHUTS_A_HOLE.test(t.node.type) && apart(t.at.at, area) < OVER_A_HOLE && Math.abs(t.at.at[1] - area[1]) < OVER_A_HOLE);
        const at: Point = shut ? [shut.at.at[0], area[1], shut.at.at[2]] : area;
        if (known.some(w => w.ends.some(e => apart(e.at, at) < BY_THE_STAIRS && Math.abs(e.at[1] - at[1]) < BY_THE_STAIRS))) return [];
        const ground = under(shape, at);
        if (!ground) return [];
        const [up, down] = holeWords(ground.kind === THROWS, shut !== undefined);
        return [{ id: `hole_${i}`, label: 'Hole between floors', ends: [{ at: [at[0], ground.y, at[2]] as const, context: up }, { at: [at[0], at[1] + OVER_THE_HOLE, at[2]] as const, context: down }] as const }];
    });
}

/* a grate that turns lies flat in each hole of the village's ground, and the wires under the village lead to it */
const LIES_FLAT = -90;
const UNDER_THE_GRATE = 100;
/* as far from a grate's middle as the ground round its hole begins, and how high over it that may lie */
const RIM = 400;
const RIM_OVER = 1300;

function grates(things: readonly PlacedThing[], shape: readonly ColTriangle[]): FloorWay[] {
    return things.filter(t => t.node.type === 'FenceRevolve' && Math.round(t.at.turn[0]) === LIES_FLAT).map(({ at: { at: [x, y, z] } }, i) => {
        const over = [[RIM, 0], [-RIM, 0], [0, RIM], [0, -RIM]].reduce((top, [dx = 0, dz = 0]) => Math.max(top, under(shape, [x + dx, y + RIM_OVER, z + dz])?.y ?? y), y);
        return { id: `grate_${i}`, label: 'Hole with a trapdoor', ends: [{ at: [x, y - UNDER_THE_GRATE, z] as const, context: 'Hang here and press B Button: the trapdoor turns and takes Mario up.' }, { at: [x, over, z] as const, context: 'Drop in and ground pound the trapdoor: it turns and takes Mario under the village.' }] as const };
    });
}

const isOn = (f: Floor, [, y]: Point): boolean => y >= f.from && y < f.to;
const rounded = ([x, y, z]: Point): [number, number, number] => [Math.round(x), Math.round(y), Math.round(z)];

/** The ways between a place's floors, each marked on both with the floor a tap opens. */
export function floorWays(place: Place, floors: readonly Floor[], things: readonly PlacedThing[], shape: readonly ColTriangle[]): MapLandmark[] {
    if (floors.length < 2) return [];
    const walked = [...manholes(things, shape), ...stairs(shape)];
    return [...walked, ...floorHoles(things, shape, walked), ...grates(things, shape)].flatMap(({ id, label, ends }) => {
        const [low, high] = ends.map(e => floors.find(f => isOn(f, e.at)));
        if (!low || !high || low === high) return [];
        const mark = (end: 'up' | 'down', { at, context }: FloorWay['ends'][number], to: Floor): MapLandmark => ({ id: `${id}_${end}`, kind: 'exit', label, category: PIN_CATEGORIES.floors, world: rounded(at), context, opensFloor: `${place.id}.${to.id}` });
        return [mark('up', ends[0], high), mark('down', ends[1], low)];
    });
}
