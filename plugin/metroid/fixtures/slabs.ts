import type { Collision } from '../rooms/collision.js';
import { CORNER_VALUES, type RoomModel } from '../rooms/room-model.js';

/* flat squares of hand-made ground: from x and y, so wide, so high */
export interface Slab {
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly z: number;
}
export function slabs(...list: readonly Slab[]): Collision {
    const points = list.flatMap(({ x, y, size, z }) => [x, y, z, x + size, y, z, x + size, y + size, z, x, y + size, z]);
    const corners = list.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(c => i * 4 + c));
    return { points: Float32Array.from(points), corners: Uint16Array.from(corners) };
}

/* shapes with no texture are white, so what shows is told by where it is */
export function shapes(...list: readonly Slab[]): RoomModel {
    const { points, corners } = slabs(...list);
    const values = [...corners].flatMap(c => [...points.subarray(c * 3, c * 3 + 3), ...Array.from({ length: CORNER_VALUES - 3 }, () => 0)]);
    return { materials: [{ look: 'solid', light: undefined, surface: undefined, glow: undefined }], corners: Float32Array.from(values), of: new Uint16Array(corners.length / 3) };
}
