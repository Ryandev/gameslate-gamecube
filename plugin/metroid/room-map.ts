/*! Derived from PrimeDecomp/prime (CC0-1.0): the map-area layout as its CMapArea and CMappableObject read it */
import { guard, guardNotNull, type Bytes } from '@mabelguide/sdk';
import { Cursor, type Vec3 } from './cursor.js';

/*
 * A room as the games' own map screens draw it (MAPA): a header, its doors and stations (80 bytes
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

/** When the game's map shows a room (CMapArea's visibility). */
export const SHOWN = { always: 0, byStation: 1, byVisit: 2, never: 3 } as const;

export interface RoomSurface {
    readonly normal: Vec3;
    readonly triangles: ReadonlyArray<readonly [Vec3, Vec3, Vec3]>;
    readonly outlines: ReadonlyArray<readonly Vec3[]>;
}

export interface RoomMapFile {
    readonly flags: number;
    /** one of SHOWN */
    readonly visibility: number;
    /** how far the game's map screen moves the room from where it is, in the game's axes */
    readonly lift: Vec3;
    /** doors, stations and arrows by CMappableObject's kinds, each at its place in the world */
    readonly objects: ReadonlyArray<{ readonly type: number; readonly at: Vec3 }>;
    readonly surfaces: readonly RoomSurface[];
}

const readVec = (c: Cursor): Vec3 => [c.f32(), c.f32(), c.f32()];

function pointsFrom(c: Cursor, at: number, count: number): Vec3[] {
    c.at = at;
    return c.list(count, () => readVec(c));
}

/** A room's map; `lifted` when its header also says how far the map screen moves the room (the second game's). */
export function parseRoomMap(bytes: Bytes, lifted: boolean): RoomMapFile {
    const headerBytes = HEADER_BYTES + (lifted ? POINT_BYTES : 0);
    const c = new Cursor(bytes);
    guard(c.u32() === MAPA_MAGIC, 'not a room map (MAPA)');
    c.skip(4);
    const flags = c.u32();
    const visibility = c.u32();
    guard(visibility <= SHOWN.never, () => `a room map shown by rule ${visibility}`);
    c.skip(24);
    const lift: Vec3 = lifted ? readVec(c) : [0, 0, 0];
    const [objects, points, surfaces] = [c.u32(), c.u32(), c.u32()];
    const pointsAt = headerBytes + objects * OBJECT_BYTES;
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
        c.at = headerBytes + trianglesAt;
        const triangles = c.list(c.u32(), () => trianglesOf(c.u32(), indices(c.u32()))).flat();
        c.at = headerBytes + outlinesAt;
        return { normal, triangles, outlines: c.list(c.u32(), () => indices(c.u32())) };
    };
    return {
        flags,
        visibility,
        lift,
        objects: Array.from({ length: objects }, (_, i) => {
            c.at = headerBytes + i * OBJECT_BYTES;
            const type = c.u32();
            c.skip(12);
            const [x, y, z] = c.affine();
            return { type, at: [x[3], y[3], z[3]] };
        }),
        surfaces: Array.from({ length: surfaces }, (_, i) => readSurface(i)),
    };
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

/** The MAPA of each room, in the world's order. */
export function parseMapw(bytes: Bytes): number[] {
    const c = new Cursor(bytes, 8);
    return c.list(c.u32(), () => c.u32());
}
