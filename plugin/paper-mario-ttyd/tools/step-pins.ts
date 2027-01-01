/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the order of the words each function takes (src/mobj/mobj_lock.c, src/event/evt_item.c, src/event/evt_mobj.c) */
import { guard, type MapLandmark } from '@mabelguide/sdk';
import { shape, type Spot } from '../guide/step-spots.js';
import { past } from '../guide/story.js';
import { BOARD_PIN, inHand, jobPinId, storyAt, TROUBLES } from '../guide/troubles.js';
import { stepPinId, STEPS, storyBefore, toldWhen } from '../guide/walkthrough.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { toMap, type Point3 } from '../units.js';
import { castAt, type Then } from './cast.js';
import type { Joint } from './map-file.js';
import { footOf, middleOf, WAY } from './pins.js';
import { textAt, type Rel } from './rel.js';
import { callsFrom, isTarget, plainPlace } from './scripts.js';

/*
 * A mark for each step of the story, found by what step-spots.ts names there. It stands for its step, so the
 * app draws it only while Next is that one. A job's stands for whoever has it, while it is in hand.
 */

/* a lock and an item have the item's number between their name and their place */
const ITEM_FIRST = [0x800682ac, 0x800aa400];

export interface StepRoom {
    readonly room: string;
    readonly rel: Rel;
    readonly script: number;
    /** where the room's own file puts each who may stand in it (cast.ts) */
    readonly file: ReadonlyMap<string, Point3>;
    readonly drawn: readonly Joint[];
    readonly walked: readonly Joint[];
    /** the room's other pins: a way out is one of them already */
    readonly pins: readonly MapLandmark[];
}

/** A name kept in hex, as the disc's files hold it: a byte to a letter. */
export const inBytes = (hex: string): string => hex.replace(/../g, two => String.fromCharCode(parseInt(two, 16)));

function thingAt({ rel, script }: StepRoom, name: string): Point3 | undefined {
    for (const { fn, args } of callsFrom(rel, script)) {
        const at = fn.own ? -1 : args.findIndex(a => isTarget(a) && a.own && textAt(rel, a.at) === name);
        const place = at < 0 ? undefined : plainPlace(args, at + (ITEM_FIRST.includes(fn.at) ? 2 : 1));
        if (place) return place;
    }
    return undefined;
}

function shapeAt({ walked, drawn }: StepRoom, name: string): Point3 | undefined {
    return footOf(walked, name) ?? footOf(drawn, name);
}

/** Where a step is, on the Map. */
export function placeOf(r: StepRoom, spot: Spot, then: Then): Point3 | undefined {
    const here = (at: Point3 | undefined): Point3 | undefined => at && toMap(r.room, at);
    if (spot === 'middle') return here(middleOf(r.walked));
    if ('way' in spot) return r.pins.find(p => p.id.startsWith(WAY) && p.opensPlace === spot.way)?.world;
    if ('who' in spot) return here(castAt(r.rel, r.script, r.file, then).get(inBytes(spot.who)));
    return here('thing' in spot ? thingAt(r, spot.thing) : shapeAt(r, spot.shape));
}

const BOARD_SHAPE = shape('A_i04_keizi');
const TROUBLE_CENTER = 'Trouble Center';
/* when the first jobs are on it */
const BOARD_OPENS = 23;

const tenth = (n: number): number => Math.round(n * 10) / 10;

const marked = (id: string, label: string, [x, y, z]: Point3): MapLandmark => ({ id, kind: 'poi', category: PIN_CATEGORIES.jobs, label, world: [tenth(x), tenth(y), tenth(z)] });

export function stepPins(r: StepRoom): MapLandmark[] {
    return STEPS.flatMap((step): MapLandmark[] => {
        if (step.room !== r.room || step.spot === undefined) return [];
        const id = stepPinId(step);
        const world = placeOf(r, step.spot, { story: storyBefore(step) });
        guard(world !== undefined, () => `${r.room} has nowhere for ${id}`);
        const [x, y, z] = world;
        return [{ id, kind: 'poi', label: step.title, world: [tenth(x), tenth(y), tenth(z)], goal: { locationId: r.room, pinId: id }, revealWhen: toldWhen(step) }];
    });
}

/** Who has the job in hand, in the room they stand in. */
export function jobPins(r: StepRoom): MapLandmark[] {
    const jobs = TROUBLES.filter(t => t.room === r.room).map((t): MapLandmark => {
        const world = placeOf(r, t.client, { story: t.placedAt ?? storyAt(t), job: t.no });
        guard(world !== undefined, () => `${r.room} has nowhere for ${jobPinId(t)}`);
        return { ...marked(jobPinId(t), t.title, world), revealWhen: inHand(t) };
    });
    if (r.room !== BOARD_PIN.locationId) return jobs;
    const board = placeOf(r, BOARD_SHAPE, { story: 0 });
    guard(board !== undefined, 'the Trouble Center has no board');
    return [...jobs, { ...marked(BOARD_PIN.pinId, TROUBLE_CENTER, board), revealWhen: past(BOARD_OPENS) }];
}
