import type { Vec3 } from '../cursor.js';
import type { Collision } from './collision.js';
import { call, put, read, scratch } from './wasm.js';

/*
 * The ground of a room Samus can stand on, out of everything in it that would hold her: the top of
 * a column or of the rock round a room holds her too, and nobody gets there. From the places known
 * to be hers (its doors, its pickups) it goes on to whatever is a jump away, up or across, or a fall
 * she would mean to take. Measured on a grid, where one place may have several floors, by the module
 * (tools/wasm/metroid-rooms.as): interpreted, it took a tenth of a second a room and more.
 */
const GRID = 2;
/* Space Jump takes her this far up, and across a gap of this many squares */
const JUMP_UP = 8;
const JUMP_ACROSS = 5;
/* a floor further down than this is there to catch what falls, or is the view */
const FALL = 20;
/* ground is what turns up more than this: about what she walks up without sliding */
const GROUND_UP = 0.5;
/* a door's or a pickup's place is in the air over its floor, by no more than this */
const OVER_FLOOR = 6;
/* two heights nearer than this are one floor */
const SAME_FLOOR = 1;

/** A room's ground: three corners a triangle, by the collision's points. */
export interface Ground {
    readonly points: Float32Array;
    readonly corners: Uint16Array;
}

/* how far off a place the floor by it is looked for, in squares: a shaft's sill lies beside it */
const LOOK = 3;
/* what the module goes by, in its order (reached) */
const RULES = Float64Array.of(GRID, SAME_FLOOR, GROUND_UP, JUMP_UP, JUMP_ACROSS, FALL, OVER_FLOOR, LOOK);

/** The room's ground she gets to from `known`, places in the game's own axes; all of it with none known. */
export function groundOf({ points, corners }: Collision, known: readonly Vec3[]): Ground {
    const kept = scratch(() => {
        const from = Float64Array.from(known.flat());
        const at = call('reached', put(points), put(corners), corners.length, put(from), known.length, put(RULES));
        return read(at, corners.length / 3);
    });
    return { points, corners: corners.filter((_, i) => kept[Math.floor(i / 3)] === 1) };
}

/** The lines round the ground, each point an index: outer ones run one way and holes the other, so a nonzero fill draws it. */
export function edgesOf({ corners }: Ground): number[][] {
    const next = new Map<number, number[]>();
    const sides = new Set<number>();
    const key = (a: number, b: number) => a * 65536 + b;
    for (let t = 0; t < corners.length; t += 3) for (let k = 0; k < 3; k++) sides.add(key(corners[t + k] ?? 0, corners[t + ((k + 1) % 3)] ?? 0));
    for (const side of sides) {
        const [a, b] = [Math.floor(side / 65536), side % 65536];
        if (sides.has(key(b, a))) continue;
        const list = next.get(a);
        if (list) list.push(b);
        else next.set(a, [b]);
    }
    const lines: number[][] = [];
    for (const start of next.keys()) {
        for (let to = next.get(start)?.pop(); to !== undefined; to = next.get(start)?.pop()) {
            const line = [start];
            for (let at: number | undefined = to; at !== undefined && at !== start; at = next.get(at)?.pop()) line.push(at);
            lines.push(line);
        }
    }
    return lines;
}
