/*! Derived from zeldaret/tww (CC0-1.0): cBgD_t's layout (c_bg_w.h), the ground test cBgW_CheckBGround, and the poly-info bits dBgS::GetExitId, GetAttributeCodeDirect, GetGroundCode (d_bg_s.cpp), daPy_lk_c::checkFallCode and dBgW::GetPolyLinkThrough read, the plane normal of cM3d_CalcPla, the special exits of dStage_changeSceneExitId, and d_a_bg.cpp's GLOBAL load */
import { Bytes } from '@mabelguide/sdk';

/*
 * A room's collision (`dzb/room.dzb`, cBgD_t): a 0x34-byte header of counts and offsets from the
 * file's start, vertices (three f32), triangles (three vertex indices, a poly-info index and a
 * group, 10 bytes) and poly infos (four u32). The game loads it with no matrix (d_a_bg.cpp sets
 * it GLOBAL), so its vertices are world positions, on the Great Sea too.
 */

const HEADER_BYTES = 0x34;
const VERTEX_BYTES = 12;
const TRI_BYTES = 10;
const INFO_BYTES = 16;

/* the poly info's fields, as dBgS reads them */
const EXIT_SHIFT = 13;
const EXIT_MASK = 0x3f;
const ATTRIBUTE_SHIFT = 16;
const ATTRIBUTE_MASK = 0x1f;
const GROUND_CODE_SHIFT = 21;
const GROUND_CODE_MASK = 0x1f;
/** dBgS::GetGroundCode 4: a floor that restarts the room when Link lands on it (checkFallCode),
 * the bottom of a pit or a volcano's depths. */
export const GROUND_CODE_FALL = 4;
/* dBgW::GetPolyLinkThrough: info3 bit 2, a surface Link passes through (it stops other things) */
const LINK_THROUGH = 0x04;
/** No exit: exit ids 0x3B to 0x3E are the game's own special cases (dStage_changeSceneExitId). */
export const EXIT_NONE = 0x3f;
export const EXIT_SPECIAL_FIRST = 0x3b;

/** dBgS_Attr_e: the surface a triangle is (d_bg_s.h). */
export const ATTRIBUTE = { LAVA: 0x06, VOID: 0x08, WATER: 0x13 } as const;
/** cBgW_CheckBGround: a triangle whose unit normal points up at least this much is ground. */
export const GROUND_MIN_NORMAL_Y = 0.5;

export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

export interface CollisionTri {
    readonly a: Vec3;
    readonly b: Vec3;
    readonly c: Vec3;
    /** the unit normal's y, as cM3d_CalcPla makes it ((b − a) × (c − a)); 0 when degenerate */
    readonly normalY: number;
    readonly exitId: number;
    readonly attribute: number;
    /** what landing on it does (dBgS::GetGroundCode) */
    readonly groundCode: number;
    /** Link passes through it (other things, the camera or a boat, may not) */
    readonly linkThrough: boolean;
}

function vertexAt(bytes: Bytes, at: number): Vec3 {
    const v = { x: bytes.readFloatBE(at), y: bytes.readFloatBE(at + 4), z: bytes.readFloatBE(at + 8) };
    if (![v.x, v.y, v.z].every(Number.isFinite)) throw new Error(`room.dzb: the vertex at ${at} is not a number`);
    return v;
}

/* cM3d_CalcPla: a normal shorter than 0.02 is no plane at all */
const MIN_NORMAL_LENGTH = 0.02;

function normalYOf(a: Vec3, b: Vec3, c: Vec3): number {
    const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    return length < MIN_NORMAL_LENGTH ? 0 : ny / length;
}

function table(bytes: Bytes, headerAt: number, stride: number): { count: number; at: number } {
    const count = bytes.readInt32BE(headerAt);
    const at = bytes.readUInt32BE(headerAt + 4);
    if (count < 0 || at + count * stride > bytes.length) {
        throw new Error(`room.dzb: a table of ${count} at ${at} runs off the file`);
    }
    return { count, at };
}

/** Every triangle of a room's collision, with its surface and exit. */
export function parseDzb(data: Uint8Array): CollisionTri[] {
    const bytes = new Bytes(data);
    if (data.length < HEADER_BYTES) throw new Error('room.dzb is shorter than its header');
    const verts = table(bytes, 0x0, VERTEX_BYTES);
    const tris = table(bytes, 0x8, TRI_BYTES);
    const infos = table(bytes, 0x28, INFO_BYTES);
    const vertex = (i: number): Vec3 => {
        if (i >= verts.count) throw new Error(`room.dzb: a triangle names vertex ${i} of ${verts.count}`);
        return vertexAt(bytes, verts.at + i * VERTEX_BYTES);
    };
    const out: CollisionTri[] = [];
    for (let i = 0; i < tris.count; i++) {
        const t = tris.at + i * TRI_BYTES;
        const [a, b, c] = [0, 2, 4].map(o => vertex(bytes.readUInt16BE(t + o)));
        const info = bytes.readUInt16BE(t + 6);
        if (!a || !b || !c) throw new Error('room.dzb: a triangle without three vertices');
        if (info >= infos.count) throw new Error(`room.dzb: a triangle names poly info ${info} of ${infos.count}`);
        const i0 = bytes.readUInt32BE(infos.at + info * INFO_BYTES);
        const i1 = bytes.readUInt32BE(infos.at + info * INFO_BYTES + 4);
        const i3 = bytes.readUInt32BE(infos.at + info * INFO_BYTES + 12);
        out.push({
            a,
            b,
            c,
            normalY: normalYOf(a, b, c),
            exitId: (i0 >>> EXIT_SHIFT) & EXIT_MASK,
            attribute: (i1 >>> ATTRIBUTE_SHIFT) & ATTRIBUTE_MASK,
            groundCode: (i1 >>> GROUND_CODE_SHIFT) & GROUND_CODE_MASK,
            linkThrough: (i3 & LINK_THROUGH) !== 0,
        });
    }
    return out;
}

/** Ground Link can stand on: facing up as the game tests it, not a void or a fall that drops him
 * out, and not a surface he passes through. */
export const isGround = (t: CollisionTri): boolean =>
    t.normalY >= GROUND_MIN_NORMAL_Y &&
    t.attribute !== ATTRIBUTE.VOID &&
    t.groundCode !== GROUND_CODE_FALL &&
    !t.linkThrough;
