import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { Blend, ModelVertex } from '../../gamecube/j3d.js';
import { COLOURS } from './drawing.js';
import type { Triangle } from './raster.js';
import { inBand, shownNormal, type SceneTriangle, type Scenery } from './scenery.js';

/*
 * A map layer's textured top-down render (`maps/<layer>.webp`): the scenery seen from straight
 * above, through the layer's own frame (its affine onto its viewBox, scaled to the render), so
 * Link's pin and the vector map's pins land on it as they land on the vector map. Each pixel
 * shows the highest surface facing up there, its texture and colour baked from its material's TEV
 * (scenery.ts), lit by a fixed sun; see-through surfaces are blended over what's under them, and
 * ground no model draws takes the vector map's floor colour.
 *
 * Over the ground Link walks (the layer's own collision), a surface more than a step above the
 * ground is a ceiling, a canopy or the floor above, and is left out, so a room shows its floor.
 * Off the ground, a floor of a dungeon shows only what's beside its ground (its walls' tops);
 * a map of one layer shows everything (an island's cliffs, a roof).
 */

export const RENDER_WIDTH = 1200;

/** What frames a layer: its world → map affine (u = a·x + b·z + tx, v = c·x + d·z + ty), its
 * viewBox, and the floor's height band on a layered map. */
export interface LayerFrame {
    readonly affine: readonly [number, number, number, number, number, number];
    readonly viewBox: readonly [number, number];
    readonly band?: readonly [number, number];
}

/* a surface turned further from the sky than this is a wall, seen edge-on from above */
const MIN_UP = 0.02;
/** How far over the ground a surface may stand and still be drawn: a step, a rail, a table. */
export const OVER_GROUND = 100;
/** How far past its ground, in pixels, a dungeon floor's render reaches. */
export const GROUND_REACH_PX = 4;
/** The alpha under which a cutout surface's texel isn't drawn (the render's and the mesh's). */
export const CUTOUT_ALPHA = 128;

/** Light from a fixed sun over the upper left, as the Zelda renders have it. */
export function sunlight(n: { x: number; y: number; z: number }): number {
    return Math.max(0.5, Math.min(1.08, 0.66 + 0.28 * Math.max(0, n.y) + 0.18 * (-n.x * 0.55 - n.z * 0.35)));
}

/** The render's size and its world → pixel transform. */
export function placement(frame: LayerFrame): { w: number; h: number; m: [number, number, number, number, number, number] } {
    const [vbW, vbH] = frame.viewBox;
    const w = RENDER_WIDTH;
    const h = Math.max(1, Math.round((w * vbH) / vbW));
    const [a, b, tx, c, d, ty] = frame.affine;
    const su = w / vbW;
    const sv = h / vbH;
    return { w, h, m: [a * su, b * su, tx * su, c * sv, d * sv, ty * sv] };
}

/** Decoded textures, each once per run. */
export function textureCache(scenery: Scenery): (key: string) => TimgTexture {
    const cache = new Map<string, TimgTexture>();
    return key => {
        const known = cache.get(key);
        if (known) return known;
        const get = scenery.textures.get(key);
        if (!get) throw new Error(`the scenery has no texture ${key}`);
        const t = get();
        cache.set(key, t);
        return t;
    };
}

const GX_CLAMP = 0;
const GX_MIRROR = 2;

/** A texel index along one axis, by the texture's wrap mode. */
export function wrapIndex(t: number, size: number, mode: number): number {
    const i = Math.floor(t * size);
    if (mode === GX_CLAMP) return Math.max(0, Math.min(size - 1, i));
    if (mode === GX_MIRROR) {
        const m = ((i % (2 * size)) + 2 * size) % (2 * size);
        return m < size ? m : 2 * size - 1 - m;
    }
    return ((i % size) + size) % size;
}

interface Canvas {
    w: number;
    h: number;
    height: Float32Array;
    rgba: Uint8Array;
    /** the highest ground under each pixel (-Infinity off the ground) */
    ground: Float32Array;
    /** whether a pixel off the ground is left out */
    groundOnly: boolean;
}

/** Pixel centres a triangle covers, with each one's barycentric weights. */
function cover(
    p: ReadonlyArray<readonly [number, number]>,
    c: { w: number; h: number },
    visit: (i: number, w0: number, w1: number, w2: number) => void,
): void {
    const [p0, p1, p2] = p;
    if (!p0 || !p1 || !p2) return;
    const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
    if (Math.abs(area) < 1e-9) return;
    const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0])));
    const x1 = Math.min(c.w - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
    const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1])));
    const y1 = Math.min(c.h - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
    for (let y = y0; y <= y1; y++) {
        const py = y + 0.5;
        for (let x = x0; x <= x1; x++) {
            const px = x + 0.5;
            const w0 = ((p1[0] - px) * (p2[1] - py) - (p2[0] - px) * (p1[1] - py)) / area;
            const w1 = ((p2[0] - px) * (p0[1] - py) - (p0[0] - px) * (p2[1] - py)) / area;
            const w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            visit(y * c.w + x, w0, w1, w2);
        }
    }
}

const GX_BM_SUBTRACT = 3;

/** One GXBlendFactor's share of a channel: `other` is the other side's colour there. */
function blendFactor(factor: number, other: number, alpha: number): number {
    switch (factor) {
        case 0: return 0;
        case 1: return 1;
        case 2: return other / 255;
        case 3: return 1 - other / 255;
        case 4: return alpha;
        case 5: return 1 - alpha;
        default: throw new Error(`blend factor ${factor} isn't one Mabel draws`);
    }
}

/** A see-through surface's colour joined with what is under it, as the GPU blends it. */
export function blended({ mode, src, dst }: Blend, over: readonly number[], alpha: number, under: readonly number[]): number[] {
    return over.map((s, i) => {
        const d = under[i] ?? 0;
        const v = mode === GX_BM_SUBTRACT ? d - s : s * blendFactor(src, d, alpha) + d * blendFactor(dst, s, alpha);
        return Math.max(0, Math.min(255, v));
    });
}

const lerp = (v: readonly [ModelVertex, ModelVertex, ModelVertex], k: keyof ModelVertex, w0: number, w1: number, w2: number): number =>
    v[0][k] * w0 + v[1][k] * w1 + v[2][k] * w2;

function drawTriangle(c: Canvas, t: SceneTriangle, m: readonly number[], texture: TimgTexture | undefined, translucent: boolean): void {
    const n = shownNormal(t);
    if (!n || n.y < MIN_UP) return;
    const sun = sunlight(n);
    const pts = t.v.map((v): [number, number] => [(m[0] ?? 0) * v.x + (m[1] ?? 0) * v.z + (m[2] ?? 0), (m[3] ?? 0) * v.x + (m[4] ?? 0) * v.z + (m[5] ?? 0)]);
    const img = texture?.image;
    cover(pts, c, (i, w0, w1, w2) => {
        const y = lerp(t.v, 'y', w0, w1, w2);
        const ground = c.ground[i] ?? -Infinity;
        if (ground === -Infinity ? c.groundOnly : y > ground + OVER_GROUND) return;
        const under = c.height[i] ?? -Infinity;
        if (translucent ? y < under - 1 : y <= under) return;
        let r = 255;
        let g = 255;
        let b = 255;
        let a = 255;
        if (img && texture) {
            const tx = wrapIndex(lerp(t.v, 'u', w0, w1, w2), img.width, texture.wrapS);
            const ty = wrapIndex(lerp(t.v, 'v', w0, w1, w2), img.height, texture.wrapT);
            const k = (ty * img.width + tx) * 4;
            r = img.pixels[k] ?? 0;
            g = img.pixels[k + 1] ?? 0;
            b = img.pixels[k + 2] ?? 0;
            a = img.pixels[k + 3] ?? 0;
        }
        if (t.transparency === 'cutout' && a < CUTOUT_ALPHA) return;
        const shade = sun / 255;
        r *= lerp(t.v, 'r', w0, w1, w2) * shade;
        g *= lerp(t.v, 'g', w0, w1, w2) * shade;
        b *= lerp(t.v, 'b', w0, w1, w2) * shade;
        const o = i * 4;
        if (!translucent) {
            c.rgba.set([Math.min(255, r), Math.min(255, g), Math.min(255, b), 255], o);
            c.height[i] = y;
            return;
        }
        /* straight-alpha "over": the surface on what's drawn under it */
        const as = (a / 255) * (lerp(t.v, 'a', w0, w1, w2) / 255);
        const ad = (c.rgba[o + 3] ?? 0) / 255;
        if (t.blend) {
            /* light added to, or shade taken from, what is under it: nothing where that is nothing */
            if (ad === 0) return;
            c.rgba.set(blended(t.blend, [r, g, b], as, [c.rgba[o] ?? 0, c.rgba[o + 1] ?? 0, c.rgba[o + 2] ?? 0]), o);
            return;
        }
        const ao = as + ad * (1 - as);
        if (ao <= 0) return;
        const mix = (src: number, dst: number) => Math.min(255, (src * as + dst * ad * (1 - as)) / ao);
        c.rgba.set([mix(r, c.rgba[o] ?? 0), mix(g, c.rgba[o + 1] ?? 0), mix(b, c.rgba[o + 2] ?? 0), ao * 255], o);
    });
}

const meanY = (t: SceneTriangle): number => (t.v[0].y + t.v[1].y + t.v[2].y) / 3;

/** The highest ground under each pixel, grown `reach` pixels past its edge (each pixel the
 * highest within reach). */
export function groundHeights(ground: readonly Triangle[], w: number, h: number, m: readonly number[], reach: number): Float32Array {
    const c = { w, h };
    const out = new Float32Array(w * h).fill(-Infinity);
    for (const t of ground) {
        const pts = t.map((p): [number, number] => [(m[0] ?? 0) * p.x + (m[1] ?? 0) * p.z + (m[2] ?? 0), (m[3] ?? 0) * p.x + (m[4] ?? 0) * p.z + (m[5] ?? 0)]);
        cover(pts, c, (i, w0, w1, w2) => {
            const y = t[0].y * w0 + t[1].y * w1 + t[2].y * w2;
            if (y > (out[i] ?? -Infinity)) out[i] = y;
        });
    }
    if (reach <= 0) return out;
    const grow = (src: Float32Array, step: number, len: number, lines: number, lineStep: number): Float32Array => {
        const dst = new Float32Array(src.length).fill(-Infinity);
        for (let l = 0; l < lines; l++) {
            for (let k = 0; k < len; k++) {
                let best = -Infinity;
                for (let d = Math.max(0, k - reach); d <= Math.min(len - 1, k + reach); d++) best = Math.max(best, src[l * lineStep + d * step] ?? -Infinity);
                dst[l * lineStep + k * step] = best;
            }
        }
        return dst;
    };
    return grow(grow(out, 1, w, h, w), w, h, w, 1);
}

const FLOOR_RGB = [1, 3, 5].map(i => parseInt(COLOURS.floor.slice(i, i + 2), 16));

/* Ground no model draws over (an actor draws it: Outset's hilltop) takes the vector map's floor
 * colour, so the map shows no hole where the player can walk. */
function underlayGround(c: Canvas, walkable: Float32Array): void {
    for (let i = 0; i < c.w * c.h; i++) {
        const g = walkable[i] ?? -Infinity;
        if ((c.height[i] ?? -Infinity) > -Infinity || g === -Infinity) continue;
        c.rgba.set([FLOOR_RGB[0] ?? 0, FLOOR_RGB[1] ?? 0, FLOOR_RGB[2] ?? 0, 255], i * 4);
        c.height[i] = g;
    }
}

/** The layer's render, cut to its ground (`ground`, its collision); undefined when nothing in its
 * band faces up inside its frame. */
export function renderLayer(scenery: Scenery, frame: LayerFrame, texture: (key: string) => TimgTexture, ground: readonly Triangle[]): RgbaImage | undefined {
    const { w, h, m } = placement(frame);
    const groundOnly = frame.band !== undefined;
    const c: Canvas = {
        w,
        h,
        height: new Float32Array(w * h).fill(-Infinity),
        rgba: new Uint8Array(w * h * 4),
        ground: groundHeights(ground, w, h, m, groundOnly ? GROUND_REACH_PX : 0),
        groundOnly,
    };
    const walkable = groundOnly ? groundHeights(ground, w, h, m, 0) : c.ground;
    const shown = scenery.triangles.filter(t => inBand(t, frame.band));
    const texOf = (t: SceneTriangle) => (t.texture === undefined ? undefined : texture(t.texture));
    for (const t of shown) if (t.transparency !== 'translucent') drawTriangle(c, t, m, texOf(t), false);
    underlayGround(c, walkable);
    const see = shown.filter(t => t.transparency === 'translucent').sort((p, q) => meanY(p) - meanY(q));
    for (const t of see) drawTriangle(c, t, m, texOf(t), true);
    for (let i = 3; i < c.rgba.length; i += 4) if (c.rgba[i]) return { width: w, height: h, pixels: c.rgba };
    return undefined;
}
