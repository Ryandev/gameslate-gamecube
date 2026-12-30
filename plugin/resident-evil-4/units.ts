type Three = readonly [number, number, number];

/** The game counts in thousandths of a metre; the map, as the repository's other games, in hundredths. */
const PER_MAP_UNIT = 10;

export const toMap = ([x, y, z]: Three): Three => [x / PER_MAP_UNIT, y / PER_MAP_UNIT, z / PER_MAP_UNIT];

/** A spot of the map: 3 m by 3 m, and 2 m high. */
export const SPOT_WIDTH = 300;
export const SPOT_SLOT = 200;
/* a number stands for one spot in 1.5 km each way and 128 m up: more than any room has */
const SPOTS_ACROSS = 512;
const SPOTS_UP = 64;

/** The number of the spot a point on the map's scale is in. */
export function spotId([x, y, z]: Three): number {
    const step = (v: number, size: number, most: number): number => ((Math.floor(v / size) % most) + most) % most;
    return (step(x, SPOT_WIDTH, SPOTS_ACROSS) * SPOTS_ACROSS + step(z, SPOT_WIDTH, SPOTS_ACROSS)) * SPOTS_UP + step(y, SPOT_SLOT, SPOTS_UP);
}
