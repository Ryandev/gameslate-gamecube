/*! Derived from zeldaret/tww (CC0-1.0): how the game lights an actor's materials (dScnKy_env_light_c::settingTevStruct's actor colours, setLightTevColorType_sub's point-light stage, the last (d_resorce.cpp's setToonTex), cut when no point light reaches the actor) */
import type { RgbaImage } from '../../gamecube/bti.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { J3dModel, ModelVertex } from '../../gamecube/j3d.js';
import type { Rgba, TevSetup } from '../../gamecube/tev.js';
import type { ActorLight } from './dzx.js';
import { CUTOUT_ALPHA, wrapIndex } from './render.js';
import { bakedTexture, cornerColour, litTev, meanTexel, type SceneTriangle } from './scenery.js';

/*
 * An actor's map token (`actors/<slug>.webp`): its model in the pose its joints hold at rest,
 * lit as the game lights an actor (its materials' TEV with the palette's actor colours in C0 and
 * K0, setLightTevColorType), seen from a little above and to one side and framed to its bounds, as
 * mabelguide-shipofharkinian's OoT tokens are (plugin/zelda/tools/token.ts, this project's own MIT
 * code: its view, framing and shade by the way a surface faces).
 *
 * An actor's toon ramp is a texture looked up by the lit colour (a generated coordinate): a token
 * has no light to look it up by, so it reads the ramp's lit end (`litEnd`). The stage that adds a
 * point light's colour through the ramp (K1) is cut, as setLightTevColorType_sub cuts it for an
 * actor no point light reaches: a token stands in no room's light.
 */

export const TOKEN_SIDE = 128;

/** Where a model is seen from, in degrees. */
export interface ModelView {
    /** the model turned about the vertical */
    readonly turn: number;
    /** the eye raised over the level */
    readonly above: number;
}
const TOKEN_VIEW: ModelView = { turn: -24, above: 18 };
const PAD = 8;
/* a figure taller than this many times its width is framed from the shoulders up, so its face reads */
const TALL = 1.45;
const SHOULDERS = 1.25;
/* how far behind what's drawn a pixel may be and still be drawn: a decal over its surface */
const DEPTH_SLACK = 0.25;
const GX_CULL_ALL = 3;

/* GXTevKColorSel's K1 */
const KCSEL_K1 = 13;

/**
 * The material's TEV without the point light's stage, as setLightTevColorType_sub leaves an actor
 * no point light reaches: TEV colour 3's alpha, less one, names the stage, and the material is cut
 * there if it takes K1. The file's own alpha doesn't count: as the game loads any model it writes
 * the stage count there (d_resorce.cpp's setToonTex), so the stage is the last.
 */
export function withoutPointLight(tev: TevSetup): TevSetup {
    return tev.stages.at(-1)?.kColorSel === KCSEL_K1 ? { ...tev, stages: tev.stages.slice(0, -1) } : tev;
}

/**
 * What a toon ramp reads in a token: its lit end, the brightest texel, where a surface the light
 * falls on full looks it up (the lookup is by the lit colour, so the more light, the further
 * along). A token has no light direction to look it up by.
 */
export function litEnd(ramp: RgbaImage): RgbaImage {
    let best = 0;
    let at = 0;
    for (let i = 0; i + 3 < ramp.pixels.length; i += 4) {
        const sum = (ramp.pixels[i] ?? 0) + (ramp.pixels[i + 1] ?? 0) + (ramp.pixels[i + 2] ?? 0);
        if (sum > best) [best, at] = [sum, i];
    }
    return { width: 1, height: 1, pixels: ramp.pixels.slice(at, at + 4) };
}

/** An actor model's triangles, each corner lit and its texture baked as the game lights an actor. */
export interface ActorModel {
    readonly triangles: readonly SceneTriangle[];
    readonly texture: (key: string) => TimgTexture;
}

export function actorModel(model: J3dModel, light: ActorLight): ActorModel {
    const tevs = model.materials.map(m => withoutPointLight(litTev(m.tev, light)));
    const bakes = new Map<string, () => TimgTexture>();
    const cache = new Map<string, TimgTexture>();
    /* by material, what each lookup gives a surface with no texture of its own: the one colour it reads */
    const lookups = model.materials.map(m => {
        const known = new Map<number, Rgba>();
        return (map: number): Rgba => {
            const texture = m.maps[map];
            if (texture === undefined || !(m.toonMaps.has(map) || m.sheenMaps.has(map))) return [255, 255, 255, 255];
            let c = known.get(map);
            if (!c) {
                const { image } = model.texture(texture);
                const [r = 0, g = 0, b = 0, a = 0] = (m.toonMaps.has(map) ? litEnd(image) : meanTexel(image)).pixels;
                c = [r, g, b, a];
                known.set(map, c);
            }
            return c;
        };
    });
    model.materials.forEach((m, i) => {
        const tev = tevs[i];
        const read = (map: number, image: RgbaImage): RgbaImage => (m.toonMaps.has(map) ? litEnd(image) : image);
        if (m.main && tev) bakes.set(String(i), bakedTexture(model, m, tev, m.main.texture, read));
    });
    const triangles: SceneTriangle[] = [];
    for (const t of model.triangles) {
        const mat = model.materials[t.material];
        const tev = tevs[t.material];
        if (!mat || !tev) throw new Error(`the model names material ${t.material} of ${model.materials.length}`);
        if (mat.cull === GX_CULL_ALL) continue;
        const textured = mat.main !== undefined;
        const corner = (v: ModelVertex) => cornerColour(v, tev, textured, lookups[t.material]);
        triangles.push({
            v: [corner(t.v[0]), corner(t.v[1]), corner(t.v[2])],
            texture: textured ? String(t.material) : undefined,
            transparency: mat.transparency,
            cull: mat.cull,
        });
    }
    return {
        triangles,
        texture(key) {
            const known = cache.get(key);
            if (known) return known;
            const bake = bakes.get(key);
            if (!bake) throw new Error(`the model has no texture ${key}`);
            const t = bake();
            cache.set(key, t);
            return t;
        },
    };
}

type Projected = readonly [number, number, number];

/** Model points on the view: across, up, and towards the viewer. */
export function projector({ turn, above }: ModelView = TOKEN_VIEW): (v: { x: number; y: number; z: number }) => Projected {
    const [yaw, pitch] = [(turn * Math.PI) / 180, (above * Math.PI) / 180];
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    return v => {
        const xr = v.x * cy + v.z * sy;
        const zr = -v.x * sy + v.z * cy;
        return [xr, v.y * cp - zr * sp, v.y * sp + zr * cp];
    };
}

/** What of the view a picture shows: its scale, and the point at its middle. */
export interface Frame {
    readonly scale: number;
    readonly midX: number;
    readonly midY: number;
}

/** How far a model reaches on the view. */
export function boundsOf(points: readonly Projected[]): { minX: number; maxX: number; minY: number; maxY: number } {
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of points) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }
    /* a model flat on the view is a broken read (a joint or scale of 0), not a picture */
    if (!(maxX - minX > 0) || !(maxY - minY > 0)) throw new Error(`the model spans ${maxX - minX} by ${maxY - minY} on the view`);
    return { minX, maxX, minY, maxY };
}

/** How a token frames its model: a tall figure from the shoulders up, so its face reads, or the
 * whole model, for a figure whose prop stands over its head (a staff, a pot), which the shoulders
 * framing would show alone. */
export type TokenFraming = 'shoulders' | 'whole';

/** Where the view lands in the square: the model's bounds, a tall figure's from the shoulders up unless framed whole. */
export function tokenFrame(points: readonly Projected[], framing: TokenFraming = 'shoulders'): Frame {
    const bounds = boundsOf(points);
    const { minX, maxX, maxY } = bounds;
    let { minY } = bounds;
    const spanX = maxX - minX;
    if (framing === 'shoulders' && maxY - minY > spanX * TALL) minY = maxY - spanX * SHOULDERS;
    const spanY = maxY - minY;
    return { scale: (TOKEN_SIDE - 2 * PAD) / Math.max(spanX, spanY), midX: (minX + maxX) / 2, midY: (minY + maxY) / 2 };
}

/** A triangle on the view. */
export type Corners = readonly [Projected, Projected, Projected];

/* a face's normal on the view, turned towards the viewer: as long as twice its area, so a sum of
 * several leans to the largest */
function faceNormal([a, b, c]: Corners): Projected {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    return nz < 0 ? [-nx, -ny, -nz] : [nx, ny, nz];
}

const dot = (a: Projected, b: Projected): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (n: Projected): Projected => {
    const length = Math.max(1e-4, Math.hypot(n[0], n[1], n[2]));
    return [n[0] / length, n[1] / length, n[2] / length];
};

/* the light a surface facing this way takes, as the OoT tokens light theirs */
const shadeOf = ([, y, z]: Projected): number => Math.max(0.72, Math.min(1.12, 0.78 + 0.26 * z + 0.1 * y));

/* the cosine of the angle past which two faces meet in an edge, not in a curve */
const CREASE = 0.5;

/** Each face's shade at its corners: a corner takes the mean of the faces that meet there in a
 * curve, so a low-poly cheek is as round as the game's own light makes it. */
export function cornerShades(faces: readonly Corners[]): Array<readonly [number, number, number]> {
    const sums = faces.map(faceNormal);
    const units = sums.map(unit);
    const key = (p: Projected): string => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)},${Math.round(p[2] * 100)}`;
    const meeting = new Map<string, number[]>();
    faces.forEach((f, i) => {
        for (const k of new Set(f.map(key))) {
            const known = meeting.get(k);
            if (known) known.push(i);
            else meeting.set(k, [i]);
        }
    });
    return faces.map((f, i) => {
        const own = units[i] ?? [0, 0, 1];
        const at = (p: Projected): number => {
            const sum: [number, number, number] = [0, 0, 0];
            for (const j of meeting.get(key(p)) ?? []) {
                if (dot(own, units[j] ?? own) < CREASE) continue;
                (sums[j] ?? own).forEach((v, k) => (sum[k] = (sum[k] ?? 0) + v));
            }
            return shadeOf(unit(sum));
        };
        return [at(f[0]), at(f[1]), at(f[2])];
    });
}

interface Canvas {
    width: number;
    height: number;
    depth: Float32Array;
    rgba: Uint8Array;
}

/* kept to plain numbers, no array a pixel: in QuickJS the allocations took most of a large
 * picture's time */
function drawTriangle(c: Canvas, t: SceneTriangle, p: Corners, shades: readonly [number, number, number], frame: Frame, texture: TimgTexture | undefined): void {
    const [p0, p1, p2] = p;
    const [v0, v1, v2] = t.v;
    const [s0, s1, s2] = shades;
    const x0 = c.width / 2 + (p0[0] - frame.midX) * frame.scale;
    const x1 = c.width / 2 + (p1[0] - frame.midX) * frame.scale;
    const x2 = c.width / 2 + (p2[0] - frame.midX) * frame.scale;
    const y0 = c.height / 2 - (p0[1] - frame.midY) * frame.scale;
    const y1 = c.height / 2 - (p1[1] - frame.midY) * frame.scale;
    const y2 = c.height / 2 - (p2[1] - frame.midY) * frame.scale;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-6) return;
    const img = texture?.image;
    const texels = img?.pixels;
    const bx0 = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const bx1 = Math.min(c.width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const by0 = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const by1 = Math.min(c.height - 1, Math.ceil(Math.max(y0, y1, y2)));
    const { depth, rgba } = c;
    /* a token draws each surface solid: what shows through a see-through one is its own model */
    const least = t.transparency === 'opaque' ? -1 : CUTOUT_ALPHA;
    for (let y = by0; y <= by1; y++) {
        const py = y + 0.5;
        for (let x = bx0; x <= bx1; x++) {
            const px = x + 0.5;
            const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
            if (w0 < 0) continue;
            const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
            const w2 = 1 - w0 - w1;
            if (w1 < 0 || w2 < 0) continue;
            const i = y * c.width + x;
            const z = w0 * p0[2] + w1 * p1[2] + w2 * p2[2];
            if (z < (depth[i] ?? -Infinity) - DEPTH_SLACK) continue;
            let r = 255;
            let g = 255;
            let b = 255;
            let a = 255;
            if (img && texels && texture) {
                const tx = wrapIndex(v0.u * w0 + v1.u * w1 + v2.u * w2, img.width, texture.wrapS);
                const ty = wrapIndex(v0.v * w0 + v1.v * w1 + v2.v * w2, img.height, texture.wrapT);
                const k = (ty * img.width + tx) * 4;
                r = texels[k] ?? 0;
                g = texels[k + 1] ?? 0;
                b = texels[k + 2] ?? 0;
                a = texels[k + 3] ?? 0;
            }
            if ((a * (v0.a * w0 + v1.a * w1 + v2.a * w2)) / 255 < least) continue;
            const shade = (w0 * s0 + w1 * s1 + w2 * s2) / 255;
            const at = i * 4;
            depth[i] = z;
            rgba[at] = Math.min(255, Math.round(r * (v0.r * w0 + v1.r * w1 + v2.r * w2) * shade));
            rgba[at + 1] = Math.min(255, Math.round(g * (v0.g * w0 + v1.g * w1 + v2.g * w2) * shade));
            rgba[at + 2] = Math.min(255, Math.round(b * (v0.b * w0 + v1.b * w1 + v2.b * w2) * shade));
            rgba[at + 3] = 255;
        }
    }
}

/** A model's triangles as the view shows them. */
export function facesOf(model: ActorModel, view?: ModelView): Corners[] {
    const project = projector(view);
    return model.triangles.map(({ v }) => [project(v[0]), project(v[1]), project(v[2])]);
}

/** The model on a picture of this size (`faces` its triangles on the view); undefined when nothing of it lands there. */
export function drawModel(model: ActorModel, faces: readonly Corners[], frame: Frame, { width, height }: { width: number; height: number }): RgbaImage | undefined {
    const shades = cornerShades(faces);
    const c: Canvas = { width, height, depth: new Float32Array(width * height).fill(-Infinity), rgba: new Uint8Array(width * height * 4) };
    model.triangles.forEach((t, i) => {
        const [face, shade] = [faces[i], shades[i]];
        if (face && shade) drawTriangle(c, t, face, shade, frame, t.texture === undefined ? undefined : model.texture(t.texture));
    });
    for (let i = 3; i < c.rgba.length; i += 4) if (c.rgba[i]) return { width, height, pixels: c.rgba };
    return undefined;
}

/** The token; undefined when nothing of the model lands on it. */
export function renderToken(model: ActorModel, framing: TokenFraming = 'shoulders'): RgbaImage | undefined {
    if (!model.triangles.length) return undefined;
    const faces = facesOf(model);
    return drawModel(model, faces, tokenFrame(faces.flat(), framing), { width: TOKEN_SIDE, height: TOKEN_SIDE });
}
