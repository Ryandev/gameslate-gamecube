/*! Derived from zeldaret/tww (CC0-1.0): how the game lights an actor's materials (dScnKy_env_light_c::settingTevStruct's actor colours, setLightTevColorType_sub's point-light stage, named by TEV colour 3's alpha and cut when no point light reaches the actor) */
import type { RgbaImage } from '../../gamecube/bti.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { J3dModel, ModelVertex } from '../../gamecube/j3d.js';
import type { TevSetup } from '../../gamecube/tev.js';
import type { ActorLight } from './dzx.js';
import { CUTOUT_ALPHA, wrapIndex } from './render.js';
import { bakedTexture, cornerColour, litTev, type SceneTriangle } from './scenery.js';

/*
 * An actor's map token (`actors/<slug>.webp`): its model in the pose its joints hold at rest,
 * lit as the game lights an actor (its materials' TEV with the palette's actor colours in C0 and
 * K0, setLightTevColorType), seen from a little above and to one side and framed to its bounds, as
 * gameslate-shipofharkinian's OoT tokens are (plugin/zelda/tools/token.ts, this project's own MIT
 * code: its view, framing and flat face shade).
 *
 * An actor's toon ramp is a texture looked up by the lit colour (a generated coordinate): a token
 * has no light to look it up by, so it reads the ramp's lit end (`litEnd`). The stage that adds a
 * point light's colour through the ramp (K1) is cut, as setLightTevColorType_sub cuts it for an
 * actor no point light reaches: a token stands in no room's light.
 */

export const TOKEN_SIDE = 128;
const PAD = 8;
const YAW = (-24 * Math.PI) / 180;
const PITCH = (18 * Math.PI) / 180;
const [CY, SY, CP, SP] = [Math.cos(YAW), Math.sin(YAW), Math.cos(PITCH), Math.sin(PITCH)];
/* a figure taller than this many times its width is framed from the shoulders up, so its face reads */
const TALL = 1.45;
const SHOULDERS = 1.25;
/* how far behind what's drawn a pixel may be and still be drawn: a decal over its surface */
const DEPTH_SLACK = 0.25;
const GX_CULL_ALL = 3;

/* GXTevKColorSel's K1 */
const KCSEL_K1 = 13;

/* the TEV colour whose alpha names the point light's stage, plus one */
const POINT_LIGHT_REG = 3;

/**
 * The material's TEV without the point light's stage, as setLightTevColorType_sub leaves an
 * actor no point light reaches: TEV colour 3's alpha, less one, names the stage, which must take
 * K1, and the material is cut to the stages before it.
 */
export function withoutPointLight(tev: TevSetup): TevSetup {
    const named = (tev.registers[POINT_LIGHT_REG]?.[3] ?? 0) - 1;
    return named >= 0 && tev.stages[named]?.kColorSel === KCSEL_K1 ? { ...tev, stages: tev.stages.slice(0, named) } : tev;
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
    model.materials.forEach((m, i) => {
        const tev = tevs[i];
        if (m.main && tev) bakes.set(String(i), bakedTexture(model, m, tev, m.main.texture, litEnd));
    });
    const triangles: SceneTriangle[] = [];
    for (const t of model.triangles) {
        const mat = model.materials[t.material];
        const tev = tevs[t.material];
        if (!mat || !tev) throw new Error(`the model names material ${t.material} of ${model.materials.length}`);
        if (mat.cull === GX_CULL_ALL) continue;
        const textured = mat.main !== undefined;
        const corner = (v: ModelVertex) => cornerColour(v, tev, textured);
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

/** A model point on the view: across, up, and towards the viewer. */
export function project(v: { x: number; y: number; z: number }): Projected {
    const xr = v.x * CY + v.z * SY;
    const zr = -v.x * SY + v.z * CY;
    return [xr, v.y * CP - zr * SP, v.y * SP + zr * CP];
}

interface Frame {
    scale: number;
    midX: number;
    midY: number;
}

/** How a token frames its model: a tall figure from the shoulders up, so its face reads, or the
 * whole model, for a figure whose prop stands over its head (a staff, a pot), which the shoulders
 * framing would show alone. */
export type TokenFraming = 'shoulders' | 'whole';

/** Where the view lands in the square: the model's bounds, a tall figure's from the shoulders up unless framed whole. */
export function tokenFrame(points: readonly Projected[], framing: TokenFraming = 'shoulders'): Frame {
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of points) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }
    const spanX = maxX - minX;
    /* a model flat on the view is a broken read (a joint or scale of 0), not a picture */
    if (!(spanX > 0) || !(maxY - minY > 0)) throw new Error(`the model spans ${spanX} by ${maxY - minY} on the view`);
    if (framing === 'shoulders' && maxY - minY > spanX * TALL) minY = maxY - spanX * SHOULDERS;
    const spanY = maxY - minY;
    return { scale: (TOKEN_SIDE - 2 * PAD) / Math.max(spanX, spanY), midX: (minX + maxX) / 2, midY: (minY + maxY) / 2 };
}

/* flat shade from the face's normal on the view, as the OoT tokens light theirs */
function faceShade(p: readonly Projected[]): number {
    const [a, b, c] = p;
    if (!a || !b || !c) return 1;
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nl = Math.max(1e-4, Math.hypot(nx, ny, nz));
    return Math.max(0.72, Math.min(1.12, 0.78 + 0.26 * Math.abs(nz / nl) + 0.1 * (ny / nl)));
}

interface Canvas {
    depth: Float32Array;
    rgba: Uint8Array;
}

const lerp = (v: SceneTriangle['v'], k: keyof ModelVertex, w: readonly [number, number, number]): number => v[0][k] * w[0] + v[1][k] * w[1] + v[2][k] * w[2];

function drawTriangle(c: Canvas, t: SceneTriangle, frame: Frame, texture: TimgTexture | undefined): void {
    const p = t.v.map(project);
    const sx = p.map(([x]) => TOKEN_SIDE / 2 + (x - frame.midX) * frame.scale);
    const sy = p.map(([, y]) => TOKEN_SIDE / 2 - (y - frame.midY) * frame.scale);
    const [x0, x1, x2] = [sx[0] ?? 0, sx[1] ?? 0, sx[2] ?? 0];
    const [y0, y1, y2] = [sy[0] ?? 0, sy[1] ?? 0, sy[2] ?? 0];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-6) return;
    const shade = faceShade(p) / 255;
    const img = texture?.image;
    const bx0 = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const bx1 = Math.min(TOKEN_SIDE - 1, Math.ceil(Math.max(x0, x1, x2)));
    const by0 = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const by1 = Math.min(TOKEN_SIDE - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = by0; y <= by1; y++) {
        for (let x = bx0; x <= bx1; x++) {
            const [px, py] = [x + 0.5, y + 0.5];
            const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
            const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
            const w: [number, number, number] = [w0, w1, 1 - w0 - w1];
            if (w[0] < 0 || w[1] < 0 || w[2] < 0) continue;
            const i = y * TOKEN_SIDE + x;
            const z = w[0] * (p[0]?.[2] ?? 0) + w[1] * (p[1]?.[2] ?? 0) + w[2] * (p[2]?.[2] ?? 0);
            if (z < (c.depth[i] ?? -Infinity) - DEPTH_SLACK) continue;
            let texel = [255, 255, 255, 255];
            if (img && texture) {
                const tx = wrapIndex(lerp(t.v, 'u', w), img.width, texture.wrapS);
                const ty = wrapIndex(lerp(t.v, 'v', w), img.height, texture.wrapT);
                const k = (ty * img.width + tx) * 4;
                texel = [img.pixels[k] ?? 0, img.pixels[k + 1] ?? 0, img.pixels[k + 2] ?? 0, img.pixels[k + 3] ?? 0];
            }
            const alpha = ((texel[3] ?? 0) * lerp(t.v, 'a', w)) / 255;
            /* a token draws each surface solid: what shows through a see-through one is its own model */
            if (t.transparency !== 'opaque' && alpha < CUTOUT_ALPHA) continue;
            const lit = (k: 0 | 1 | 2, ch: 'r' | 'g' | 'b') => Math.min(255, Math.round((texel[k] ?? 0) * lerp(t.v, ch, w) * shade));
            c.depth[i] = z;
            c.rgba.set([lit(0, 'r'), lit(1, 'g'), lit(2, 'b'), 255], i * 4);
        }
    }
}

/** The token; undefined when nothing of the model lands on it. */
export function renderToken(model: ActorModel, framing: TokenFraming = 'shoulders'): RgbaImage | undefined {
    if (!model.triangles.length) return undefined;
    const frame = tokenFrame(model.triangles.flatMap(t => t.v.map(project)), framing);
    const c: Canvas = { depth: new Float32Array(TOKEN_SIDE * TOKEN_SIDE).fill(-Infinity), rgba: new Uint8Array(TOKEN_SIDE * TOKEN_SIDE * 4) };
    for (const t of model.triangles) drawTriangle(c, t, frame, t.texture === undefined ? undefined : model.texture(t.texture));
    for (let i = 3; i < c.rgba.length; i += 4) if (c.rgba[i]) return { width: TOKEN_SIDE, height: TOKEN_SIDE, pixels: c.rgba };
    return undefined;
}
