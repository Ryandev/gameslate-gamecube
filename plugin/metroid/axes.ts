import type { Bytes, Position3D } from '@mabelguide/sdk';
import type { Vec3 } from './cursor.js';

const FULL_TURN_DEG = 360;
/** A transform: 3 × 4 floats, row by row. */
export const TRANSFORM_BYTES = 48;

/**
 * The game's axes to the app's: the game's z is up, so the app's height (y) is the game's z and its
 * z the game's y turned round, which keeps left and right as they are.
 */
export const toMapAxes = (p: Vec3): [number, number, number] => [p[0], p[2], 0 - p[1]];

/** Where Samus stands and which way she faces, by her object's transform. */
export function positionOf(transform: Bytes, room: number): Position3D {
    const at = (row: number, column: number) => transform.readFloatBE((row * 4 + column) * 4);
    const [x, y, z] = toMapAxes([at(0, 3), at(1, 3), at(2, 3)]);
    /* the way she faces is the transform's second column */
    const [fx, , fz] = toMapAxes([at(0, 1), at(1, 1), at(2, 1)]);
    const turn = (Math.atan2(fx, fz) * FULL_TURN_DEG) / (2 * Math.PI);
    return { x, y, z, headingDeg: (turn + FULL_TURN_DEG) % FULL_TURN_DEG, roomId: room };
}
