/*! Derived from doldecomp/sms (CC0-1.0): the collision file (TMapCollisionBase::init's header, TMapCollisionGroup) */
import { Bytes, guard } from '@mabelguide/sdk';
import type { Vec3 } from '../../wind-waker/tools/dzb.js';

/*
 * A stage's collision (`map/map.col`): a vertex count and their place, a group count and theirs.
 * A group is one kind of surface: its kind, how many triangles, and three vertex numbers each,
 * then (where the group has it) a number a triangle, which for a way out says where it leads.
 */

const HEADER_BYTES = 0x10;
const VERTEX_BYTES = 12;
const GROUP_BYTES = 0x18;

export interface ColTriangle {
    readonly a: Vec3;
    readonly b: Vec3;
    readonly c: Vec3;
    readonly kind: number;
    /** the group's own number for this triangle; undefined where the group has none */
    readonly data: number | undefined;
}

export function parseCol(data: Uint8Array): ColTriangle[] {
    const bytes = new Bytes(data);
    guard(data.length >= HEADER_BYTES, 'a collision file with no header');
    const vertices = bytes.readUInt32BE(0);
    const verticesAt = bytes.readUInt32BE(4);
    const groups = bytes.readUInt32BE(8);
    const groupsAt = bytes.readUInt32BE(12);
    guard(verticesAt + vertices * VERTEX_BYTES <= data.length && groupsAt + groups * GROUP_BYTES <= data.length, 'a collision file runs off its end');
    const vertex = (n: number): Vec3 => {
        guard(n < vertices, () => `a collision triangle names vertex ${n} of ${vertices}`);
        const at = verticesAt + n * VERTEX_BYTES;
        return { x: bytes.readFloatBE(at), y: bytes.readFloatBE(at + 4), z: bytes.readFloatBE(at + 8) };
    };
    const out: ColTriangle[] = [];
    for (let g = 0; g < groups; g++) {
        const at = groupsAt + g * GROUP_BYTES;
        const kind = bytes.readUInt16BE(at);
        const count = bytes.readInt16BE(at + 2);
        const indices = bytes.readUInt32BE(at + 8);
        const extra = bytes.readUInt32BE(at + 0x14);
        for (let t = 0; t < count; t++) {
            const corner = (n: number): Vec3 => vertex(bytes.readUInt16BE(indices + (t * 3 + n) * 2));
            out.push({ a: corner(0), b: corner(1), c: corner(2), kind, data: extra ? bytes.readInt16BE(extra + t * 2) : undefined });
        }
    }
    return out;
}
