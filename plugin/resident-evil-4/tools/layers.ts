import type { Triangle } from '../../wind-waker/tools/raster.js';
import { spotId, SPOT_SLOT, SPOT_WIDTH } from '../units.js';
import type { WalkedGround } from './ground.js';
import { canShowTogether, partNames, partsOf } from './parts.js';
import { onTopOf, openStoreys, stackOf, storeyAt, storeyName, type Stack } from './storeys.js';

/*
 * What of a room is one map. Most rooms are. One whose parts lie far apart has a map of each and one
 * of them all (parts.ts), and one with floors over each other a map of each storey (storeys.ts).
 *
 * The disc has no such list, and the plugin's reader has no disc: the reader says which few metres
 * the player is in (`spotId`), and each map lists the ones it is for.
 */

export interface GroundLayer {
    /** empty where the room is one map after all */
    readonly name: string;
    readonly ground: readonly Triangle[];
    /** what its page is fitted to: the storeys of a part share one, so they lie on each other */
    readonly frame: readonly Triangle[];
    /** the spots (`spotId`) where this is the player's map */
    readonly spots: readonly number[];
    /** whether floors were taken off over it */
    readonly isUnder: boolean;
    /** whether it is the map for a player who is in no other's spots */
    readonly isElsewhere: boolean;
    /** whether what stands here is on this map, or on a floor that was taken off it */
    readonly hasPlace: (at: Triangle[number]) => boolean;
}

/* one spot aside at the floor's height, and at its place one down and up to two up */
const ROUND = [[-1, 0, -1], [-1, 0, 0], [-1, 0, 1], [0, 0, -1], [0, 0, 1], [1, 0, -1], [1, 0, 0], [1, 0, 1], [0, -1, 0], [0, 1, 0], [0, 2, 0]] as const;

/**
 * The spots of each map of a part. A spot belongs to the floor in it; where two storeys share one, to
 * the lower, whose map shows both but for what is over his head. The spots right beside, over and
 * under the ground count too: a ladder and a jump leave it.
 */
function spotsOf(stacks: readonly Stack[], maps: number): number[][] {
    interface Claim {
        readonly at: readonly [number, number, number];
        readonly shown: readonly [number, number];
        readonly cost: number;
    }
    const claims = new Map<number, Claim>();
    const claim = (c: Claim): void => {
        const id = spotId(c.at);
        const known = claims.get(id);
        if (!known || c.cost < known.cost || (c.cost === known.cost && c.shown[0] > known.shown[0])) claims.set(id, c);
    };
    for (const stack of stacks) stack.storeys.forEach(({ floors }, nth) => {
        const shown = onTopOf(nth, stack, maps);
        for (const { y } of floors) claim({ at: [stack.x, y, stack.z], shown, cost: 0 });
    });
    for (const { at: [x, y, z], shown } of [...claims.values()]) {
        for (const [dx, dy, dz] of ROUND) {
            claim({ at: [x + dx * SPOT_WIDTH, y + dy * SPOT_SLOT, z + dz * SPOT_WIDTH], shown, cost: Math.abs(dx) + Math.abs(dy) + Math.abs(dz) });
        }
    }
    const all = Array.from({ length: maps }, (): number[] => []);
    for (const [id, { shown: [first, last] }] of claims) for (let map = first; map <= last; map++) all[map]?.push(id);
    return all.map(spots => spots.sort((a, b) => a - b));
}

function nameOf(part: string, storey: string): string {
    if (part === '' || storey === '') return part || storey;
    return `${part}, ${storey.toLowerCase()}`;
}

/** Finds the stack nearest to a place, once for each place: every map of the room asks. */
function nearestOf(stacks: readonly Stack[]): (at: Triangle[number]) => Stack | undefined {
    const known = new Map<string, Stack | undefined>();
    return at => {
        const key = `${at.x},${at.z}`;
        if (known.has(key)) return known.get(key);
        let best: { readonly stack: Stack; readonly far: number } | undefined;
        for (const stack of stacks) {
            const far = Math.hypot(stack.x - at.x, stack.z - at.z);
            if (!best || far < best.far) best = { stack, far };
        }
        known.set(key, best?.stack);
        return best?.stack;
    };
}

/* the room whole, for when he is on none of its parts: on his way from one to another */
const WHOLE = { name: 'Whole place', spots: [], isUnder: false, isElsewhere: true, hasPlace: () => true } as const;

/** The maps of a room that takes more than one, the largest part's first, and the room whole last where its
 * parts can be made out on one page. */
export function layersOf(walked: WalkedGround): GroundLayer[] {
    const stacks = walked.columns.map(stackOf);
    const parts = partsOf(stacks, walked.cell ** 2);
    const names = partNames(parts);
    const nearest = nearestOf(stacks);
    const layers = parts.flatMap((part, p) => {
        const maps = openStoreys(part, walked.cell);
        const mine = new Set(part);
        const groundOn = (map: number): Triangle[] => walked.ground(new Set(part.flatMap(s => s.storeys.filter(t => t.goneFrom > map).flatMap(t => t.floors))));
        const frame = groundOn(0);
        return spotsOf(part, maps).map((spots, map): GroundLayer => ({
            name: nameOf(names[p] ?? '', storeyName(map, maps)),
            ground: map === 0 ? frame : groundOn(map),
            frame,
            spots,
            isUnder: map > 0,
            isElsewhere: false,
            hasPlace: at => {
                const stack = nearest(at);
                return stack !== undefined && mine.has(stack) && (storeyAt(stack, at.y)?.goneFrom ?? 0) > map;
            },
        }));
    });
    if (parts.length === 1 || !canShowTogether(parts)) return layers;
    const whole = walked.ground();
    return [...layers, { ...WHOLE, ground: whole, frame: whole }];
}
