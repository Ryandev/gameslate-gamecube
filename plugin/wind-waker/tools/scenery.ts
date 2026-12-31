/*! Derived from zeldaret/tww (CC0-1.0): a room's background models and their order (daBg_c::createHeap's model names, .bmd before .bdl), and where they stand (daBg_c::create: transS, then YrotM by the room's MULT entry), and how the game lights them (dScnKy_env_light_c::setLightTevColorType) */
import type { RgbaImage } from '../../gamecube/bti.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { RarcFiles } from '../../gamecube/rarc.js';
import { readJ3d, type Blend, type J3dModel, type ModelMaterial, type ModelVertex, type Transparency } from '../../gamecube/j3d.js';
import { bakeTev, rasterShade, untexturedColour, type Rgba, type TevSetup } from '../../gamecube/tev.js';
import type { BgLight, RoomPlacement } from './dzx.js';

/*
 * What a room looks like, for its textured map: its background models (daBg_c's four, model to
 * model3) as triangles in the world, each with its texture. The second (model1) holds the sea's
 * surface around an island and the water of a room, and in some rooms an untextured backdrop far
 * past the room: its untextured solid materials are left out. The fourth (model3) holds small
 * effects (shafts of light) a map leaves out.
 *
 * A surface's look is its material's TEV with the room's light palette in C0 and K0, as the game
 * loads them (dScnKy_env_light_c::setLightTevColorType): its main texture baked at full light,
 * and each corner's colour the share of that light its own colour lets through.
 */

export interface SceneTriangle {
    readonly v: readonly [ModelVertex, ModelVertex, ModelVertex];
    /** a key into the scenery's textures (baked); undefined for an untextured surface */
    readonly texture: string | undefined;
    readonly transparency: Transparency;
    /** GXCullMode: 0 none (seen from both sides), 1 front, 2 back */
    readonly cull: number;
    /** how a see-through surface joins what is under it; undefined for the plain way, by its alpha */
    readonly blend?: Blend | undefined;
}

export interface Scenery {
    readonly triangles: readonly SceneTriangle[];
    /** each texture, decoded when first asked for */
    readonly textures: ReadonlyMap<string, () => TimgTexture>;
}

/** The background models daBg_c loads, in its order; for each, the .bmd wins over the .bdl. */
const BG_MODELS = ['model', 'model1', 'model2', 'model3'] as const;
const WATER_MODEL = 'model1';
const EFFECTS_MODEL = 'model3';
const GX_CULL_ALL = 3;

const ANGLE = Math.PI / 0x8000;

/** A model's vertex where the room's MULT entry stands it: turned about the vertical, then moved. */
export function placeVertex(v: ModelVertex, p: RoomPlacement | undefined): ModelVertex {
    if (!p) return v;
    const c = Math.cos(p.angle * ANGLE);
    const s = Math.sin(p.angle * ANGLE);
    return { ...v, x: c * v.x + s * v.z + p.x, z: -s * v.x + c * v.z + p.z };
}

/** A material's TEV with the model's light palette loaded, as setLightTevColorType loads it. */
export function litTev(tev: TevSetup, light: BgLight): TevSetup {
    const [c0, , , prev] = tev.registers;
    const [k0] = tev.konst;
    return {
        ...tev,
        registers: [[...light.c0, c0?.[3] ?? 0], tev.registers[1] ?? [0, 0, 0, 0], tev.registers[2] ?? [0, 0, 0, 0], prev ?? [0, 0, 0, 0]],
        konst: [[...light.k0, k0?.[3] ?? 0], ...tev.konst.slice(1)],
    };
}

/**
 * What a sheen reads: its mean texel, all over. The game looks it up by which way the
 * surface faces, so sampled as if it lay on the surface it would paint a pale spot there.
 */
export function meanTexel({ pixels }: RgbaImage): RgbaImage {
    const sums = [0, 0, 0, 0];
    pixels.forEach((v, i) => (sums[i % 4] = (sums[i % 4] ?? 0) + v));
    return { width: 1, height: 1, pixels: Uint8Array.from(sums, s => Math.round(s / (pixels.length / 4))) };
}

/** A material's main texture baked through its TEV, decoded and baked when first asked for. */
export function bakedTexture(model: J3dModel, mat: ModelMaterial, tev: TevSetup, texture: number, read = (_map: number, image: RgbaImage): RgbaImage => image, ras?: Rgba, side?: number): () => TimgTexture {
    let baked: TimgTexture | undefined;
    return () => {
        if (baked) return baked;
        const main = model.texture(texture);
        /* `read`: what a map gives where the light it's looked up by is fixed (an actor's token) */
        const maps = mat.maps.map((m, k) => {
            if (m === undefined) return undefined;
            const { image } = model.texture(m);
            return mat.sheenMaps.has(k) ? meanTexel(image) : read(k, image);
        });
        baked = { ...main, image: bakeTev(tev, main.image, maps, ras, side) };
        return baked;
    };
}

export const cornerColour = (v: ModelVertex, tev: TevSetup, textured: boolean, texel?: (map: number) => Rgba): ModelVertex => {
    const ras: Rgba = [v.r, v.g, v.b, v.a];
    const [r, g, b, a] = textured ? rasterShade(tev, ras) : untexturedColour(tev, ras, texel);
    return { ...v, r, g, b, a };
};

/** A room's scenery from its archive's files, lit by its light palette; `source` names the room
 * in texture keys, unique among the rooms drawn together. */
const modelFile = (files: RarcFiles, name: string): Uint8Array | undefined => files.get(`bmd/${name}.bmd`) ?? files.get(`bdl/${name}.bdl`);

/** Whether a room has a model drawing its scenery: a sea sector whose island an actor draws (the
 * Tower of the Gods) has collision alone. */
export const hasScenery = (files: RarcFiles): boolean => BG_MODELS.some(name => name !== EFFECTS_MODEL && modelFile(files, name) !== undefined);

export function roomScenery(source: string, files: RarcFiles, placement: RoomPlacement | undefined, light: readonly BgLight[]): Scenery {
    const triangles: SceneTriangle[] = [];
    const textures = new Map<string, () => TimgTexture>();
    BG_MODELS.forEach((name, index) => {
        if (name === EFFECTS_MODEL) return;
        const data = modelFile(files, name);
        /* daBg_c loads each model only when the room has it: a room may hold collision alone */
        if (!data) return;
        const bg = light[index];
        if (!bg) throw new Error(`${source} has no light palette for its ${name}`);
        const model = readJ3d(data);
        const tevs = model.materials.map(m => litTev(m.tev, bg));
        model.materials.forEach((m, i) => {
            const tev = tevs[i];
            if (m.main && tev) textures.set(`${source}/${name}/${i}`, bakedTexture(model, m, tev, m.main.texture));
        });
        for (const t of model.triangles) {
            const mat = model.materials[t.material];
            const tev = tevs[t.material];
            if (!mat || !tev) throw new Error(`${source}'s ${name} names material ${t.material}`);
            if (mat.cull === GX_CULL_ALL) continue;
            if (name === WATER_MODEL && !mat.main && mat.transparency !== 'translucent') continue;
            /* see-through with no alpha in any corner: the TEV alone shows it (the sea's surface) */
            if (mat.transparency === 'translucent' && t.v.every(v => v.a === 0)) continue;
            const textured = mat.main !== undefined;
            const corner = (v: ModelVertex) => cornerColour(placeVertex(v, placement), tev, textured);
            triangles.push({
                v: [corner(t.v[0]), corner(t.v[1]), corner(t.v[2])],
                texture: textured ? `${source}/${name}/${t.material}` : undefined,
                transparency: mat.transparency,
                cull: mat.cull,
            });
        }
    });
    return { triangles, textures };
}

/** Several rooms' scenery as one. */
export const joinScenery = (parts: readonly Scenery[]): Scenery => ({
    triangles: parts.flatMap(p => p.triangles),
    textures: new Map(parts.flatMap(p => [...p.textures])),
});

const GX_CULL_NONE = 0;
const GX_CULL_FRONT = 1;

/**
 * The unit normal of the side a triangle shows: GX's front faces wind clockwise seen from the
 * front, so (c − a) × (b − a); a material that culls its front shows its back, and one that culls
 * nothing shows whichever side faces up. Undefined for a triangle with no area.
 */
export function shownNormal(t: SceneTriangle): { x: number; y: number; z: number } | undefined {
    const [a, b, c] = t.v;
    const [ux, uy, uz] = [c.x - a.x, c.y - a.y, c.z - a.z];
    const [vx, vy, vz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    let x = uy * vz - uz * vy;
    let y = uz * vx - ux * vz;
    let z = ux * vy - uy * vx;
    const len = Math.hypot(x, y, z);
    if (len < 1e-6) return undefined;
    const flip = t.cull === GX_CULL_FRONT || (t.cull === GX_CULL_NONE && y < 0) ? -1 : 1;
    x *= flip / len;
    y *= flip / len;
    z *= flip / len;
    return { x, y, z };
}

/** Whether a triangle reaches into a floor's height band [lo, hi): some of it at or over lo, some under hi. */
export function inBand(t: SceneTriangle, band: readonly [number, number] | undefined): boolean {
    if (!band) return true;
    const [a, b, c] = t.v;
    return Math.max(a.y, b.y, c.y) >= band[0] && Math.min(a.y, b.y, c.y) < band[1];
}
