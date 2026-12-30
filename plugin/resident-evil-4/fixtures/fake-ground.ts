import type { Triangle } from '../../wind-waker/tools/raster.js';
import type { CollisionTriangle, Point3 } from '../tools/collision.js';
import { toMap } from '../units.js';

/* Floors and walls for the tests, in the game's units, thousandths of a metre */

export const square = (x0: number, z0: number, x1: number, z1: number, y = 0): CollisionTriangle[] => [
    { kind: 'floor', attributes: 0, points: [[x0, y, z0], [x1, y, z0], [x1, y, z1]] },
    { kind: 'floor', attributes: 0, points: [[x0, y, z0], [x1, y, z1], [x0, y, z1]] },
];
export const wall = (a: readonly [number, number], b: readonly [number, number], foot = 0, top = 3000, attributes = 0): CollisionTriangle[] => [
    { kind: 'wall', attributes, points: [[a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], top, b[1]]] },
    { kind: 'wall', attributes, points: [[a[0], foot, a[1]], [b[0], top, b[1]], [a[0], top, a[1]]] },
];
export const drawnAs = (floors: readonly CollisionTriangle[]): Triangle[] =>
    floors.map(({ points: [a, b, c] }) => {
        const on = (p: Point3) => {
            const [x, y, z] = toMap(p);
            return { x, y, z };
        };
        return [on(a), on(b), on(c)];
    });
