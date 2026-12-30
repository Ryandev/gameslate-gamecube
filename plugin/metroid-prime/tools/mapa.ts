/*! Derived from PrimeDecomp/prime (CC0-1.0): the map-area layout as its CMapArea and CMappableObject read it */
import { guard, guardNotNull, type Bytes } from '@mabelguide/sdk';
import { Cursor } from './pak.js';

/*
 * A room as the game's own map screen draws it (MAPA): a header, its doors and stations (80 bytes
 * each), its points, then surfaces, each a normal, a middle and two offsets (its triangles and its
 * outline) from the end of the header.
 */
const MAPA_MAGIC = 0xdeadd00d;
const HEADER_BYTES = 52;
const OBJECT_BYTES = 0x50;
const POINT_BYTES = 12;
const SURFACE_BYTES = 0x20;
const GX_TRIANGLES = 0x90;
const GX_STRIP = 0x98;

export type Vec3 = readonly [number, number, number];
/** Three rows of a rotation and a place. */
export type Affine3 = readonly [Row, Row, Row];
type Row = readonly [number, number, number, number];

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

export interface RoomSurface {
    readonly normal: Vec3;
    readonly triangles: ReadonlyArray<readonly [Vec3, Vec3, Vec3]>;
    readonly outlines: ReadonlyArray<readonly Vec3[]>;
}

export interface RoomMap {
    /** drawn once the world's Map Station is used, not only when visited (kVM_MapStationOrVisit) */
    readonly shownByStation: boolean;
    readonly objects: readonly MapObject[];
    readonly surfaces: readonly RoomSurface[];
}

const VISIBLE_BY_STATION = 1;
const VISIBLE_BY_VISIT = 2;

const readVec = (c: Cursor): Vec3 => [c.f32(), c.f32(), c.f32()];

function pointsFrom(c: Cursor, at: number, count: number): Vec3[] {
    c.at = at;
    return c.list(count, () => readVec(c));
}

export function parseMapa(bytes: Bytes): RoomMap {
    const c = new Cursor(bytes);
    guard(c.u32() === MAPA_MAGIC, 'not a room map (MAPA)');
    c.skip(8);
    const visibility = c.u32();
    guard(visibility === VISIBLE_BY_STATION || visibility === VISIBLE_BY_VISIT, () => `a room map shown by rule ${visibility}`);
    c.skip(24);
    const [objects, points, surfaces] = [c.u32(), c.u32(), c.u32()];
    const pointsAt = HEADER_BYTES + objects * OBJECT_BYTES;
    const surfacesAt = pointsAt + points * POINT_BYTES;
    const vec = () => readVec(c);
    const allPoints = pointsFrom(c, pointsAt, points);
    const indices = (count: number): Vec3[] => {
        const list = Array.from({ length: count }, (_, i) => {
            const point = allPoints[bytes.readUInt8(c.at + i)];
            guardNotNull(point, 'a room map names a point it lacks');
            return point;
        });
        /* lists are padded to 4 bytes */
        c.skip(Math.ceil(count / 4) * 4);
        return list;
    };
    const readSurface = (i: number): RoomSurface => {
        c.at = surfacesAt + i * SURFACE_BYTES;
        const normal = vec();
        c.skip(POINT_BYTES);
        const [trianglesAt, outlinesAt] = [c.u32(), c.u32()];
        c.at = HEADER_BYTES + trianglesAt;
        const triangles = c.list(c.u32(), () => trianglesOf(c.u32(), indices(c.u32()))).flat();
        c.at = HEADER_BYTES + outlinesAt;
        return { normal, triangles, outlines: c.list(c.u32(), () => indices(c.u32())) };
    };
    return {
        shownByStation: visibility === VISIBLE_BY_STATION,
        objects: Array.from({ length: objects }, (_, i) => {
            c.at = HEADER_BYTES + i * OBJECT_BYTES;
            const type = c.u32();
            c.skip(12);
            const [x, y, z] = c.affine();
            return objectOf(type, [x[3], y[3], z[3]]);
        }).filter(o => o !== undefined),
        surfaces: Array.from({ length: surfaces }, (_, i) => readSurface(i)),
    };
}

/* the arrows that point to a floor above or below aren't a door or a station */
function objectOf(type: number, at: Vec3): MapObject | undefined {
    const opens = DOORS[type];
    if (opens) return { kind: 'door', opens, at };
    const kind = STATIONS[type];
    return kind ? { kind, at } : undefined;
}

function trianglesOf(primitive: number, p: readonly Vec3[]): Array<readonly [Vec3, Vec3, Vec3]> {
    guard(primitive === GX_STRIP || primitive === GX_TRIANGLES, () => `a room map draws primitive 0x${primitive.toString(16)}`);
    const step = primitive === GX_STRIP ? 1 : 3;
    const out: Array<readonly [Vec3, Vec3, Vec3]> = [];
    for (let i = 0; i + 2 < p.length; i += step) {
        const [a, b, d] = [p[i], p[i + 1], p[i + 2]];
        if (a && b && d) out.push(primitive === GX_STRIP && i % 2 === 1 ? [b, a, d] : [a, b, d]);
    }
    return out;
}

/** A point of a room in its world. */
export const inWorld = (m: Affine3, p: Vec3): Vec3 => {
    const row = (r: Row) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3];
    return [row(m[0]), row(m[1]), row(m[2])];
};
