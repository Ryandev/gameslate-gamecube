import { parseMesh, meshVertexList } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from '../../gamecube/bti.js';
import { COLOURS } from '../../wind-waker/tools/drawing.js';
import { buildMesh } from '../../wind-waker/tools/mesh.js';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import { GROUND_REACH_PX, RENDER_WIDTH, renderLayer, textureCache } from '../../wind-waker/tools/render.js';
import type { Scenery, SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { withRoomModule } from '../../testing/wasm.js';
import { LIGHT_LEAST, MESH_BYTES_MAX, openPainter, type LayerLook } from './painter.js';

withRoomModule();

/* numbers that look like any, and are the same each time */
function dice(seed: number): (most: number) => number {
    let n = seed;
    return most => {
        n = (Math.imul(n, 1103515245) + 12345) >>> 0;
        return ((n >>> 8) / 2 ** 24) * most;
    };
}

function picture(width: number, height: number, seed: number): RgbaImage {
    const roll = dice(seed);
    return { width, height, pixels: Uint8Array.from({ length: width * height * 4 }, () => Math.floor(roll(256))) };
}

const REPEAT = 1;
const SIZES = [[16, 8], [8, 8], [32, 16]] as const;
const textures: Scenery['textures'] = new Map(SIZES.map(([w, h], i) => [`t${i}`, () => ({ image: picture(w, h, i + 1), wrapS: REPEAT, wrapT: REPEAT })]));

/* a heap of triangles of every kind, some on their sides, some out of the frame */
function heap(count: number, seed: number, reach = 60): SceneTriangle[] {
    const roll = dice(seed);
    return Array.from({ length: count }, (_, i): SceneTriangle => {
        const [x, y, z] = [roll(1100) - 50, roll(180) - 20, roll(1050) - 50];
        const corner = () => ({ x: x + roll(reach), y: y + roll(reach / 3), z: z + roll(reach), u: roll(1) - 0.5, v: roll(1) - 0.5, r: 200, g: 90 + (i % 100), b: 255, a: i % 3 === 2 ? roll(255) : 255 });
        return { v: [corner(), corner(), corner()], texture: i % 7 === 0 ? undefined : `t${i % 3}`, transparency: (['opaque', 'cutout', 'translucent'] as const)[i % 3] ?? 'opaque', cull: i % 2 };
    });
}

const at = (x: number, y: number, z: number) => ({ x, y, z });
const ground: Triangle[] = [[at(100, 0, 100), at(100, 0, 800), at(900, 40, 100)], [at(300, 60, 300), at(320, 60, 700), at(800, 60, 300)]];
const frame = { affine: [1, 0, 0, 0, 1, 0], viewBox: [1000, 950] } as const;
/* as the other painter has it for a floor of a dungeon */
const look: LayerLook = { ...frame, band: [-1000, 1000], ground, beside: { reach: (GROUND_REACH_PX * 1000) / RENDER_WIDTH, floor: COLOURS.floor } };

function furthest(a: Uint8Array, b: Uint8Array): number {
    expect(a.length).toBe(b.length);
    return a.reduce((most, v, i) => Math.max(most, Math.abs(v - (b[i] ?? 0))), 0);
}

describe('REFOUR-04: a room’s picture', () => {
    it('is the one the Wind Waker’s painter makes of the same room, point for point', () => {
        const scenery: Scenery = { triangles: heap(900, 5), textures };
        const other = renderLayer(scenery, look, textureCache(scenery), ground);
        const mine = openPainter(scenery).picture(look)?.image;
        expect(mine?.width).toBe(other?.width);
        /* a root taken another way may round a point's last digit apart */
        expect(furthest(mine?.pixels ?? new Uint8Array(0), other?.pixels ?? new Uint8Array(0))).toBeLessThanOrEqual(1);
        expect(new Set(mine?.pixels).size).toBeGreaterThan(200);
    });

    it('is none where nothing lies in the band', () => {
        expect(openPainter({ triangles: heap(9, 5), textures }).picture({ ...look, ground: [], band: [5000, 6000] })).toBeUndefined();
    });

    it('is made from smaller copies of its textures the further away it is seen', () => {
        /* a floor 800 wide under a chequered picture that comes 200 times: a grey from afar, never black or white */
        const pixels = Uint8Array.from({ length: 8 * 8 * 4 }, (_, i) => (i % 4 === 3 ? 255 : ((i >> 2) + (i >> 5)) % 2 ? 255 : 0));
        const v = [at(0, 0, 0), at(0, 0, 900), at(900, 0, 0)].map(p => ({ ...p, u: p.x / 4, v: p.z / 4, r: 255, g: 255, b: 255, a: 255 }));
        const [a, b, c] = v;
        if (!a || !b || !c) throw new Error('three corners');
        const scenery: Scenery = { triangles: [{ v: [a, b, c], texture: 'chequers', transparency: 'opaque', cull: 0 }], textures: new Map([['chequers', () => ({ image: { width: 8, height: 8, pixels }, wrapS: REPEAT, wrapT: REPEAT })]]) };
        const seen = openPainter(scenery).picture({ ...look, ground: [[a, b, c]] })?.image;
        const middle = (200 * (seen?.width ?? 0) + 200) * 4;
        expect(new Set(seen?.pixels.subarray(middle, middle + 40)).size).toBe(2);
        expect(seen?.pixels[middle]).toBeGreaterThan(90);
        expect(seen?.pixels[middle]).toBeLessThan(160);
    });
});

/* each vertex's place and picture coordinates, without its colour: the sun's shades are fewer here */
const corners = (data: Uint8Array): string[] => {
    const list = meshVertexList(data);
    const view = new DataView(list.buffer, list.byteOffset);
    const all: string[] = [];
    for (let p = 32; p < list.length; p += 36) all.push([0, 4, 8, 12, 16].map(k => view.getFloat32(p + k, true).toFixed(3)).join());
    return all;
};

describe('REFOUR-04: a room’s mesh', () => {
    it('is the one the Wind Waker’s makes of the same room, in the same order', () => {
        const scenery: Scenery = { triangles: heap(900, 9), textures };
        const other = buildMesh(scenery, look, textureCache(scenery));
        const mine = openPainter(scenery).mesh(look, 1);
        if (!mine || !other) throw new Error('no mesh');
        const [a, b] = [parseMesh(mine.mesh), parseMesh(other.mesh)];
        expect([a.version, a.opaqueCount, a.xluCount]).toEqual([2, b.opaqueCount, b.xluCount]);
        expect(a.centerY).toBeCloseTo(b.centerY, 3);
        expect(corners(mine.mesh)).toEqual(corners(other.mesh));
    });

    it('leaves out what stands far from its ground', () => {
        const near = heap(30, 3);
        const far = heap(30, 4).map((t): SceneTriangle => ({ ...t, v: [{ ...t.v[0], x: t.v[0].x + 3000 }, { ...t.v[1], x: t.v[1].x + 3000 }, { ...t.v[2], x: t.v[2].x + 3000 }] }));
        const wide: LayerLook = { ...look, viewBox: [9000, 950] };
        const only = openPainter({ triangles: near, textures }).mesh(wide, 1);
        const both = openPainter({ triangles: [...near, ...far], textures }).mesh(wide, 1);
        expect(corners(both?.mesh ?? new Uint8Array(0))).toEqual(corners(only?.mesh ?? new Uint8Array(0)));
    });

    it('REFOUR-17: never weighs more than a tablet turns: what is smallest in it goes first', () => {
        const twigs = heap(110_000, 6, 4);
        const wall: SceneTriangle = { v: [{ ...at(100, 0, 100) }, { ...at(100, 500, 100) }, { ...at(900, 0, 100) }].map(p => ({ ...p, u: 0, v: 0, r: 1, g: 1, b: 1, a: 255 })) as unknown as SceneTriangle['v'], texture: 't0', transparency: 'opaque', cull: 0 };
        const made = openPainter({ triangles: [...twigs, wall], textures }).mesh(look, 1);
        const mesh = parseMesh(made?.mesh ?? new Uint8Array(0));
        expect(made?.mesh.length).toBeLessThanOrEqual(MESH_BYTES_MAX);
        expect(mesh.opaqueCount).toBeGreaterThan(1000);
        /* the wall is still there, its corners within one cube of where they were */
        const places = corners(made?.mesh ?? new Uint8Array(0)).map(c => c.split(',').map(Number));
        expect(places.some(([x = 0, y = 0, z = 0]) => Math.hypot(x - 100, y - 500, z - 100) < 60)).toBe(true);
    }, 60_000);
});

describe('REFOUR-20: a dark map is made lighter', () => {
    /* a floor in a picture that is half black, half of one grey, drawn half in a third of its colour */
    const floor = (grey: number): Scenery => {
        const pixels = Uint8Array.from({ length: 2 * 4 }, (_, i) => (i % 4 === 3 ? 255 : i < 4 ? 0 : grey));
        const c = (x: number, z: number, r: number) => ({ x, y: 0, z, u: x / 200, v: 0, r, g: r, b: r, a: 255 });
        const half = (x0: number, x1: number, r: number): SceneTriangle[] => [
            { v: [c(x0, 100, r), c(x0, 800, r), c(x1, 100, r)], texture: 'half', transparency: 'opaque', cull: 0 },
            { v: [c(x1, 100, r), c(x0, 800, r), c(x1, 800, r)], texture: 'half', transparency: 'opaque', cull: 0 },
        ];
        return { triangles: [...half(100, 500, 255), ...half(500, 900, 85)], textures: new Map([['half', () => ({ image: { width: 2, height: 1, pixels }, wrapS: REPEAT, wrapT: REPEAT })]]) };
    };
    const all: LayerLook = { ...look, ground: [[at(100, 0, 100), at(100, 0, 800), at(900, 0, 100)], [at(900, 0, 100), at(100, 0, 800), at(900, 0, 800)]] };
    const greyAt = (seen: RgbaImage | undefined, x: number): number => seen?.pixels[(Math.round((400 * seen.width) / 1000) * seen.width + Math.round((x * seen.width) / 1000)) * 4] ?? -1;

    it.each([20, 60, 100])('shows a point of its average brightness as bright as the least a map is: %i', grey => {
        /* no black in it: every point is the average */
        const scenery: Scenery = { triangles: floor(grey).triangles.slice(0, 2), textures: new Map([['half', () => ({ image: { width: 1, height: 1, pixels: Uint8Array.of(grey, grey, grey, 255) }, wrapS: REPEAT, wrapT: REPEAT })]]) };
        const { image, gain } = openPainter(scenery).picture({ ...all, ground: scenery.triangles.map(t => t.v) }) ?? {};
        expect(Math.abs(greyAt(image, 350) - Math.max(LIGHT_LEAST, grey * 0.94))).toBeLessThanOrEqual(1);
        expect(gain).toBeGreaterThanOrEqual(1);
    });

    it('keeps its black black, its lighter places lighter, and none of them white', () => {
        const { image } = openPainter(floor(60)).picture(all) ?? {};
        expect(greyAt(image, 250)).toBe(0);
        expect(greyAt(image, 750)).toBeGreaterThan(20);
        expect(greyAt(image, 350)).toBeGreaterThan(greyAt(image, 750));
        expect(greyAt(image, 350)).toBeLessThan(200);
    });

    it('is left as it is when it is bright enough', () => {
        const scenery: Scenery = { ...floor(255), triangles: floor(255).triangles.slice(0, 2) };
        const { image, gain } = openPainter(scenery).picture(all) ?? {};
        expect(gain).toBe(1);
        expect(greyAt(image, 350)).toBe(Math.floor(255 * 0.94));
    });

    it('tilts no darker when every piece is drawn in a dim colour', () => {
        const dim: Scenery = { ...floor(200), triangles: floor(200).triangles.slice(2) };
        const painter = openPainter(dim);
        const made = painter.mesh(all, painter.picture(all)?.gain ?? 1);
        /* the pieces' one colour is in the picture they share, so the corners hold the sun alone */
        const list = meshVertexList(made?.mesh ?? new Uint8Array(0));
        expect(list[32 + 28]).toBe(Math.round(255 * (Math.floor(0.94 * 24 + 0.5) / 24)));
        const greys = new Set(made?.atlas.pixels.filter((_, i) => i % 4 === 0));
        expect(greys.has(200)).toBe(false);
        expect(Math.max(...[...greys].filter(v => v < 255))).toBeLessThan(200);
    });

    it('tilts as light as it lies: each piece’s colour over the picture they share comes to the same', () => {
        const painter = openPainter(floor(60));
        const seen = painter.picture(all);
        const made = painter.mesh(all, seen?.gain ?? 1);
        if (!seen || !made) throw new Error('nothing drawn');
        const lightest = made.atlas.pixels.filter((v, i) => i % 4 === 0 && v < 255).reduce((most, v) => Math.max(most, v), 0);
        const list = meshVertexList(made.mesh);
        const view = new DataView(list.buffer, list.byteOffset);
        for (let p = 32; p < list.length; p += 36) {
            const x = view.getFloat32(p, true);
            if (x === 500) continue;
            expect(Math.abs((lightest * view.getUint8(p + 28)) / 255 - greyAt(seen.image, x < 500 ? 350 : 750)), `at ${x}`).toBeLessThan(12);
        }
    });
});

describe('REFOUR-19: under a floor that was taken off', () => {
    /* a floor all over at 0, a second one over its left part at 300, whose right part's ground is still 300 */
    const sheet = (x0: number, x1: number, y: number, r: number): SceneTriangle[] => {
        const c = (x: number, z: number) => ({ x, y, z, u: 0, v: 0, r, g: r, b: r, a: 255 });
        return [[c(x0, 100), c(x0, 800), c(x1, 100)] as const, [c(x1, 100), c(x0, 800), c(x1, 800)] as const].map(([a, b, d]): SceneTriangle => ({ v: [a, b, d], texture: undefined, transparency: 'opaque', cull: 0 }));
    };
    const scenery: Scenery = { triangles: [...sheet(100, 500, 0, 90), ...sheet(100, 500, 300, 240), ...sheet(500, 900, 300, 240)], textures };
    const left: Triangle[] = [[at(100, 0, 100), at(100, 0, 800), at(500, 0, 100)], [at(500, 0, 100), at(100, 0, 800), at(500, 0, 800)]];
    const right: Triangle[] = [[at(500, 300, 100), at(500, 300, 800), at(900, 300, 100)], [at(900, 300, 100), at(500, 300, 800), at(900, 300, 800)]];
    const under: LayerLook = { ...frame, ground: [...left, ...right], beside: { reach: 60, floor: COLOURS.floor }, isUnder: true };
    const redAt = (seen: RgbaImage | undefined, x: number): number | undefined => seen?.pixels[(Math.round((400 * seen.width) / 1000) * seen.width + Math.round((x * seen.width) / 1000)) * 4];

    it('the picture shows the ground there, up to the edge of the floor that is left', () => {
        const [below, whole] = [under, { ...under, isUnder: false }].map(l => openPainter(scenery).picture(l)?.image);
        expect(redAt(below, 480)).toBe(redAt(below, 200));
        expect(redAt(whole, 480)).toBe(redAt(whole, 700));
        expect(redAt(below, 700)).toBe(redAt(whole, 700));
        expect(redAt(below, 480)).not.toBe(redAt(below, 700));
    });

    it('the mesh leaves out what stood on it, and keeps the rest', () => {
        const heights = (l: LayerLook): number[] => {
            const all = corners(openPainter(scenery).mesh(l, 1)?.mesh ?? new Uint8Array(0)).map(c => c.split(',').map(Number));
            return all.filter(([x = 0]) => x < 499).map(([, y = 0]) => y);
        };
        expect(new Set(heights(under))).toEqual(new Set([0]));
        expect(new Set(heights({ ...under, isUnder: false }))).toEqual(new Set([0, 300]));
    });
});
