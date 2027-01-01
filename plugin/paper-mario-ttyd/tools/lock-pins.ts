/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the order of the words a padlock is set up with (src/mobj/mobj_lock.c) */
import { guard, type Condition, type MapLandmark } from '@mabelguide/sdk';
import { flagSet } from '../flags.js';
import { KEYED_DOORS, keyOf, openedByStep, whereKeyLies } from '../guide/locked-doors.js';
import { past } from '../guide/story.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { toMap, type Point3 } from '../units.js';
import { foundFlag } from './pins.js';
import { textAt } from './rel.js';
import { callsFrom, isTarget, plainPlace } from './scripts.js';
import { placeOf, type StepRoom } from './step-pins.js';

/* The doors that take a key, each with what opens it, until it is open. */

/** evt_mobj_lock, the main program's: a name, the key, a place, the way it faces, two scripts and a flag. */
export const PUTS_LOCK = 0x800682ac;
const FLAG_AT = 8;

/* a door is marked in the colour of its key, where the key has one.
 * The card names neither the key nor a place: what he hasn't met yet would keep the whole of it back */
const COLOURED = new Map<number, { readonly tint: 'red' | 'blue'; readonly says: string }>([
    [16, { tint: 'red', says: 'A key as red as the door' }],
    [17, { tint: 'blue', says: 'A key as blue as the door' }],
]);

const tenth = (n: number): number => Math.round(n * 10) / 10;

interface Lock {
    readonly world: Point3;
    readonly label: string;
    readonly how: string;
    readonly tint: MapLandmark['tint'];
    readonly opened: Condition | undefined;
    readonly from?: number | undefined;
}

function padlocks({ room, rel, script }: StepRoom): Lock[] {
    const seen = new Set<string>();
    return callsFrom(rel, script).flatMap(({ fn, args }): Lock[] => {
        const name = args[0];
        if (fn.own || fn.at !== PUTS_LOCK || !isTarget(name)) return [];
        const lock = textAt(rel, name.at);
        if (seen.has(lock)) return [];
        seen.add(lock);
        const [at, key, flag] = [plainPlace(args, 2), keyOf(room, lock, args[1]), foundFlag(args[FLAG_AT])];
        guard(at !== undefined, () => `${room} has a lock nothing is known of: ${lock}`);
        const { tint, says } = COLOURED.get(key) ?? { tint: 'yellow', says: 'A key' };
        return [{ world: toMap(room, at), label: 'Locked door', how: `${says} opens it. ${whereKeyLies(room, key)}`, tint, opened: flag === undefined ? openedByStep(room, lock) : flagSet(flag) }];
    });
}

function others(r: StepRoom): Lock[] {
    return KEYED_DOORS.filter(d => d.room === r.room).map(({ spot, label, how, opened, from }) => {
        const world = placeOf(r, spot, { story: opened });
        guard(world !== undefined, () => `${r.room} has nowhere for ${label}`);
        return { world, label, how, tint: 'yellow', opened: past(opened), from };
    });
}

export const lockPins = (r: StepRoom): MapLandmark[] =>
    [...padlocks(r), ...others(r)].map(({ world: [x, y, z], label, how, tint, opened, from }, i): MapLandmark => ({
        id: `lock_${i}`,
        kind: 'poi',
        category: PIN_CATEGORIES.locks,
        label,
        world: [tenth(x), tenth(y), tenth(z)],
        context: how,
        /* what opens it is what the mark is for: told at once, not kept as what lies there is */
        contextRevealWhen: past(0),
        spoilerFree: true,
        ...(from === undefined ? {} : { hiddenWhen: { not: past(from) } }),
        ...(tint ? { tint } : {}),
        ...(opened ? { collectedBy: opened } : {}),
    }));
