/*! Derived from PrimeDecomp/echoes (CC0-1.0): a room's lights as its CGameArea and CWorldLight read them, and how CActorLights adds them up */
import { guard } from '@mabelguide/sdk';
import { Cursor, type Vec3 } from '../cursor.js';
import type { Collision } from './collision.js';
import type { RoomFile } from './room-file.js';

/*
 * A room's lamps. Its own walls and floors carry their light in a picture; a thing its script
 * places has none, and the game adds up the lamps that reach it, one line of sight a lamp. The game
 * looks from its middle; here from over its top, the side the Map shows. It throws no shadow itself.
 */
const TWO_SETS = 0xbabedead;
const KIND = { ambient: 0, directional: 1, spot: 3 } as const;
/* what each way of fading divides the light by, a unit of strength, at `far` metres */
const FADES: Readonly<Record<number, (far: number) => number>> = { 0: () => 2, 1: far => 250 * far, 2: far => 25000 * far * far };
const LEAST_STRENGTH = 1e-6;

export interface Lamp {
    readonly kind: number;
    readonly colour: Vec3;
    readonly at: Vec3;
    readonly towards: Vec3;
    readonly strength: number;
    /** a spot's whole angle, in degrees */
    readonly angle: number;
    readonly fade: number;
}

export function readLamps(room: RoomFile): Lamp[] {
    const c = new Cursor(room.section(room.lamps));
    const first = c.u32();
    const vec = (): Vec3 => [c.f32(), c.f32(), c.f32()];
    return c.list(first === TWO_SETS ? c.u32() : first, () => {
        const lamp = { kind: c.u32(), colour: vec(), at: vec(), towards: vec(), strength: Math.max(LEAST_STRENGTH, c.f32()), angle: c.f32() };
        /* two numbers and a yes or no the light itself doesn't use, a byte of it */
        c.skip(4 + 1 + 4);
        const fade = c.u32();
        c.skip(4);
        guard(FADES[fade] !== undefined, () => `a lamp that fades in way ${fade}`);
        return { ...lamp, fade };
    });
}

/** How much of a lamp is left so many metres off. */
const shareAt = (strength: number, fade: number, far: number): number => strength / Math.max(LEAST_STRENGTH, FADES[fade]?.(far) ?? 1);

/** What the lamps throw on a side at a place, facing `side` (one metre long): red, green and blue up to 1. */
export function lightOn(lamps: readonly Lamp[], [x, y, z]: Vec3, side: Vec3): Vec3 {
    const sum: [number, number, number] = [0, 0, 0];
    /* the game keeps the last of these, and no more of it than white */
    const ambient = lamps.filter(l => l.kind === KIND.ambient).at(-1);
    if (ambient) ambient.colour.forEach((c, i) => (sum[i] = Math.min(1, c * ambient.strength)));
    for (const { kind, colour, at, towards, strength, angle, fade } of lamps) {
        if (kind === KIND.ambient) continue;
        const length = Math.hypot(towards[0], towards[1], towards[2]) || 1;
        const [dx, dy, dz] = [at[0] - x, at[1] - y, at[2] - z];
        const far = Math.max(1e-3, Math.hypot(dx, dy, dz));
        const [ox, oy, oz] = side;
        const onto = kind === KIND.directional ? -(towards[0] * ox + towards[1] * oy + towards[2] * oz) / length : (dx * ox + dy * oy + dz * oz) / far;
        if (onto <= 0) continue;
        if (kind === KIND.spot && -(dx * towards[0] + dy * towards[1] + dz * towards[2]) / (far * length) < Math.cos((angle * Math.PI) / 360)) continue;
        const share = kind === KIND.directional ? onto : onto * shareAt(strength, fade, far);
        colour.forEach((c, i) => (sum[i] = (sum[i] ?? 0) + c * share));
    }
    return [Math.min(1, sum[0]), Math.min(1, sum[1]), Math.min(1, sum[2])];
}

/** Whether a straight line between two places meets one of the room's walls or floors. */
function isBlocked({ points, corners }: Collision, from: Vec3, to: Vec3): boolean {
    const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    for (let t = 0; t < corners.length; t += 3) {
        const [a, b, c] = [(corners[t] ?? 0) * 3, (corners[t + 1] ?? 0) * 3, (corners[t + 2] ?? 0) * 3];
        const p = (i: number) => points[i] ?? 0;
        const [ux, uy, uz] = [p(b) - p(a), p(b + 1) - p(a + 1), p(b + 2) - p(a + 2)];
        const [vx, vy, vz] = [p(c) - p(a), p(c + 1) - p(a + 1), p(c + 2) - p(a + 2)];
        const [hx, hy, hz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
        const size = ux * hx + uy * hy + uz * hz;
        if (Math.abs(size) < 1e-9) continue;
        const [sx, sy, sz] = [from[0] - p(a), from[1] - p(a + 1), from[2] - p(a + 2)];
        const u = (sx * hx + sy * hy + sz * hz) / size;
        if (u < 0 || u > 1) continue;
        const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
        const v = (dx * qx + dy * qy + dz * qz) / size;
        const along = (vx * qx + vy * qy + vz * qz) / size;
        if (v >= 0 && u + v <= 1 && along > 0 && along < 1) return true;
    }
    return false;
}

/** The lamps that reach a place past the room's own walls and floors; the brightest there always does, as in the game. */
export function lampsReaching(lamps: readonly Lamp[], room: Collision, place: Vec3): Lamp[] {
    const brightness = ({ kind, colour, at, strength, fade }: Lamp): number => {
        if (kind === KIND.ambient) return 0;
        const far = Math.max(1e-3, Math.hypot(at[0] - place[0], at[1] - place[1], at[2] - place[2]));
        return Math.hypot(colour[0], colour[1], colour[2]) * (kind === KIND.directional ? 1 : shareAt(strength, fade, far));
    };
    const [brightest] = [...lamps].sort((a, b) => brightness(b) - brightness(a));
    return lamps.filter(l => l === brightest || l.kind === KIND.ambient || l.kind === KIND.directional || !isBlocked(room, place, l.at));
}
