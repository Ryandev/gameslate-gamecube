import { GX_TF } from '../../gamecube/bti.js';
import { buildRarc, writer } from '../../gamecube/fixtures/fake-disc.js';
import type { Rgba } from '../../gamecube/tev.js';
import { buildJ3d, type FakeModel } from '../../gamecube/fixtures/fake-j3d.js';

/* Hand-made stage files for tests, written from the layouts scene.ts, col.ts and object-models.ts read. Every value is made up. */

type Three = readonly [number, number, number];
const text = (w: ReturnType<typeof writer>, s: string) => w.u16(s.length).ascii(s);

/** A node: its type, name and data. */
export function node(type: string, name: string, data: Uint8Array = new Uint8Array()): Uint8Array {
    const body = text(text(writer().u16(0), type).u16(0), name).raw(data).done();
    return writer().u32(body.length + 4).raw(body).done();
}

export const group = (type: string, children: readonly Uint8Array[], before: readonly number[] = []): Uint8Array => {
    const w = writer();
    for (const n of before) w.u32(n);
    w.u32(children.length);
    for (const c of children) w.raw(c);
    return node(type, 'group', w.done());
};

/** What a class adds to an actor's data: a text, or a number. */
export type Extra = string | number;

interface Stand {
    name?: string;
    turn?: Three;
    scale?: Three;
    lights?: number;
}
const NO_TURN: Three = [0, 0, 0];
const OWN_SIZE: Three = [1, 1, 1];

export function actor(type: string, at: Three, extra: readonly Extra[] = [], { name = 'thing', turn = NO_TURN, scale = OWN_SIZE, lights = 0 }: Stand = {}): Uint8Array {
    const w = writer();
    for (const n of [...at, ...turn, ...scale]) w.f32(n);
    text(w, 'character').u32(lights);
    for (let i = 0; i < lights; i++) text(w.u32(i), 'light');
    for (const e of extra) {
        if (typeof e === 'string') text(w, e);
        else w.u32(e >>> 0);
    }
    /* a real actor's data never ends right behind its lights */
    if (extra.length === 0) w.u32(0xffffffff).u32(0xffffffff);
    return node(type, name, w.done());
}

export interface FakeGroup {
    kind: number;
    tris: readonly (readonly [number, number, number])[];
    data?: readonly number[];
}

export function fakeCol(vertices: readonly Three[], groups: readonly FakeGroup[]): Uint8Array {
    const [verticesAt, groupsAt] = [0x10, 0x10 + vertices.length * 12];
    const w = writer().u32(vertices.length).u32(verticesAt).u32(groups.length).u32(groupsAt);
    for (const v of vertices) for (const n of v) w.f32(n);
    let next = groupsAt + groups.length * 0x18;
    const tail = writer();
    for (const g of groups) {
        const indices = next;
        for (const t of g.tris) for (const n of t) tail.u16(n);
        next += g.tris.length * 6;
        const extra = g.data ? next : 0;
        for (const n of g.data ?? []) tail.u16(n & 0xffff);
        next += (g.data?.length ?? 0) * 2;
        w.u16(g.kind).u16(g.tris.length).u32(0).u32(indices).u32(0).u32(0).u32(extra);
    }
    return w.raw(tail.done()).done();
}

/** Two triangles, facing up, from (x0, z0) to (x1, z1) at a height; their numbers count on from `first`. */
export const square = (x0: number, z0: number, x1: number, z1: number, y: number): Three[] => [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]];
export const squareTris = (first: number): [number, number, number][] => [[first, first + 1, first + 2], [first, first + 2, first + 3]];

/** A flat model of one colour. */
export const flatModel = (x0: number, z0: number, x1: number, z1: number, y: number, colour: Rgba): FakeModel => ({
    positions: square(x0, z0, x1, z1, y),
    colours: Array.from({ length: 4 }, () => colour),
    shapes: [{ material: 0, corners: [0, 2, 1, 0, 3, 2] }],
    /* the corner's colour alone (RASC, RASA), drawn from both sides */
    materials: [{ name: 'flat', cull: 0, stages: [{ colorIn: [15, 15, 15, 10], alphaIn: [7, 7, 7, 5] }] }],
});
/** A sheet with one picture on it, all of one grey. */
export const greyModel = (grey: number): FakeModel => ({
    positions: square(0, 0, 10, 10, 0),
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shapes: [{ material: 0, corners: [0, 2, 1, 0, 3, 2] }],
    materials: [{ name: 'grey', cull: 0, maps: [0], texGens: [4], stages: [{ texMap: 0, texCoord: 0, colorIn: [15, 15, 15, 8], alphaIn: [7, 7, 7, 4] }] }],
    textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => grey) }],
});

export interface FakeObject {
    name: string;
    /** its model's file; null: it has none, undefined: one of its own name */
    model?: string | null;
    collision?: string;
}
export interface FakePart {
    name: string;
    model: string;
    flags?: number;
}

const DATA_AT = 0x80380000;
const DATA_BYTES = 0x50000;
const OBJECTS = 0x803c8580;
const PARTS = 0x80389654;
const TEXTS = 0x803c9000;

/** A program with only the two tables of objects in it, where the US disc has them. */
export function fakeDol(objects: readonly FakeObject[], parts: readonly FakePart[] = []): Uint8Array {
    const out = new Uint8Array(0x100 + DATA_BYTES);
    const v = new DataView(out.buffer);
    v.setUint32(0, 0x100);
    v.setUint32(0x48, DATA_AT);
    v.setUint32(0x90, DATA_BYTES);
    const u32 = (at: number, n: number) => v.setUint32(at - DATA_AT + 0x100, n);
    let next = TEXTS;
    const room = (bytes: number): number => {
        const at = next;
        next += (bytes + 3) & ~3;
        return at;
    };
    const words = (s: string): number => {
        const at = room(s.length + 1);
        out.set(new TextEncoder().encode(s), at - DATA_AT + 0x100);
        return at;
    };
    objects.forEach((o, i) => {
        const entry = room(0x40);
        u32(OBJECTS + i * 4, entry);
        u32(entry, words(o.name));
        u32(entry + 4, 1);
        if (o.model !== undefined) {
            const anim = room(8);
            u32(entry + 0x10, anim);
            u32(anim, o.model === null ? 0 : 1);
            if (o.model !== null) {
                const list = room(4);
                u32(anim + 4, list);
                u32(list, words(o.model));
            }
        }
        if (o.collision !== undefined) {
            const [info, list, first] = [room(8), room(4), words(o.collision)];
            u32(entry + 0x18, info);
            u32(info, 0x10000);
            u32(info + 4, list);
            u32(list, first);
        }
    });
    /* the last one has no type */
    u32(OBJECTS + objects.length * 4, room(0x40));
    parts.forEach((p, i) => {
        u32(PARTS + i * 0x44, words(p.name));
        u32(PARTS + i * 0x44 + 0x20, words(p.model));
        u32(PARTS + i * 0x44 + 0x40, p.flags ?? 0);
    });
    return out;
}

export interface FakeStageFiles {
    things: readonly Uint8Array[];
    col: Uint8Array;
    model: FakeModel;
    more?: Readonly<Record<string, Uint8Array>>;
}

/** A stage's archive, its files where the game's are. */
export const stageFiles = ({ things, col, model, more = {} }: FakeStageFiles): Map<string, Uint8Array> =>
    new Map([['map/scene.bin', group('GroupObj', things)], ['map/map.col', col], ['map/map/map.bmd', buildJ3d(model)], ...Object.entries(more)]);
export const stageArchive = (f: FakeStageFiles): Uint8Array => buildRarc('scene', stageFiles(f));

const listOf = (nodes: readonly Uint8Array[]): Uint8Array => {
    const w = writer().u32(nodes.length);
    for (const n of nodes) w.raw(n);
    return w.done();
};
const listNode = (nodes: readonly Uint8Array[]): Uint8Array => node('List', 'list', listOf(nodes));
/** The disc's list of scene files, a stage's names each. */
export const fakeSceneList = (stages: readonly (readonly string[])[]): Uint8Array =>
    listNode([listNode(stages.map(files => listNode(files.map(f => node('Name', 'file', text(writer(), `${f}.arc`).done())))))]);
