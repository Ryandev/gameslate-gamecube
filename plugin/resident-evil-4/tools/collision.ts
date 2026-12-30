/*! Derived from maxutka3006/Godot-RE4GC-Importer (CC0-1.0): re4/Re4Stage.gd, how the collision file is laid out */
import { Bytes, guard } from '@mabelguide/sdk';

/*
 * What stops the player (`SAT`): one file, or a list of them. A file holds its corners, then its
 * triangles in three groups: floors, slopes and walls. A triangle's last word says whom it stops.
 */

const LIST_FLAG = 0x80;
const FILE_MARK = 0xff;
const FIRST_FILE_AT = 4;
const FILE_HEADER_BYTES = 0x14;
const POINT_BYTES = 12;
const TRIANGLE_BYTES = 0x14;
/** The triangle doesn't stop the player, only the others. */
const LETS_PLAYER_THROUGH = 0x00400000;

export type Point3 = readonly [number, number, number];
export type CollisionKind = 'floor' | 'slope' | 'wall';

export interface CollisionTriangle {
    readonly kind: CollisionKind;
    readonly points: readonly [Point3, Point3, Point3];
    readonly attributes: number;
}

export const stopsPlayer = (t: CollisionTriangle): boolean => (t.attributes & LETS_PLAYER_THROUGH) === 0;

function readFile(b: Bytes, at: number): CollisionTriangle[] {
    const [corners, normals, edges] = [b.readUInt16BE(at + 2), b.readUInt16BE(at + 4), b.readUInt16BE(at + 6)];
    const [count, floors, slopes] = [b.readUInt16BE(at + 0xa), b.readUInt16BE(at + 0xc), b.readUInt16BE(at + 0xe)];
    guard(floors + slopes <= count, () => `${floors} floors and ${slopes} slopes in ${count} triangles`);
    const trianglesAt = at + FILE_HEADER_BYTES + (corners + normals + edges) * POINT_BYTES;
    const corner = (i: number): Point3 => {
        guard(i < corners, () => `corner ${i} of ${corners}`);
        const p = at + FILE_HEADER_BYTES + i * POINT_BYTES;
        return [b.readFloatBE(p), b.readFloatBE(p + 4), b.readFloatBE(p + 8)];
    };
    return Array.from({ length: count }, (_, i) => {
        const t = trianglesAt + i * TRIANGLE_BYTES;
        return {
            kind: i < floors ? 'floor' : i < floors + slopes ? 'slope' : 'wall',
            points: [corner(b.readUInt16BE(t)), corner(b.readUInt16BE(t + 2)), corner(b.readUInt16BE(t + 4))],
            attributes: b.readUInt32BE(t + 0x10),
        };
    });
}

/** The room's own triangles. The files after the first are pieces a script puts in and moves. */
export function readCollision(data: Uint8Array): CollisionTriangle[] {
    const b = new Bytes(data);
    const mark = b.readUInt8(0);
    const isList = mark !== FILE_MARK && (mark & LIST_FLAG) !== 0;
    guard(!isList || b.readUInt8(1) > 0, 'a list of no collision files');
    return readFile(b, isList ? b.readUInt32BE(FIRST_FILE_AT) : 0);
}
