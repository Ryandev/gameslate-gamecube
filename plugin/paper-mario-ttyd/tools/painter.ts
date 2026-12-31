import type { RgbaImage } from '../../gamecube/bti.js';
import type { Joint, Material, Matrix, Part, Sampler } from './map-file.js';

/*
 * Paints a map's joints as seen along one direction, with no perspective: each pixel shows the
 * nearest surface, its texture and colours as the game lays them on. The camera is three rows of
 * numbers: across the picture, down it, and towards the eye.
 */

export interface Canvas {
    readonly width: number;
    readonly height: number;
    readonly near: Float32Array;
    readonly pixels: Uint8Array;
}

/** A surface's picture, ready to be looked up: one texture, or the first of several. */
export interface Skin {
    readonly image: RgbaImage;
    readonly sampler: Sampler;
    readonly uv: number;
    /** a second texture laid on the first by its own clearness */
    readonly over: { readonly image: RgbaImage; readonly sampler: Sampler; readonly uv: number } | undefined;
}

export type Clearness = 'solid' | 'cut' | 'clear';

const CUT_ALPHA = 128;
const CULL_FRONT = 0;
const CULL_ALL = 2;
const CULL_NONE = 3;
const WRAP_REPEAT = 1;
const WRAP_MIRROR = 2;

/* how the game lays two textures over one another: these mix by the second one's clearness */
const MIXES: ReadonlySet<number> = new Set([1, 7, 9]);

/** How a joint's part is drawn: _mapEnt's rule, from the joint, then from its materials. */
export function clearnessOf(joint: Joint, material: Material): Clearness {
    if (material.alpha < 255) return 'clear';
    const asked = joint.blend;
    if (asked === 1) return 'solid';
    if (asked === 2) return 'cut';
    if (asked === 3) return 'clear';
    const kinds = [material.blend, ...material.samplers.map(s => s.blend)];
    return kinds.includes(2) ? 'clear' : kinds.includes(1) ? 'cut' : 'solid';
}

/** The textures a material shows. The game counts them from the last. */
export function skinOf(material: Material, texture: (name: string) => RgbaImage | undefined): Skin | undefined {
    const last = material.samplers.length - 1;
    const first = material.samplers[last];
    if (!first) return undefined;
    const image = texture(first.name);
    if (!image) return undefined;
    const second = last > 0 && MIXES.has(material.combine) ? material.samplers[last - 1] : undefined;
    const laid = second ? texture(second.name) : undefined;
    return { image, sampler: first, uv: last, over: second && laid ? { image: laid, sampler: second, uv: last - 1 } : undefined };
}

/* as good as black: some lids are a shade above it */
const DARK = 16;

/** Solid and black all over: the frames and lids the game hides the outside of a room with. */
export function isMask(part: Part, clearness: Clearness): boolean {
    return clearness === 'solid' && part.colours.every((v, i) => i % 4 === 3 || v <= DARK);
}

const wrapped = (t: number, size: number, mode: number): number => {
    const i = Math.floor(t * size);
    if (i >= 0 && i < size) return i;
    if (mode === WRAP_REPEAT) return ((i % size) + size) % size;
    if (mode === WRAP_MIRROR) {
        const m = ((i % (2 * size)) + 2 * size) % (2 * size);
        return m < size ? m : 2 * size - 1 - m;
    }
    return i < 0 ? 0 : size - 1;
};

export const newCanvas = (width: number, height: number): Canvas => ({
    width,
    height,
    near: new Float32Array(width * height).fill(-Infinity),
    pixels: new Uint8Array(width * height * 4),
});

export interface Look {
    readonly clearness: Clearness;
    readonly cull: number;
    readonly alpha: number;
    readonly skin: Skin | undefined;
}

/** Each corner's (u, v) on a texture, moved as the material moves it. */
function texelsOf(uvs: Float32Array | undefined, at: number, { place }: Sampler): number[] {
    const out: number[] = [];
    for (let k = 0; k < 3; k++) {
        const u = uvs?.[at + k * 2] ?? 0;
        const v = uvs?.[at + k * 2 + 1] ?? 0;
        out.push(place[0] * u + place[1] * v + place[2], place[3] * u + place[4] * v + place[5]);
    }
    return out;
}

/** Paints one part's triangles. `camera`: across, down and towards the eye, four numbers each. */
export function paintPart(c: Canvas, part: Part, look: Look, camera: Matrix): void {
    if (look.cull === CULL_ALL) return;
    const { width: w, height: h, near, pixels } = c;
    const { places, colours } = part;
    const { skin } = look;
    const cut = look.clearness === 'cut';
    const clear = look.clearness === 'clear';
    const [ax = 0, ay = 0, az = 0, a0 = 0, dx = 0, dy = 0, dz = 0, d0 = 0, ex = 0, ey = 0, ez = 0, e0 = 0] = camera;
    const img = skin?.image;
    const over = skin?.over;
    for (let t = 0; t < part.count; t++) {
        const p = t * 9;
        const [x0, y0, z0] = [places[p] ?? 0, places[p + 1] ?? 0, places[p + 2] ?? 0];
        const [x1, y1, z1] = [places[p + 3] ?? 0, places[p + 4] ?? 0, places[p + 5] ?? 0];
        const [x2, y2, z2] = [places[p + 6] ?? 0, places[p + 7] ?? 0, places[p + 8] ?? 0];
        const [ua, ub, uc] = [ax * x0 + ay * y0 + az * z0 + a0, ax * x1 + ay * y1 + az * z1 + a0, ax * x2 + ay * y2 + az * z2 + a0];
        const [va, vb, vc] = [dx * x0 + dy * y0 + dz * z0 + d0, dx * x1 + dy * y1 + dz * z1 + d0, dx * x2 + dy * y2 + dz * z2 + d0];
        const area = (ub - ua) * (vc - va) - (uc - ua) * (vb - va);
        /* the front winds clockwise on the page */
        if (Math.abs(area) < 1e-7 || (look.cull !== CULL_NONE && area > 0 === (look.cull === CULL_FRONT))) continue;
        const left = Math.max(0, Math.ceil(Math.min(ua, ub, uc) - 0.5));
        const right = Math.min(w - 1, Math.floor(Math.max(ua, ub, uc) - 0.5));
        const top = Math.max(0, Math.ceil(Math.min(va, vb, vc) - 0.5));
        const bottom = Math.min(h - 1, Math.floor(Math.max(va, vb, vc) - 0.5));
        if (left > right || top > bottom) continue;
        const [na, nb, nc] = [ex * x0 + ey * y0 + ez * z0 + e0, ex * x1 + ey * y1 + ez * z1 + e0, ex * x2 + ey * y2 + ez * z2 + e0];
        const k = t * 12;
        const texels = skin ? texelsOf(part.uvs[skin.uv], t * 6, skin.sampler) : undefined;
        const laid = over ? texelsOf(part.uvs[over.uv], t * 6, over.sampler) : undefined;
        /* a step across the page changes each corner's share by the same amount: no share is worked out twice */
        const step0 = (vb - vc) / area;
        const step1 = (vc - va) / area;
        const same = colours[k] === colours[k + 4] && colours[k] === colours[k + 8] && colours[k + 1] === colours[k + 5] && colours[k + 1] === colours[k + 9] && colours[k + 2] === colours[k + 6] && colours[k + 2] === colours[k + 10];
        for (let y = top; y <= bottom; y++) {
            const py = y + 0.5;
            const first = left + 0.5;
            let w0 = ((ub - first) * (vc - py) - (uc - first) * (vb - py)) / area - step0;
            let w1 = ((uc - first) * (va - py) - (ua - first) * (vc - py)) / area - step1;
            /* the shares change evenly, so where the row's run starts is known: a pixel early, for the rounding */
            const skip = Math.max(0, Math.floor(Math.max(step0 > 0 ? -w0 / step0 : 0, step1 > 0 ? -w1 / step1 : 0, step0 + step1 < 0 ? (1 - w0 - w1) / (step0 + step1) : 0)) - 2);
            w0 += skip * step0;
            w1 += skip * step1;
            let within = false;
            for (let x = left + skip; x <= right; x++) {
                w0 += step0;
                w1 += step1;
                const w2 = 1 - w0 - w1;
                if (w0 < 0 || w1 < 0 || w2 < 0) {
                    /* a triangle's row is one run: past its end there is no more of it */
                    if (within) break;
                    continue;
                }
                within = true;
                const i = y * w + x;
                const depth = na * w0 + nb * w1 + nc * w2;
                if (depth < (near[i] ?? 0)) continue;
                let r = same ? (colours[k] ?? 0) : (colours[k] ?? 0) * w0 + (colours[k + 4] ?? 0) * w1 + (colours[k + 8] ?? 0) * w2;
                let g = same ? (colours[k + 1] ?? 0) : (colours[k + 1] ?? 0) * w0 + (colours[k + 5] ?? 0) * w1 + (colours[k + 9] ?? 0) * w2;
                let b = same ? (colours[k + 2] ?? 0) : (colours[k + 2] ?? 0) * w0 + (colours[k + 6] ?? 0) * w1 + (colours[k + 10] ?? 0) * w2;
                let a = ((colours[k + 3] ?? 0) * w0 + (colours[k + 7] ?? 0) * w1 + (colours[k + 11] ?? 0) * w2) * look.alpha;
                if (img && texels) {
                    const s = wrapped((texels[0] ?? 0) * w0 + (texels[2] ?? 0) * w1 + (texels[4] ?? 0) * w2, img.width, skin.sampler.wrapS);
                    const q = wrapped((texels[1] ?? 0) * w0 + (texels[3] ?? 0) * w1 + (texels[5] ?? 0) * w2, img.height, skin.sampler.wrapT);
                    const at = (q * img.width + s) * 4;
                    let tr = img.pixels[at] ?? 0;
                    let tg = img.pixels[at + 1] ?? 0;
                    let tb = img.pixels[at + 2] ?? 0;
                    let ta = img.pixels[at + 3] ?? 0;
                    if (over && laid) {
                        const s2 = wrapped((laid[0] ?? 0) * w0 + (laid[2] ?? 0) * w1 + (laid[4] ?? 0) * w2, over.image.width, over.sampler.wrapS);
                        const q2 = wrapped((laid[1] ?? 0) * w0 + (laid[3] ?? 0) * w1 + (laid[5] ?? 0) * w2, over.image.height, over.sampler.wrapT);
                        const at2 = (q2 * over.image.width + s2) * 4;
                        const m = (over.image.pixels[at2 + 3] ?? 0) / 255;
                        tr += ((over.image.pixels[at2] ?? 0) - tr) * m;
                        tg += ((over.image.pixels[at2 + 1] ?? 0) - tg) * m;
                        tb += ((over.image.pixels[at2 + 2] ?? 0) - tb) * m;
                        ta += (255 - ta) * m;
                    }
                    r = (r * tr) / 255;
                    g = (g * tg) / 255;
                    b = (b * tb) / 255;
                    a = (a * ta) / 255;
                }
                if (cut && a < CUT_ALPHA) continue;
                const o = i * 4;
                if (!clear) {
                    pixels[o] = r;
                    pixels[o + 1] = g;
                    pixels[o + 2] = b;
                    pixels[o + 3] = 255;
                    near[i] = depth;
                    continue;
                }
                const s = a / 255;
                const under = ((pixels[o + 3] ?? 0) / 255) * (1 - s);
                const all = s + under;
                if (all <= 0) continue;
                pixels[o] = (r * s + (pixels[o] ?? 0) * under) / all;
                pixels[o + 1] = (g * s + (pixels[o + 1] ?? 0) * under) / all;
                pixels[o + 2] = (b * s + (pixels[o + 2] ?? 0) * under) / all;
                pixels[o + 3] = all * 255;
            }
        }
    }
}
