import { buildDisc, writer } from '../../gamecube/fixtures/fake-disc.js';
import { PARTS } from '../parts.js';
import { AREAS, PIKMIN_US_BUILD } from '../stages.js';

/*
 * Hand-made Pikmin files for tests, written from the layouts the readers in tools/ name: what is in
 * them is made up.
 */

type Writer = ReturnType<typeof writer>;
type Vec = readonly [number, number, number];

const LINE = 32;
const line = (w: Writer): Writer => w.pad(Math.ceil(w.length / LINE) * LINE);
const vec = (w: Writer, v: Vec): Writer => w.f32(v[0]).f32(v[1]).f32(v[2]);
/** Four letters, back to front. */
const id = (w: Writer, name: string): Writer => w.ascii([...name.padEnd(4, '\0')].reverse().join(''));
const long = (w: Writer, text: string): Writer => w.u32(text.length + 1).ascii(text, text.length + 1);
function settings(w: Writer, values: Readonly<Record<string, number>>): Writer {
    for (const [name, value] of Object.entries(values)) w.ascii(name, 3).u8(4).u32(value);
    return w.u32(0xffffffff);
}

export type FakeThing =
    | { readonly item: string; readonly colour?: number }
    | { readonly pellet: string }
    | { readonly creature: number; readonly holds: string }
    | { readonly boss: number; readonly carries: number; readonly colour?: number }
    | { readonly work: string; readonly shape: string; readonly to?: Vec; readonly pushers?: number }
    | { readonly unknown: string };

export interface FakeGenerator {
    readonly name?: string;
    readonly thing: FakeThing;
    readonly at: Vec;
    readonly off?: Vec;
    readonly count?: number;
}

const NOWHERE: Vec = [0, 0, 0];

function thingOf(w: Writer, t: FakeThing): Writer {
    if ('item' in t) return settings(long(id(id(w, 'item'), 'v0.0'), t.item), { p00: t.colour ?? 0 });
    if ('pellet' in t) return settings(id(id(id(w, 'pelt'), 'v0.0'), t.pellet), {});
    if ('creature' in t) return settings(id(id(id(w, 'teki'), '\0\0\0\n').u8(t.creature).u8(0).u8(0), t.holds).raw(new Uint8Array(40)), {});
    if ('boss' in t) return settings(id(id(w, 'boss'), '\0\0\0\x02').u32(((t.carries + 1) << 12) | ((t.colour ?? 0) << 6) | t.boss), {});
    /* a kind the game doesn't know: its name, and nothing after it */
    if ('unknown' in t) return id(w, t.unknown);
    long(long(id(id(w, 'work'), 'v0.3'), t.work), t.shape);
    if (t.to) vec(w, t.to);
    return settings(w, t.pushers === undefined ? {} : { p02: t.pushers });
}

/** Every generator is of the type that makes as many as it says. */
export function buildGen(things: readonly FakeGenerator[]): Uint8Array {
    const w = vec(id(writer(), 'v0.1'), [1, 2, 3]).u32(0).u32(things.length);
    for (const { name = '', thing, at, off = NOWHERE, count = 1 } of things) {
        id(w, name).raw(new Uint8Array(8 + 36));
        thingOf(vec(vec(w, at), off), thing).raw(new Uint8Array(20));
        settings(id(settings(w, {}), 'aton').u32(0), { p00: count });
    }
    return w.done();
}

export function buildLoads(loads: readonly { readonly id: string; readonly least: number; readonly most: number }[]): Uint8Array {
    const w = writer().u32(loads.length);
    for (const l of loads) {
        /* its own name: a size of eight that says nothing of its length */
        w.ascii('p00').u8(8).u32(5).ascii('abcde');
        id(settings(w, { p01: l.least, p02: l.most }), l.id).raw(new Uint8Array(12));
    }
    return w.done();
}

export interface FakeMod {
    /** squares of ground, each two triangles: corner to corner, at a height, of a surface */
    readonly squares?: readonly { readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly y: number; readonly surface?: number; readonly steep?: boolean }[];
    /** a pixel of the one texture, as RGB565 */
    readonly texel?: number;
    /** what the material mixes: the texture, or the colour in its first register */
    readonly mixes?: 'texture' | 'register';
    readonly register?: Vec;
    readonly flags?: number;
    /** makes it the light on water: the texture twice over itself, `times` as fine the second time, all of it added, or with `over` mixed with what is under it as any see-through thing is */
    readonly light?: { readonly times: number; readonly compare?: number; readonly over?: boolean };
    /** the texture's sixteen points, in place of one shade */
    readonly texels?: readonly number[];
    /** moves what hangs on the one part */
    readonly moved?: Vec;
    readonly paths?: readonly (readonly [number, number])[];
}

const PVW = 1;
/* a test that lets everything through, twice; and a source by its alpha, added to what is there */
const ALWAYS_BOTH = 0x00710007;
const ADDED = 0x3141;
const MIXED_OVER = 0x3541;
const COORDS = 8;
const BOTH_SIDES = 2;
const [TEXC, C0, ZERO_C, TEXA, ZERO_A] = [8, 2, 15, 4, 7];

export function buildMod(f: FakeMod = {}): Uint8Array {
    const squares = f.squares ?? [{ from: [-100, -100], to: [100, 100], y: 0 }];
    const w = writer();
    const chunk = (kind: number, fill: (w: Writer) => void): void => {
        const body = writer().u32(kind).u32(0);
        fill(body);
        const bytes = body.done();
        new DataView(bytes.buffer).setUint32(4, bytes.length - 8);
        line(w).raw(bytes);
        line(w);
    };
    const corners = squares.flatMap(({ from: [x, z], to: [X, Z], y }): Vec[] => [[x, y, z], [x, y, Z], [X, y, Z], [X, y, z]]);
    const triangles = squares.flatMap((_, i) => [[0, 1, 2], [0, 2, 3]].map(t => t.map(c => i * 4 + c)));
    chunk(0x10, b => {
        line(b.u32(corners.length));
        for (const c of corners) vec(b, c);
    });
    chunk(0x18, b => {
        line(b.u32(corners.length));
        corners.forEach((_, i) => b.f32(i % 4 > 1 ? 1 : 0).f32(i % 2));
    });
    chunk(0x20, b => {
        line(b.u32(1)).u16(4).u16(4).u32(0).raw(new Uint8Array(20)).u32(32);
        for (let i = 0; i < 16; i++) b.u16(f.texels?.[i] ?? f.texel ?? 0xf800);
    });
    chunk(0x22, b => line(b.u32(1)).u16(0).u16(0).u16(0).raw(new Uint8Array(6)));
    chunk(0x30, b => {
        line(b.u32(1).u32(1));
        const [r, g, blue] = f.register ?? [0, 0, 0];
        for (let i = 0; i < 3; i++) b.u16(r).u16(g).u16(blue).u16(255).raw(new Uint8Array(8)).u32(0).u32(0);
        b.raw(new Uint8Array(16)).u32(f.light ? 2 : 1);
        if (f.light) b.u8(0).u8(1).u8(1).u8(4).u8(0).u8(0).u16(0).raw([15, 15, 15, 8, 0, 0, 0, 0, 0, 0, 0, 0]).raw([7, 7, 7, 4, 0, 0, 0, 0, 0, 0, 0, 0]);
        b.u8(0).u8(0).u8(0).u8(4).u8(0).u8(0).u16(0);
        /* on the light, the second reading lets through only what the first had */
        const mixer = (d: number, zero: number) => (f.light ? b.u8(zero).u8(0).u8(d).u8(zero) : b.u8(zero).u8(zero).u8(zero).u8(d)).u8(0).u8(0).u8(0).u8(0).u8(0).raw([0, 0, 0]);
        mixer(f.mixes === 'register' ? C0 : TEXC, ZERO_C);
        mixer(TEXA, ZERO_A);
        b.u32(f.flags ?? (PVW | 0x100)).u32(0).raw([255, 255, 255, 255]);
        b.u32(0).raw([255, 255, 255, 255]).raw(new Uint8Array(8)).u32(0).u32(0).u32(0).u32(0);
        if (f.light) b.u32(1).u32(f.light.compare ?? ALWAYS_BOTH).u32(0).u32(f.light.over ? MIXED_OVER : ADDED).u32(0).raw(new Uint8Array(12));
        else b.u32(0).u32(0).u32(0).u32(0).u32(0).raw(new Uint8Array(12));
        const scales = f.light ? [1, f.light.times] : [undefined];
        b.u32(scales.length);
        scales.forEach((_, slot) => b.u8(slot).u8(1).u8(4).u8(0));
        b.u32(scales.length);
        for (const scale of scales) {
            b.u32(0).raw(new Uint8Array(8)).u32(scale === undefined ? 0xff : 0).raw(new Uint8Array(8 + 28));
            /* one key of its size, and none of its turn or place */
            if (scale === undefined) b.u32(0);
            else b.u32(1).u32(0).f32(scale).f32(0).f32(0).f32(scale).f32(0).f32(0).f32(1).f32(0).f32(0);
            b.u32(0).u32(0);
        }
    });
    chunk(0x40, b => line(b.u32(1)).u16(0));
    chunk(0x50, b => {
        line(b.u32(1)).u32(0).u32(COORDS).u32(1).u32(1).u16(0).u32(1);
        b.u32(BOTH_SIDES).u32(0).u32(3 + triangles.length * 3 * 6);
        line(b).u8(0x90).u16(triangles.length * 3);
        for (const t of triangles) for (const c of t) b.u16(c).u16(0).u16(c);
    });
    chunk(0x60, b => {
        line(b.u32(1)).u32(0xffffffff).raw(new Uint8Array(32));
        vec(vec(vec(b, [1, 1, 1]), [0, 0, 0]), f.moved ?? [0, 0, 0]).u32(1).u16(0).u16(0);
    });
    chunk(0x100, b => {
        line(line(b.u32(triangles.length).u32(0)));
        triangles.forEach(([i = 0, j = 0, k = 0], t) => {
            const { surface = 0, steep = false } = squares[t >> 1] ?? {};
            vec(b.u32((surface << 29) >>> 0).u32(i).u32(j).u32(k).u32(0).u32(0), [0, steep ? 0.1 : 1, 0]).f32(0);
        });
    });
    chunk(0xffff, () => undefined);
    const paths = f.paths ?? [[-80, -80], [80, 80]];
    return w.ascii(paths.map(([x, z]) => `point {\n pos ${x} 0 ${z}\n width 40\n}\n`).join('')).done();
}

export const FAKE_DAYS = `// made up
new_map
id 0
genfile early.gen 1 3
new_map
id 1
`;

/** What the first of the areas places. */
export const FAKE_THINGS: readonly FakeGenerator[] = [
    { thing: { item: 'ufo' }, at: [0, 0, 0] },
    { thing: { item: 'goal', colour: 1 }, at: [10, 0, 10] },
    { thing: { pellet: 'ust5' }, at: [50, 0, -20] },
];

/** A disc with a small level for each area; `leaves` out the files it names. */
export function pikminDisc(leaves: readonly string[] = []): Uint8Array {
    const files = new Map<string, Uint8Array>([
        ['dataDir/stages/stages.ini', writer().ascii(FAKE_DAYS).done()],
        ['dataDir/parms/pelMgr.bin', buildLoads(PARTS.map((p, i) => ({ id: p.id, least: i + 1, most: (i + 1) * 2 })))],
        ['dataDir/stages/practice/early.gen', buildGen([{ thing: { item: 'bomb' }, at: [20, 0, 20] }])],
    ]);
    for (const a of AREAS) {
        files.set(`dataDir/courses/${a.model}`, buildMod());
        files.set(`dataDir/stages/${a.places}/default.gen`, buildGen(FAKE_THINGS));
    }
    for (const file of leaves) files.delete(file);
    return buildDisc(PIKMIN_US_BUILD, files);
}
