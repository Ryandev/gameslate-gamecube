/*! Derived from zeldaret/tww (CC0-1.0): what the wind's fields mean (d_kankyo_wether.cpp) */
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { TWW_OFFSETS as O, TWW_SIZES, TWW_SYMBOLS } from './addresses.js';

/*
 * The wind the game is using now (g_env_light.mWind): the direction the Wind Waker set, or the one
 * a place or a scene sets over it, eased together by dKyw_wind_set. The minimap's own arrow draws
 * the same vector (dMeter_compassMove's dKyw_get_wind_vec).
 */

export interface TwwWind {
    /** mWindVec: where it blows to, +x east and +z south */
    readonly x: number;
    readonly z: number;
    /** mWindPower, 0 to 1 */
    readonly power: number;
}

/** Eight ways round from east, clockwise on the map (+z is south). */
export const WIND_WAYS = [
    'East',
    'South-east',
    'South',
    'South-west',
    'West',
    'North-west',
    'North',
    'North-east',
] as const;
export const NO_WIND = WIND_WAYS.length;
/** The counter's values as the Inventory shows them. */
export const WIND_DISPLAY: Record<string, string> = Object.fromEntries(
    [...WIND_WAYS, 'No wind'].map((way, i) => [String(i), way]),
);

/*
 * The least wind a room's own level sets is 0.3; between two winds it eases by 0.005 a frame at the
 * end. A place can also blow Link straight up, which is no way on the map.
 */
const CALM_POWER = 0.05;

export function readWind(memory: GameMemory): TwwWind | null {
    const at = BigInt(TWW_SYMBOLS.g_env_light + O.wind);
    const wind = memory.read(at, TWW_SIZES.GB_WIND_INFLUENCE);
    if (!wind) return null;
    return {
        x: wind.readFloatBE(O.windVec),
        z: wind.readFloatBE(O.windVec + 8),
        power: wind.readFloatBE(O.windPower),
    };
}

/** Which of the eight ways it blows to over the ground, or NO_WIND. */
export function windWay({ x, z, power }: TwwWind): number {
    if (power * Math.hypot(x, z) < CALM_POWER) return NO_WIND;
    const eighths = Math.round((Math.atan2(z, x) / (2 * Math.PI)) * WIND_WAYS.length);
    return (eighths + WIND_WAYS.length) % WIND_WAYS.length;
}
