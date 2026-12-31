/*
 * The game shows its rooms as a stage, seen from the front and a little above, so its Map does too:
 * from straight above a room is a strip of floor and a row of roofs. Every place, the player's, a
 * pin's and the picture's, is turned the same way, so they lie on one another: across the page stays
 * across, and down the page is part depth, part height. The height itself is kept beside it.
 */

/** A map is one room, so all of it is this one. */
export const ONLY_ROOM = 0;

export type Point3 = readonly [number, number, number];

/* how far above the room the eye is, in degrees: the front row's roofs clear the floor behind them */
const PITCH = 35;
/* under a dome or an awning, which hides the floor from higher up */
const LOW_PITCH = 12;
const UNDER_A_ROOF: ReadonlySet<string> = new Set(['gon_11', 'las_10', 'las_26', 'las_29']);

const FULL_TURN_DEG = 360;
const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** How much of a step deeper into the room, and of a step up, goes down the page. */
export function lookAt(room: string): { deep: number; up: number } {
    const pitch = radians(UNDER_A_ROOF.has(room) ? LOW_PITCH : PITCH);
    return { deep: Math.sin(pitch), up: -Math.cos(pitch) };
}

/** A place in a room as the Map has it: across, its own height, and down the page. */
export function toMap(room: string, [x, y, z]: Point3): [number, number, number] {
    const { deep, up } = lookAt(room);
    return [x, y, deep * z + up * y];
}

/** The way a player faces, as the game counts it (0 into the room, 90 to the right), on the page. */
export function facingOnMap(room: string, degrees: number): number {
    const [across, into] = [Math.sin(radians(degrees)), Math.cos(radians(degrees))];
    const turned = (Math.atan2(across, into * lookAt(room).deep) * FULL_TURN_DEG) / (2 * Math.PI);
    return (turned + FULL_TURN_DEG) % FULL_TURN_DEG;
}
