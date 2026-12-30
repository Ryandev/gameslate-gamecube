import type { RgbaImage } from '../../gamecube/bti.js';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import { shownNormal, type Scenery, type SceneTriangle } from '../../wind-waker/tools/scenery.js';
import type { WalkedGround } from './ground.js';

/* What of a room's scenery isn't drawn, and what of it could be ground. */

/* a face turned further from the sky than this is a wall */
const GROUND_UP = 0.3;
/* the game lays wholly black sheets where nothing is meant to be seen */
const BLACK = 4;

function isBlack({ pixels }: RgbaImage): boolean {
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0);
    return sum / ((pixels.length / 4) * 3) < BLACK;
}

/** The room without the black sheets it hides the outside with. */
export function withoutBlack(scenery: Scenery): Scenery {
    const black = new Set([...scenery.textures].filter(([, read]) => isBlack(read().image)).map(([key]) => key));
    /* a shadow is black too, and lies on something */
    return { ...scenery, triangles: scenery.triangles.filter(t => t.transparency === 'translucent' || t.texture === undefined || !black.has(t.texture)) };
}

/* A picture stretched over so much of the room for each of its points (40 cm) is there to be seen from far off. The
 * one under the graveyard's bridge has 41 and more; the furnace's molten floor, 37, is what that room looks like. */
const POINT_MOST = 40;
/* a triangle that shows less of its picture than this (a tenth of a point each way) is one colour, near or far */
const ONE_COLOUR = 0.01;
/* he stands on what is this near his feet */
const ON_FEET = 60;
/* one place in each square of this size tells whether the player walks on something */
const PLACES_APART = 200;

const areaOf = (dx1: number, dy1: number, dx2: number, dy2: number): number => Math.abs(dx1 * dy2 - dx2 * dy1) / 2;

/** How much of the room, each way, a point of a triangle's picture fills. */
function pointSize({ v: [a, b, c] }: SceneTriangle, points: number): number {
    const shown = areaOf(b.u - a.u, b.v - a.v, c.u - a.u, c.v - a.v) * points;
    if (shown < ONE_COLOUR) return 0;
    const faces = [areaOf(b.y - a.y, b.z - a.z, c.y - a.y, c.z - a.z), areaOf(b.z - a.z, b.x - a.x, c.z - a.z, c.x - a.x), areaOf(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y)] as const;
    return Math.sqrt(Math.hypot(faces[0], faces[1], faces[2]) / shown);
}

interface Place {
    readonly x: number;
    readonly z: number;
    readonly heights: readonly number[];
}

function placesOf({ columns }: WalkedGround): Place[] {
    const places = new Map<string, Place>();
    for (const { x, z, floors } of columns) {
        const key = `${Math.floor(x / PLACES_APART)},${Math.floor(z / PLACES_APART)}`;
        if (!places.has(key)) places.set(key, { x, z, heights: floors.map(f => f.y) });
    }
    return [...places.values()];
}

function standsOn({ v: [a, b, c] }: SceneTriangle, { x, z, heights }: Place): boolean {
    if (x < Math.min(a.x, b.x, c.x) || x > Math.max(a.x, b.x, c.x) || z < Math.min(a.z, b.z, c.z) || z > Math.max(a.z, b.z, c.z)) return false;
    const whole = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    const [p, q] = [((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / whole, ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / whole];
    /* an upright one has no inside from above: neither share is a number then */
    if (!(p >= 0 && q >= 0 && p + q <= 1)) return false;
    const y = a.y * p + b.y * q + c.y * (1 - p - q);
    return heights.some(h => Math.abs(h - y) < ON_FEET);
}

/**
 * The room without its backdrop: the hills and the water a few points of a picture stand for, which
 * the game hangs behind a bridge or under a cliff. Two rooms have such a picture for a floor: what the
 * player walks on anywhere stays.
 */
export function withoutBackdrop(scenery: Scenery, walked: WalkedGround): Scenery {
    const isStretched = (t: SceneTriangle): boolean => {
        const image = t.texture === undefined ? undefined : scenery.textures.get(t.texture)?.().image;
        return image !== undefined && pointSize(t, image.width * image.height) > POINT_MOST;
    };
    const stretched = new Set(scenery.triangles.filter(isStretched));
    const places = placesOf(walked);
    const floors = new Set<string | undefined>();
    for (const t of stretched) if (!floors.has(t.texture) && places.some(p => standsOn(t, p))) floors.add(t.texture);
    return { ...scenery, triangles: scenery.triangles.filter(t => !stretched.has(t) || floors.has(t.texture)) };
}

/** What a room draws that could be ground: its upward faces, without its shadows. */
export const drawnGround = (scenery: Scenery): Triangle[] =>
    scenery.triangles.filter(t => t.transparency !== 'translucent' && (shownNormal(t)?.y ?? 0) > GROUND_UP).map(t => t.v);
