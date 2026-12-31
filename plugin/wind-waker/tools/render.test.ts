import { describe, expect, it } from 'vitest';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import type { Triangle } from './raster.js';
import { blended, OVER_GROUND, placement, renderLayer, RENDER_WIDTH, sunlight, wrapIndex, type LayerFrame } from './render.js';
import type { SceneTriangle, Scenery } from './scenery.js';

/* the world 1:1 onto a 1000 × 950 viewBox, rendered 1.2 pixels a unit */
const frame: LayerFrame = { affine: [1, 0, 0, 0, 1, 0], viewBox: [1000, 950] };
const SCALE = RENDER_WIDTH / 1000;
const UP_SUN = sunlight({ x: 0, y: 1, z: 0 });

type Rgba = readonly [number, number, number, number];
const corner = (x: number, y: number, z: number, c: Rgba, u = 0, v = 0): ModelVertex => ({ x, y, z, u, v, r: c[0], g: c[1], b: c[2], a: c[3] });

/** A square from (x0, z0) to (x1, z1) at height y, up-facing as GX winds it. */
function square(x0: number, z0: number, x1: number, z1: number, y: number, c: Rgba, extra: Partial<SceneTriangle> = {}): SceneTriangle[] {
    const p = (x: number, z: number) => corner(x, y, z, c, x === x0 ? 0 : 1, z === z0 ? 0 : 1);
    const base = { texture: undefined, transparency: 'opaque' as const, cull: 2 };
    return [
        { ...base, ...extra, v: [p(x0, z0), p(x1, z0), p(x0, z1)] },
        { ...base, ...extra, v: [p(x0, z1), p(x1, z0), p(x1, z1)] },
    ];
}

const groundSquare = (x0: number, z0: number, x1: number, z1: number, y = 0): Triangle[] => [
    [{ x: x0, y, z: z0 }, { x: x0, y, z: z1 }, { x: x1, y, z: z1 }],
    [{ x: x0, y, z: z0 }, { x: x1, y, z: z1 }, { x: x1, y, z: z0 }],
];

const scene = (triangles: SceneTriangle[], textures: Record<string, TimgTexture> = {}): Scenery => ({
    triangles,
    textures: new Map(Object.entries(textures).map(([k, t]) => [k, () => t])),
});
const noTexture = (key: string): TimgTexture => {
    throw new Error(`no texture ${key}`);
};

/** The pixel over world (x, z). */
const at = (img: { width: number; pixels: Uint8Array } | undefined, x: number, z: number): number[] => {
    const i = (Math.floor(z * SCALE) * (img?.width ?? 0) + Math.floor(x * SCALE)) * 4;
    return [...(img?.pixels.subarray(i, i + 4) ?? [])];
};

describe('renderLayer', () => {
    it("TWW-30: frames the render as the layer's affine frames its viewBox", () => {
        expect(placement(frame)).toEqual({ w: 1200, h: 1140, m: [1.2, 0, 0, 0, 1.2, 0] });
        const img = renderLayer(scene(square(100, 100, 200, 200, 0, [255, 0, 0, 255])), frame, noTexture, groundSquare(0, 0, 1000, 950));
        expect(at(img, 150, 150)).toEqual([Math.floor(255 * UP_SUN), 0, 0, 255]);
        expect(at(img, 99, 150)[0]).not.toBe(Math.floor(255 * UP_SUN));
        expect(at(img, 201, 150)[0]).not.toBe(Math.floor(255 * UP_SUN));
    });

    it('TWW-30: places a world point where the affine puts it on the viewBox, scale and offset both', () => {
        /* u = x / 2 + 100, v = z / 2 + 200: world (150, 150) is viewBox (175, 275) */
        const moved: LayerFrame = { affine: [0.5, 0, 100, 0, 0.5, 200], viewBox: [1000, 950] };
        const img = renderLayer(scene(square(100, 100, 200, 200, 0, [255, 0, 0, 255])), moved, noTexture, []);
        expect(at(img, 175, 275)[0]).toBe(Math.floor(255 * UP_SUN));
        expect(at(img, 145, 245)[3]).toBe(0);
        expect(at(img, 205, 305)[3]).toBe(0);
    });

    it('TWW-28: shows the highest surface, leaving out one more than a step over the ground', () => {
        const red = square(0, 0, 100, 100, 0, [255, 0, 0, 255]);
        const step = square(0, 0, 100, 100, OVER_GROUND, [0, 255, 0, 255]);
        const ceiling = square(0, 0, 100, 100, OVER_GROUND + 1, [0, 0, 255, 255]);
        const img = renderLayer(scene([...red, ...ceiling, ...step]), frame, noTexture, groundSquare(0, 0, 100, 100));
        expect(at(img, 50, 50)).toEqual([0, Math.floor(255 * UP_SUN), 0, 255]);
        /* drawn before the lower surface, the step still shows */
        const stepFirst = renderLayer(scene([...step, ...red]), frame, noTexture, groundSquare(0, 0, 100, 100));
        expect(at(stepFirst, 50, 50)).toEqual([0, Math.floor(255 * UP_SUN), 0, 255]);
    });

    it('TWW-28, TWW-30: draws off the ground on a map of one layer, and only beside its ground on a floor of a dungeon', () => {
        const red = square(0, 0, 100, 100, 0, [255, 0, 0, 255]);
        const one = renderLayer(scene(red), frame, noTexture, []);
        expect(at(one, 50, 50)[3]).toBe(255);
        const floor = renderLayer(scene(red), { ...frame, band: [-100, 100] }, noTexture, groundSquare(0, 0, 10, 10));
        expect(at(floor, 5, 5)[3]).toBe(255);
        expect(at(floor, 50, 50)[3]).toBe(0);
        /* the ground ends at pixel 12: its walls' tops show for 4 pixels past it */
        expect(at(floor, 12.5, 5)[3]).toBe(255);
        expect(at(floor, 15, 5)[3]).toBe(0);
    });

    it("TWW-28: gives ground no surface covers the vector map's floor colour, and leaves the rest clear", () => {
        const img = renderLayer(scene(square(0, 0, 10, 10, 0, [255, 0, 0, 255])), frame, noTexture, groundSquare(0, 0, 100, 100));
        expect(at(img, 50, 50)).toEqual([0x3d, 0x5a, 0x3a, 255]);
        expect(at(img, 500, 500)).toEqual([0, 0, 0, 0]);
    });

    it('samples the texture by its wrap modes, times the corner colour, and drops a cutout texel under half alpha', () => {
        const tex: TimgTexture = { image: { width: 2, height: 1, pixels: Uint8Array.from([255, 255, 255, 255, 255, 255, 255, 0]) }, wrapS: 0, wrapT: 0 };
        const quad = square(0, 0, 100, 100, 0, [128, 128, 128, 255], { texture: 't', transparency: 'cutout' });
        const img = renderLayer(scene(quad, { t: tex }), frame, () => tex, []);
        expect(at(img, 25, 50)).toEqual([Math.floor(128 * UP_SUN), Math.floor(128 * UP_SUN), Math.floor(128 * UP_SUN), 255]);
        expect(at(img, 75, 50)[3]).toBe(0);
    });

    it('blends a see-through surface over what is under it by its alpha', () => {
        const red = square(0, 0, 100, 100, 0, [255, 0, 0, 255]);
        const glass = square(0, 0, 100, 100, 10, [0, 0, 255, 128], { transparency: 'translucent' });
        const [r, g, b, a] = at(renderLayer(scene([...glass, ...red]), frame, noTexture, []), 50, 50);
        const as = 128 / 255;
        expect(r).toBe(Math.floor(255 * UP_SUN * (1 - as)));
        expect(g).toBe(0);
        expect(b).toBe(Math.floor(255 * UP_SUN * as));
        expect(a).toBe(255);
    });

    it('draws nothing of a wall seen edge-on, and gives no render when nothing is drawn', () => {
        const wall: SceneTriangle = { texture: undefined, transparency: 'opaque', cull: 2, v: [corner(0, 0, 0, [255, 0, 0, 255]), corner(0, 100, 0, [255, 0, 0, 255]), corner(0, 0, 100, [255, 0, 0, 255])] };
        expect(renderLayer(scene([wall]), frame, noTexture, [])).toBeUndefined();
    });
});

describe('wrapIndex', () => {
    it('repeats, mirrors or clamps a coordinate past the texture', () => {
        expect([wrapIndex(1.25, 4, 1), wrapIndex(-0.25, 4, 1)]).toEqual([1, 3]);
        expect([wrapIndex(1.25, 4, 2), wrapIndex(-0.25, 4, 2)]).toEqual([2, 0]);
        expect([wrapIndex(1.25, 4, 0), wrapIndex(-0.25, 4, 0)]).toEqual([3, 0]);
    });
});

describe('blended', () => {
    const over = [100, 100, 100];
    const under = [200, 40, 0];

    it.each([
        ['adds light by its alpha', { mode: 1, src: 4, dst: 1 }, [250, 90, 50]],
        ['mixes by its alpha', { mode: 1, src: 4, dst: 5 }, [150, 70, 50]],
        ['darkens by its colour', { mode: 1, src: 0, dst: 2 }, [78, 16, 0]],
        ['takes itself away', { mode: 3, src: 1, dst: 1 }, [100, 0, 0]],
    ] as const)('%s', (_, blend, colour) => {
        expect(blended(blend, over, 0.5, under).map(Math.round)).toEqual(colour);
    });

    it('refuses a factor it doesn’t draw', () => {
        expect(() => blended({ mode: 1, src: 6, dst: 1 }, over, 1, under)).toThrow(/blend factor 6/);
    });

    it('lights only what is there', () => {
        const light = square(0, 0, 200, 100, 10, [0, 0, 100, 255], { transparency: 'translucent', blend: { mode: 1, src: 4, dst: 1 } });
        const img = renderLayer(scene([...light, ...square(0, 0, 100, 100, 0, [200, 0, 0, 255])]), frame, noTexture, []);
        const [r, , b] = at(img, 50, 50);
        expect([r, b]).toEqual([Math.floor(200 * UP_SUN), Math.floor(100 * UP_SUN)]);
        expect(at(img, 150, 50)[3]).toBe(0);
    });
});
