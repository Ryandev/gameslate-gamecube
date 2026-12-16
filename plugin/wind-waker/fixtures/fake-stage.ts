import { GX_TF } from '../../gamecube/bti.js';
import { buildDisc, buildRarc, writer, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../../gamecube/fixtures/fake-j3d.js';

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

export interface FakeFloor {
    lowerY: number;
    /** d_map.cpp's numbering: 128 is 1F */
    floorNo: number;
    rooms: number[];
}

/** One entry of an actor chunk (ACTR, TRES, SCOB or a layer's): angles as u16 (x, y, z). */
export interface FakeActorEntry {
    name: string;
    params?: number;
    pos: P;
    angle?: [number, number, number];
}

/** Actor chunks by tag, in the order they're written. */
export type FakeActorChunks = Readonly<Record<string, readonly FakeActorEntry[]>>;

/** A chunk of fixed-size entries, written as given. */
export interface FakeChunk {
    tag: string;
    entries: readonly Uint8Array[];
}

/** A MULT entry: where a room's models stand. */
export const multEntry = (room: number, x: number, z: number, angle: number): Uint8Array =>
    writer().f32(x).f32(z).u16(angle & 0xffff).u8(room).u8(0).done();

/** A light palette (Pale) whose four background models' C0 and K0 are `bg` (r, g, b each). */
export function paleEntry(bg: ReadonlyArray<{ c0: readonly number[]; k0: readonly number[] }>, actor?: { c0: readonly number[]; k0: readonly number[] }): Uint8Array {
    const w = writer().raw(actor ? [...actor.c0, ...actor.k0] : [0, 0, 0, 0, 0, 0]);
    for (let i = 0; i < 4; i++) w.raw(bg[i]?.c0 ?? [0, 0, 0]).raw(bg[i]?.k0 ?? [0, 0, 0]);
    return w.raw([0, 0, 0, 0]).pad(0x2c).done();
}

/** The light chunks for rooms that each take one palette at every time: room r's EnvR names
 * colour set r, whose every slot names palette `palettes[r]`. */
export function lightChunks(palettes: readonly Uint8Array[], roomPalette: readonly number[]): FakeChunk[] {
    return [
        { tag: 'Pale', entries: palettes },
        { tag: 'Colo', entries: roomPalette.map(p => writer().raw([p, p, p, p, p, p, p, p]).f32(0).done()) },
        { tag: 'EnvR', entries: roomPalette.map((_, r) => writer().raw([r, r, r, r, r, r, r, r]).done()) },
    ];
}

/** room.dzr or stage.dzs: an SCLS chunk (and a chunk before it the reader skips), a FLOR chunk
 * when floors are given, a STAG when a stage type is (`rawRooms` writes a floor's 14 room
 * bytes as given), then any `extra` chunks. */
export function buildDzr(
    exits: ReadonlyArray<{ stage: string; room: number }>,
    floors: ReadonlyArray<FakeFloor & { rawRooms?: number[] }> = [],
    stageType?: number,
    actors: FakeActorChunks = {},
    saveTable = 0,
    extra: readonly FakeChunk[] = [],
): Uint8Array {
    const actorChunks = Object.entries(actors);
    const chunks = 2 + (floors.length ? 1 : 0) + (stageType === undefined ? 0 : 1) + actorChunks.length + extra.length;
    const sclsAt = 4 + chunks * 12;
    const florAt = sclsAt + exits.length * 12;
    const stagAt = florAt + floors.length * 0x14;
    let actorsAt = stagAt + (stageType === undefined ? 0 : 0x20);
    const w = writer().u32(chunks).ascii('RTBL').u32(0).u32(sclsAt).ascii('SCLS').u32(exits.length).u32(sclsAt);
    if (floors.length) w.ascii('FLOR').u32(floors.length).u32(florAt);
    if (stageType !== undefined) w.ascii('STAG').u32(1).u32(stagAt);
    for (const [tag, list] of actorChunks) {
        w.ascii(tag).u32(list.length).u32(actorsAt);
        actorsAt += list.length * (tag.startsWith('SCO') ? 0x24 : 0x20);
    }
    let extraAt = actorsAt;
    for (const c of extra) {
        w.ascii(c.tag).u32(c.entries.length).u32(extraAt);
        extraAt += c.entries.reduce((n, e) => n + e.length, 0);
    }
    for (const e of exits) w.ascii(e.stage, 8).u8(0).u8(e.room & 0xff).u8(0).u8(0);
    for (const f of floors) {
        w.f32(f.lowerY).u8(f.floorNo);
        for (let i = 0; i < 14; i++) w.u8((f.rawRooms ?? f.rooms)[i] ?? -1);
        w.u8(0);
    }
    /* the type in the high half of the word at 0x0C, the rest of the 0x20 bytes zero */
    /* the save table in mProp's upper seven bits (byte 0x09) */
    if (stageType !== undefined) w.u32(0).u32(0).u8(0).u8(saveTable << 1).u16(0).u32(stageType << 16).u32(0).u32(0).u32(0).u32(0);
    for (const [tag, list] of actorChunks) {
        for (const a of list) {
            w.ascii(a.name, 8).u32(a.params ?? 0).f32(a.pos[0]).f32(a.pos[1]).f32(a.pos[2]);
            w.u16(a.angle?.[0] ?? 0).u16(a.angle?.[1] ?? 0).u16(a.angle?.[2] ?? 0).u16(0xffff);
            if (tag.startsWith('SCO')) w.u8(10).u8(10).u8(10).u8(0);
        }
    }
    for (const c of extra) for (const e of c.entries) w.raw(e);
    return w.done();
}

/** What a hand-made stage's Stage.arc holds: its floors and type (MISC, 2, unless named), or no
 * stage.dzs, or no archive at all. */
export interface FakeStageInfo {
    floors?: readonly FakeFloor[];
    type?: number;
    /** more stage.dzs chunks: MULT, the light palettes; left out, one palette lights every room */
    chunks?: readonly FakeChunk[];
    without?: 'archive' | 'dzs';
    /** the stage's save table (STAG) */
    saveTable?: number;
    /** actor chunks the stage's own file holds (its chests' TRES) */
    actors?: FakeActorChunks;
}

export interface FakeRoom {
    /** left out: a room with no collision file, as a cutscene's backdrop has */
    tris?: readonly FakeTri[];
    exits?: ReadonlyArray<{ stage: string; room: number }>;
    /** a FLOR of the room's own, which only a sea sector has on the US disc */
    floors?: readonly FakeFloor[];
    actors?: FakeActorChunks;
    /** model files by archive path (`bdl/model.bdl`) */
    models?: ReadonlyMap<string, Uint8Array>;
}

/** Room<n>.arc, Yaz0-compressed as the disc stores it. */
export function buildRoomArc(room: FakeRoom): Uint8Array {
    const files = new Map<string, Uint8Array>();
    if (room.tris) files.set('dzb/room.dzb', buildDzb(room.tris));
    if (room.exits || room.floors || room.actors) files.set('dzr/room.dzr', buildDzr(room.exits ?? [], room.floors, undefined, room.actors));
    for (const [path, data] of room.models ?? []) files.set(path, data);
    return yaz0Literal(buildRarc('room', files));
}

/* a palette for every room number a hand-made stage uses (the sea's go up to 49) */
const LIT_ROOMS = 64;
const EVERY_ROOM_LIT = lightChunks([paleEntry([])], Array.from({ length: LIT_ROOMS }, () => 0));

/** A disc image holding these stages' rooms (stage → room number → room), and what `info` says of
 * their stage archives. */
export function buildStageDisc(
    buildId: string,
    stages: Record<string, Record<number, FakeRoom>>,
    info: Record<string, FakeStageInfo> = {},
): Uint8Array {
    const files = new Map<string, Uint8Array>();
    for (const [stage, rooms] of Object.entries(stages)) {
        const own = info[stage] ?? {};
        const dzs = buildDzr([], own.floors, own.type ?? 2, own.actors, own.saveTable, own.chunks ?? EVERY_ROOM_LIT);
        const arc = new Map(own.without === 'dzs' ? [['dzs/other.dzs', dzs]] : [['dzs/stage.dzs', dzs]]);
        if (own.without !== 'archive') files.set(`res/Stage/${stage}/Stage.arc`, yaz0Literal(buildRarc('stage', arc)));
        for (const [n, room] of Object.entries(rooms)) files.set(`res/Stage/${stage}/Room${n}.arc`, buildRoomArc(room));
    }
    return buildDisc(buildId, files);
}

/* GXTevColorArg and GXTevAlphaArg numbers: a stage passing its texel through */
const TEXC = 8;
const TEXA = 4;
const ZERO = 15;
const A_ZERO = 7;
const GX_TG_TEX0 = 4;

/** A room model: one textured square (grey `grey`), up-facing as GX winds it, at height y. */
export const floorModel = (x0: number, z0: number, x1: number, z1: number, y: number, grey = 255): Uint8Array =>
    buildJ3d({
        positions: [[x0, y, z0], [x1, y, z0], [x0, y, z1], [x1, y, z1]],
        uvs: [[0, 0], [1, 0], [0, 1], [1, 1]],
        shapes: [{ material: 0, corners: [0, 1, 2, 2, 1, 3] }],
        materials: [{ name: 'floor', maps: [0], texGens: [GX_TG_TEX0], stages: [{ texMap: 0, texCoord: 0, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA] }] }],
        textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => grey) }],
    });

/** The middle of a sea room's own square, x and z. */
const squareMiddle = (room: number): [number, number] => [
    -350000 + (((room - 1) % 7) + 0.5) * 100000,
    -350000 + (Math.floor((room - 1) / 7) + 0.5) * 100000,
];

/** A sea room with one doorway (its exit 0) into a stage, somewhere in its own square. */
export const doorwayInto = (room: number, stage: string): FakeRoom => {
    const [x, z] = squareMiddle(room);
    return { tris: [wall(x, z, 0)], exits: [{ stage, room: 0 }] };
};

/** The sea rooms the whole sea's pins need (tools/sea-pins.ts), by room number: a doorway into
 * each Great Fairy's fountain (Outset's into the Fairy Woods, the way to hers) and each Tingle
 * Statue's dungeon but the Tower of the Gods', whose way in is its tower actor, and Two-Eye Reef's
 * one Big Octo. Outset's (44) is the fairy's doorway alone: a test that draws Outset gives its room
 * that doorway too. */
export const SEA_POI_ROOMS: Readonly<Record<number, FakeRoom>> = {
    3: doorwayInto(3, 'Fairy01'),
    19: doorwayInto(19, 'Fairy02'),
    15: doorwayInto(15, 'Fairy03'),
    44: doorwayInto(44, 'A_mori'),
    28: doorwayInto(28, 'Fairy05'),
    39: doorwayInto(39, 'Fairy06'),
    46: { actors: { ACTR: [{ name: 'Daiocta', pos: [0, 0, 400000 - 50000] }] } },
    13: doorwayInto(13, 'Adanmae'),
    41: doorwayInto(41, 'Omori'),
    26: { actors: { ACTR: [{ name: 'X_tower', pos: [squareMiddle(26)[0], 0, squareMiddle(26)[1]] }] } },
    45: doorwayInto(45, 'Edaichi'),
    4: doorwayInto(4, 'Ekaze'),
};
