import { isValidAssetOutput, type AssetOutput, type MapLayer } from '@mabelguide/sdk';
import type { Vec3 } from '../cursor.js';
import { VIEW_W } from '../draw.js';
import type { Ground } from '../rooms/ground.js';

/* what the disc's tests of both games ask of a room's ground and of a floor's picture */

/* how far from what is drawn a door may stand: it hangs over its sill */
const DOOR_NEAR = 1.5;
/** A doorway's middle is this near the ground on both its sides, in metres. */
export const SILL = 3;
/* squares of a metre: a gap this wide is one she steps over */
const STEP = 2;

const SIDE = 16384;
const squareOf = (x: number, y: number): number => (Math.floor(x) + SIDE / 2) * SIDE + Math.floor(y) + SIDE / 2;

/** The metre squares a room's ground covers, from above. */
export function squaresOf({ points, corners }: Ground): Set<number> {
    const found = new Set<number>();
    for (let t = 0; t < corners.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map(k => [points[(corners[t + k] ?? 0) * 3] ?? 0, points[(corners[t + k] ?? 0) * 3 + 1] ?? 0] as const);
        if (!a || !b || !c) continue;
        const longest = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1]));
        const n = Math.ceil(longest * 1.5) + 1;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) found.add(squareOf((a[0] * i + b[0] * j + c[0] * (n - i - j)) / n, (a[1] * i + b[1] * j + c[1] * (n - i - j)) / n));
    }
    return found;
}

/** The ground she gets to from a square by steps no longer than STEP. */
function joinedTo(ground: ReadonlySet<number>, from: number): Set<number> {
    const [reached, open] = [new Set([from]), [from]];
    for (const at of open) {
        for (let dx = -STEP - 1; dx <= STEP + 1; dx++) {
            for (let dy = -STEP - 1; dy <= STEP + 1; dy++) {
                const to = at + dx * SIDE + dy;
                if (!ground.has(to) || reached.has(to)) continue;
                reached.add(to);
                open.push(to);
            }
        }
    }
    return reached;
}

export function nearest(ground: ReadonlySet<number>, x: number, y: number): { square: number; off: number } {
    let best = { square: 0, off: Infinity };
    for (const square of ground) {
        const off = Math.hypot(Math.floor(square / SIDE) - SIDE / 2 + 0.5 - x, (square % SIDE) - SIDE / 2 + 0.5 - y);
        if (off < best.off) best = { square, off };
    }
    return best;
}

/** Whether she can walk between all of a room's doorways. */
export function areJoined(ground: ReadonlySet<number>, [first, ...rest]: readonly { readonly square: number }[]): boolean {
    if (!first) return true;
    const reached = joinedTo(ground, first.square);
    return rest.every(s => reached.has(s.square));
}

interface RoomWithDoors {
    readonly index: number;
    readonly name: string;
    readonly objects: readonly { readonly kind: string; readonly at: Vec3 }[];
}

/** The doors of a floor's rooms that stand on nothing its picture shows; throws where the core wouldn't take what was made. */
export function doorsOffPicture(layer: MapLayer, rooms: readonly RoomWithDoors[], outputs: readonly AssetOutput[]): string[] {
    const refused = outputs.filter(o => !isValidAssetOutput(o)).map(o => `${o.kind} ${o.id}`);
    if (refused.length > 0) throw new Error(`the core refuses ${refused.join(', ')}`);
    const map = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
    if (map?.kind !== 'image') throw new Error(`no picture of ${layer.name}`);
    const { width, height, pixels } = map;
    const scale = width / VIEW_W;
    const [a, , c, , e, f] = layer.affine;
    const near = Math.ceil(DOOR_NEAR * a * scale);
    const isDrawn = ([x, , z]: Vec3): boolean => {
        const [u, v] = [Math.round((a * x + c) * scale), Math.round((e * z + f) * scale)];
        for (let py = Math.max(0, v - near); py <= Math.min(height - 1, v + near); py++) for (let px = Math.max(0, u - near); px <= Math.min(width - 1, u + near); px++) if (pixels[(py * width + px) * 4 + 3] !== 0) return true;
        return false;
    };
    return rooms.flatMap(({ index, name, objects }) => (objects.some(o => o.kind === 'door' && !isDrawn(o.at)) ? [`${name} (${index})`] : []));
}
