import type { Vec3 } from '../cursor.js';
import { CORNER_VALUES, SHEEN, type Paint, type RoomModel } from '../rooms/room-model.js';

/*
 * A sheen: a picture of what a thing mirrors, laid on it by which way each spot faces the eye. A room is
 * drawn without, for its eye is nowhere; a thing's own picture has one.
 */

/* where the corners keep the coordinates of their surface and of their glow */
const SURFACE_AT = 5;
const GLOW_AT = 7;

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Which way a triangle faces, as long as it is large, and always towards the eye. */
function facingOf(a: Vec3, b: Vec3, c: Vec3): Vec3 {
    const [u, w] = [minus(b, a), minus(c, a)];
    const across: Vec3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    return across[2] < 0 ? minus([0, 0, 0], across) : across;
}

/** The model with its sheens laid: a corner faces as the triangles that meet there do together. */
export function withSheen({ corners: given, materials, of }: RoomModel): RoomModel {
    const corners = given.slice();
    const at = (i: number): Vec3 => [corners[i] ?? 0, corners[i + 1] ?? 0, corners[i + 2] ?? 0];
    const spot = (i: number): string => at(i).map(n => n.toFixed(3)).join();
    const facing = new Map<string, Vec3>();
    for (let t = 0; t < of.length; t++) {
        const [a, b, c] = [t * 3 * CORNER_VALUES, (t * 3 + 1) * CORNER_VALUES, (t * 3 + 2) * CORNER_VALUES];
        const side = facingOf(at(a), at(b), at(c));
        for (const i of [a, b, c]) facing.set(spot(i), plus(facing.get(spot(i)) ?? [0, 0, 0], side));
    }
    const lay = (paint: Paint | undefined, t: number, where: number) => {
        if (paint?.coordinates !== SHEEN) return;
        for (let i = t * 3 * CORNER_VALUES; i < (t + 1) * 3 * CORNER_VALUES; i += CORNER_VALUES) {
            const [x, y, z] = facing.get(spot(i)) ?? [0, 0, 1];
            const length = Math.hypot(x, y, z) || 1;
            corners[i + where] = (1 + x / length) / 2;
            corners[i + where + 1] = (1 - y / length) / 2;
        }
    };
    of.forEach((material, t) => {
        lay(materials[material]?.surface, t, SURFACE_AT);
        lay(materials[material]?.glow, t, GLOW_AT);
    });
    return { corners, materials, of };
}
