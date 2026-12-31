/*! Derived from PrimeDecomp/prime (CC0-1.0): what its CMappableObject's kinds are */
import { guard, type Bytes } from '@mabelguide/sdk';
import type { Vec3 } from '../../metroid/cursor.js';
import { parseRoomMap, SHOWN, type RoomSurface } from '../../metroid/room-map.js';

/** CMappableObject's kinds the map draws as a door, by what opens them. */
export type DoorKind = 'any' | 'missile' | 'ice' | 'wave' | 'plasma';
const DOORS: Readonly<Record<number, DoorKind>> = {
    0: 'any',
    1: 'missile',
    2: 'ice',
    3: 'wave',
    4: 'plasma',
    5: 'any',
    6: 'any',
    7: 'ice',
    8: 'ice',
    9: 'wave',
    10: 'wave',
    11: 'plasma',
    12: 'plasma',
    13: 'ice',
    14: 'wave',
    15: 'plasma',
};
const STATIONS: Readonly<Record<number, 'lift' | 'save' | 'missiles'>> = { 33: 'lift', 34: 'save', 37: 'missiles' };

export type MapObject = { readonly kind: 'door'; readonly opens: DoorKind; readonly at: Vec3 } | { readonly kind: 'lift' | 'save' | 'missiles'; readonly at: Vec3 };

export interface RoomMap {
    /** drawn once the world's Map Station is used, not only when visited (kVM_MapStationOrVisit) */
    readonly shownByStation: boolean;
    readonly objects: readonly MapObject[];
    readonly surfaces: readonly RoomSurface[];
}

export function parseMapa(bytes: Bytes): RoomMap {
    const { visibility, objects, surfaces } = parseRoomMap(bytes, false);
    guard(visibility === SHOWN.byStation || visibility === SHOWN.byVisit, () => `a room map shown by rule ${visibility}`);
    return { shownByStation: visibility === SHOWN.byStation, objects: objects.map(o => objectOf(o.type, o.at)).filter(o => o !== undefined), surfaces };
}

/* the arrows that point to a floor above or below aren't a door or a station */
function objectOf(type: number, at: Vec3): MapObject | undefined {
    const opens = DOORS[type];
    if (opens) return { kind: 'door', opens, at };
    const kind = STATIONS[type];
    return kind ? { kind, at } : undefined;
}
