import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { LayerFrame } from './render.js';
import { CUTOUT_ALPHA, sunlight } from './render.js';
import { inBand, shownNormal, type SceneTriangle, type Scenery } from './scenery.js';
import type { Transparency } from '../../gamecube/j3d-material.js';

/*
 * A map layer as WebGL geometry (`meshes/<layer>.bin`, GS3D version 1, as the core's
 * `meshProblem` checks it and packages/web/src/mesh-gl.ts draws it) and its texture atlas, so the
 * map tilts as the Zelda maps do. Textures are packed on shelves, each with a 1 px border copied
 * from its edge (no seams where the shader wraps); a vertex is 36 bytes: position, its texture
 * coordinates (1 = the texture's width), its texture's rectangle in the atlas, a lit colour and
 * the wrap modes (0 repeat, 1 mirror, 2 clamp). Opaque vertices come first, then see-through.
 */

const ATLAS_WIDTH = 2048;
const ATLAS_MAX_HEIGHT = 2048;
/** The largest a texture is packed; a filling atlas takes the rest smaller. */
const TEXTURE_MAX = 128;
const TEXTURE_SMALL = 32;
const HEADER_BYTES = 32;
const VERTEX_BYTES = 36;
/* a face turned further down than this is a ceiling or a roof's underside, which would hide the
 * room under it when tilted */
const MAX_DOWN = -0.68;
/* how far past its frame a triangle may reach and still be drawn: an island's sea runs on for the
 * whole sector */
const FRAME_MARGIN = 0.15;
const XLU_ALPHA_MIN = 48;
const XLU_ALPHA_MAX = 215;

/** Where a texture sits in the atlas: u, v, width, height (atlas pixels). */
export type Rect = readonly [number, number, number, number];
/* the top-left 4 × 4 is white, for untextured faces */
const WHITE: Rect = [1, 1, 2, 2];

/* GXTexWrapMode (clamp, repeat, mirror) to the shader's (repeat, mirror, clamp) */
export const SHADER_WRAP = [2, 0, 1] as const;

/** A texture shrunk by whole steps of two (each texel the mean of its block) until it fits `max`. */
export function shrink(img: RgbaImage, max: number): RgbaImage {
    let step = 1;
    while (img.width / step > max || img.height / step > max) step *= 2;
    if (step === 1) return img;
    const width = Math.max(1, Math.floor(img.width / step));
    const height = Math.max(1, Math.floor(img.height / step));
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            for (let k = 0; k < 4; k++) {
                let sum = 0;
                for (let dy = 0; dy < step; dy++) {
                    for (let dx = 0; dx < step; dx++) sum += img.pixels[((y * step + dy) * img.width + x * step + dx) * 4 + k] ?? 0;
                }
                pixels[(y * width + x) * 4 + k] = Math.round(sum / (step * step));
            }
        }
    }
    return { width, height, pixels };
}

/** The pictures of a mesh side by side, each once. */
export class Atlas {
    readonly pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_MAX_HEIGHT * 4);
    private shelfX = 6;
    private shelfY = 0;
    private shelfH = 4;
    private readonly rects = new Map<string, Rect>();

    constructor() {
        for (let y = 0; y < 4; y++) this.pixels.fill(255, y * ATLAS_WIDTH * 4, (y * ATLAS_WIDTH + 4) * 4);
    }

    usedHeight(): number {
        return Math.min(ATLAS_MAX_HEIGHT, Math.max(16, Math.ceil((this.shelfY + this.shelfH + 2) / 16) * 16));
    }

    /* a key is one material's texture, so one transparency */
    rect(key: string, texture: () => TimgTexture, transparency: Transparency): Rect {
        const known = this.rects.get(key);
        if (known) return known;
        let img = alphaFor(shrink(texture().image, TEXTURE_MAX), transparency);
        if (this.shelfY + img.height + 2 > ATLAS_MAX_HEIGHT / 2) img = shrink(img, TEXTURE_SMALL);
        if (this.shelfX + img.width + 2 > ATLAS_WIDTH) {
            this.shelfX = 0;
            this.shelfY += this.shelfH + 2;
            this.shelfH = 0;
        }
        if (this.shelfY + img.height + 2 > ATLAS_MAX_HEIGHT) throw new Error(`the atlas is full at texture ${key}`);
        const rect: Rect = [this.shelfX + 1, this.shelfY + 1, img.width, img.height];
        this.blit(img, rect[0], rect[1]);
        this.shelfX += img.width + 2;
        this.shelfH = Math.max(this.shelfH, img.height);
        this.rects.set(key, rect);
        return rect;
    }

    /* the texture at (u0, v0), its edge rows and columns repeated one pixel outward */
    private blit(img: RgbaImage, u0: number, v0: number): void {
        const { width: w, height: h, pixels } = img;
        const row = (y: number) => pixels.subarray(y * w * 4, (y + 1) * w * 4);
        for (let y = 0; y < h; y++) this.pixels.set(row(y), ((v0 + y) * ATLAS_WIDTH + u0) * 4);
        this.pixels.set(row(0), ((v0 - 1) * ATLAS_WIDTH + u0) * 4);
        this.pixels.set(row(h - 1), ((v0 + h) * ATLAS_WIDTH + u0) * 4);
        for (let y = v0 - 1; y <= v0 + h; y++) {
            const left = (y * ATLAS_WIDTH + u0) * 4;
            this.pixels.copyWithin(left - 4, left, left + 4);
            const right = (y * ATLAS_WIDTH + u0 + w - 1) * 4;
            this.pixels.copyWithin(right + 4, right, right + 4);
        }
    }

    image(): RgbaImage {
        const h = this.usedHeight();
        return { width: ATLAS_WIDTH, height: h, pixels: this.pixels.slice(0, ATLAS_WIDTH * h * 4) };
    }
}

/** The world rectangle a frame shows, grown by a margin. */
export function frameWorld(frame: LayerFrame): { x0: number; x1: number; z0: number; z1: number } {
    const [a, , tx, , d, ty] = frame.affine;
    const [w, h] = frame.viewBox;
    const [xa, xb] = [(0 - tx) / a, (w - tx) / a];
    const [za, zb] = [(0 - ty) / d, (h - ty) / d];
    const mx = Math.abs(xb - xa) * FRAME_MARGIN;
    const mz = Math.abs(zb - za) * FRAME_MARGIN;
    return { x0: Math.min(xa, xb) - mx, x1: Math.max(xa, xb) + mx, z0: Math.min(za, zb) - mz, z1: Math.max(za, zb) + mz };
}

/** The texel alpha the viewer's shader should see: the texture's own on a see-through surface,
 * drawn or not by CUTOUT_ALPHA on a cutout one (as the flat render cuts it, where the shader's own
 * discard is far lower), full on an opaque one. */
function alphaFor(img: RgbaImage, transparency: Transparency): RgbaImage {
    if (transparency === 'translucent') return img;
    const pixels = Uint8Array.from(img.pixels);
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = transparency === 'opaque' || (pixels[i] ?? 0) >= CUTOUT_ALPHA ? 255 : 0;
    return { ...img, pixels };
}

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** The layer's mesh and atlas; undefined when nothing of its band lies in its frame. */
export function buildMesh(scenery: Scenery, frame: LayerFrame, texture: (key: string) => TimgTexture): { mesh: Uint8Array; atlas: RgbaImage } | undefined {
    const box = frameWorld(frame);
    const atlas = new Atlas();
    const opaque: number[][] = [];
    const xlu: number[][] = [];
    for (const t of scenery.triangles) {
        if (!inBand(t, frame.band) || !touches(t, box)) continue;
        const n = shownNormal(t);
        if (!n || (t.cull !== 0 && n.y < MAX_DOWN)) continue;
        const sun = sunlight(n);
        const key = t.texture;
        const tex = key === undefined ? undefined : texture(key);
        const rect = key === undefined ? WHITE : atlas.rect(key, () => texture(key), t.transparency);
        const see = t.transparency === 'translucent';
        for (const v of t.v) {
            const alpha = see ? Math.max(XLU_ALPHA_MIN, Math.min(XLU_ALPHA_MAX, v.a)) : 255;
            (see ? xlu : opaque).push([
                v.x, v.y, v.z, tex ? v.u : 0.5, tex ? v.v : 0.5,
                ...rect,
                byte(v.r * sun), byte(v.g * sun), byte(v.b * sun), alpha,
                tex ? SHADER_WRAP[tex.wrapS] ?? 0 : 0, tex ? SHADER_WRAP[tex.wrapT] ?? 0 : 0,
            ]);
        }
    }
    if (!opaque.length && !xlu.length) return undefined;
    return { mesh: packMesh(opaque, xlu), atlas: atlas.image() };
}

function touches(t: SceneTriangle, box: ReturnType<typeof frameWorld>): boolean {
    const [a, b, c] = t.v;
    return (
        Math.max(a.x, b.x, c.x) >= box.x0 && Math.min(a.x, b.x, c.x) <= box.x1 && Math.max(a.z, b.z, c.z) >= box.z0 && Math.min(a.z, b.z, c.z) <= box.z1
    );
}

/** The file of a mesh: its corners, each its place, its texture's (u, v), that texture's place in the atlas, a colour and two wraps. */
export function packMesh(opaque: readonly (readonly number[])[], xlu: readonly (readonly number[])[]): Uint8Array {
    const all = [...opaque, ...xlu];
    const ends = (pick: (a: number, b: number) => number, from: number) => [0, 1, 2].map(k => all.reduce((end, v) => pick(end, v[k] ?? 0), from));
    const [min, max] = [ends(Math.min, Infinity), ends(Math.max, -Infinity)];
    const out = new Uint8Array(HEADER_BYTES + all.length * VERTEX_BYTES);
    const view = new DataView(out.buffer);
    out.set([0x47, 0x53, 0x33, 0x44]);
    view.setUint32(4, 1, true);
    view.setUint32(8, opaque.length, true);
    view.setUint32(12, xlu.length, true);
    const mid = (k: number) => 0.5 * ((min[k] ?? 0) + (max[k] ?? 0));
    view.setFloat32(16, mid(0), true);
    view.setFloat32(20, mid(1), true);
    view.setFloat32(24, mid(2), true);
    view.setFloat32(28, 0.5 * Math.hypot((max[0] ?? 0) - (min[0] ?? 0), (max[2] ?? 0) - (min[2] ?? 0)), true);
    all.forEach((v, i) => {
        const at = HEADER_BYTES + i * VERTEX_BYTES;
        for (let k = 0; k < 5; k++) view.setFloat32(at + k * 4, v[k] ?? 0, true);
        for (let k = 0; k < 4; k++) view.setUint16(at + 20 + k * 2, v[5 + k] ?? 0, true);
        for (let k = 0; k < 6; k++) out[at + 28 + k] = v[9 + k] ?? 0;
    });
    return out;
}
