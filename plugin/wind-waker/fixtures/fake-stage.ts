import { buildDisc, buildRarc, writer, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';

/*
 * Hand-made Wind Waker stage files for tests: collision (dzb), exit lists (dzr) and room archives,
 * written from the layouts dzb.ts and dzx.ts read, with shapes and names the tests choose. None of
 * it is the game's.
 */

export type P = [number, number, number];

export interface FakeTri {
    /** corners counter-clockwise seen from above for ground ((b − a) × (c − a) points up) */
    points: [P, P, P];
    exitId?: number;
    attribute?: number;
    /** info3 bits (0x04: Link passes through) */
    info3?: number;
    /** info1's ground code (4: a fall that restarts the room) */
    groundCode?: number;
}

/** A square of ground (two triangles) from (x0, z0) to (x1, z1) at height y. */
export function square(x0: number, z0: number, x1: number, z1: number, y = 0, extra: Partial<FakeTri> = {}): FakeTri[] {
    /* (b − a) × (c − a) has y = (c.x − a.x)(b.z − a.z) − (b.x − a.x)(c.z − a.z): up for this order */
    return [
        { points: [[x0, y, z0], [x0, y, z1], [x1, y, z1]], ...extra },
        { points: [[x0, y, z0], [x1, y, z1], [x1, y, z0]], ...extra },
    ];
}

/** A wall triangle (facing sideways), e.g. a doorway's load zone. */
export const wall = (x: number, z: number, exitId: number): FakeTri => ({
    points: [[x, 0, z], [x, 100, z], [x, 0, z + 100]],
    exitId,
});

/** room.dzb: each triangle its own vertices and poly info (exit id in info0, attribute in info1). */
export function buildDzb(tris: readonly FakeTri[]): Uint8Array {
    const vertsAt = 0x34;
    const trisAt = vertsAt + tris.length * 3 * 12;
    const infosAt = trisAt + tris.length * 10;
    const w = writer().u32(tris.length * 3).u32(vertsAt).u32(tris.length).u32(trisAt);
    w.u32(0).u32(0).u32(0).u32(0).u32(0).u32(0).u32(tris.length).u32(infosAt).u32(0);
    for (const t of tris) for (const [x, y, z] of t.points) w.f32(x).f32(y).f32(z);
    tris.forEach((_, i) => w.u16(3 * i).u16(3 * i + 1).u16(3 * i + 2).u16(i).u16(0));
    for (const t of tris) w.u32((t.exitId ?? 0x3f) << 13).u32(((t.groundCode ?? 0) << 21) | ((t.attribute ?? 0) << 16)).u32(0).u32(t.info3 ?? 0);
    return w.done();
}

/** room.dzr with one SCLS chunk (and a chunk before it the reader skips). */
export function buildDzr(exits: ReadonlyArray<{ stage: string; room: number }>): Uint8Array {
    const sclsAt = 4 + 2 * 12;
    const w = writer().u32(2).ascii('RTBL').u32(0).u32(sclsAt).ascii('SCLS').u32(exits.length).u32(sclsAt);
    for (const e of exits) w.ascii(e.stage, 8).u8(0).u8(e.room & 0xff).u8(0).u8(0);
    return w.done();
}

export interface FakeRoom {
    /** left out: a room with no collision file, as a cutscene's backdrop has */
    tris?: readonly FakeTri[];
    exits?: ReadonlyArray<{ stage: string; room: number }>;
}

/** Room<n>.arc, Yaz0-compressed as the disc stores it. */
export function buildRoomArc(room: FakeRoom): Uint8Array {
    const files = new Map<string, Uint8Array>();
    if (room.tris) files.set('dzb/room.dzb', buildDzb(room.tris));
    if (room.exits) files.set('dzr/room.dzr', buildDzr(room.exits));
    return yaz0Literal(buildRarc('room', files));
}

/** A disc image holding these stages' rooms: stage → room number → room. */
export function buildStageDisc(buildId: string, stages: Record<string, Record<number, FakeRoom>>): Uint8Array {
    const files = new Map<string, Uint8Array>();
    for (const [stage, rooms] of Object.entries(stages)) {
        files.set(`res/Stage/${stage}/Stage.arc`, yaz0Literal(buildRarc('stage', new Map([['dzs/stage.dzs', buildDzr([])]]))));
        for (const [n, room] of Object.entries(rooms)) files.set(`res/Stage/${stage}/Room${n}.arc`, buildRoomArc(room));
    }
    return buildDisc(buildId, files);
}
