import { guard, guardNotNull } from '@mabelguide/sdk';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { ShownMap } from '../../gamecube/j3d-material.js';
import { readJ3d, type Blend, type J3dModel, type ModelMaterial, type ModelVertex } from '../../gamecube/j3d.js';
import { bakedTexture, cornerColour, meanTexel, type SceneTriangle } from './scenery.js';

/*
 * A model of Nintendo's own kind (J3D) as triangles in the world, each with its material's
 * texture baked: water by the dimmer of its copies, and ground that turns from one texture to
 * another in steps. Super Mario Sunshine's stages and Pikmin 2's areas are drawn with it.
 */

const GX_CULL_ALL = 3;
const BLEND_STEPS = 8;
/* what a mixing step takes: the texture's colour, and how opaque the corner is, as a colour and as an alpha */
const TEXEL_COLOUR = 8;
const RAS_ALPHA_AS_COLOUR = 11;
const RAS_ALPHA = 5;

const brightness = ({ image }: TimgTexture): number => image.pixels.reduce((sum, v) => sum + v, 0) / image.pixels.length;

/* The light water adds is drawn copy by copy: most waters fade far off, a few turn to glare. A map
 * looks from far above and is there to show what lies under the water, so it takes the dimmer. */
function dimmest(model: J3dModel): (index: number) => TimgTexture {
    const known = new Map<number, TimgTexture>();
    return index => {
        const before = known.get(index);
        if (before) return before;
        const [near, far] = [model.texture(index), model.farTexture(index)];
        const dimmer = brightness(far) < brightness(near) ? far : near;
        known.set(index, dimmer);
        return dimmer;
    };
}

/** A model and its textures as the dimmer of their copies. */
export interface Drawn {
    readonly model: J3dModel;
    readonly dim: (index: number) => TimgTexture;
    /** the most texels a side of a baked texture keeps; undefined for the usual */
    readonly side: number | undefined;
    /** the same model read for the other texture of each ground that mixes two */
    readonly other?: J3dModel;
}

export const drawn = (model: J3dModel, side?: number): Drawn => ({ model, dim: dimmest(model), side });

/**
 * A model whose materials keep their own texture in the first map, and a second ground's in
 * another, each laid by places of its own: where the second covers most, its places are used.
 */
export function drawnTwice(data: Uint8Array): Drawn {
    const own = (): number => 0;
    const second: ShownMap = tev => tev.stages.filter(s => s.colorIn.includes(TEXEL_COLOUR) && s.colorIn.includes(RAS_ALPHA_AS_COLOUR)).at(-1)?.texMap ?? 0;
    return { ...drawn(readJ3d(data, own)), other: readJ3d(data, second) };
}

/**
 * A material's texture, baked. Water is two textures sliding over each other, each at coordinates
 * of its own, so the second has no place against the first: it gives its mean colour all over.
 */
function surfaceTexture({ model, dim, side }: Drawn, mat: ModelMaterial, texture: number, blend: number): () => TimgTexture {
    const main = mat.main?.texCoord;
    const first = mat.tev.stages.find(s => mat.maps[s.texMap] === texture)?.texCoord;
    const apart = new Set(mat.tev.stages.filter(s => mat.coords[s.texCoord] !== main || (mat.transparency === 'translucent' && s.texCoord !== first)).map(s => s.texMap));
    const seen = mat.transparency === 'translucent' && !isPlain(mat.blend) ? { ...model, texture: dim } : model;
    return bakedTexture(seen, mat, mat.tev, texture, (map, image) => (apart.has(map) ? meanTexel(image) : image), [255, 255, 255, blend], side);
}

/* mixed by its alpha with what is behind, or no mixing set at all */
const isPlain = (b: Blend | undefined): boolean => b === undefined || b.mode === 0 || (b.mode === 1 && b.src === 4 && b.dst === 5);

/* Ground that turns from grass to sand mixes two textures by how opaque its corners are, though it
 * hides what is behind it. Baked at a few steps of that, each triangle takes the nearest. */

const blends = (mat: ModelMaterial): boolean =>
    mat.transparency === 'opaque' && mat.alpha === 'vertex' && mat.tev.stages.length > 1 && mat.tev.stages.some(s => s.colorIn.includes(RAS_ALPHA_AS_COLOUR) || s.alphaIn.includes(RAS_ALPHA));

function blendStep(mat: ModelMaterial, [a, b, c]: readonly [ModelVertex, ModelVertex, ModelVertex]): number {
    return blends(mat) ? Math.round(((a.a + b.a + c.a) / 3 / 255) * BLEND_STEPS) : BLEND_STEPS;
}

export interface Drawing {
    /** where a corner stands in the world */
    readonly stand?: (v: ModelVertex) => ModelVertex;
    /** which of the model's joints are drawn */
    readonly draws?: (joint: string) => boolean;
}

/** Adds a model to a scenery; `source` names it in its textures' keys. */
export function drawModel(to: { readonly triangles: SceneTriangle[]; readonly textures: Map<string, () => TimgTexture> }, source: string, from: Drawn, { stand = v => v, draws = () => true }: Drawing = {}): void {
    from.model.triangles.forEach((first, i) => {
        const own = from.model.materials[first.material];
        guardNotNull(own, () => `${source} names material ${first.material}`);
        const step = blendStep(own, first.v);
        const model = from.other && step < BLEND_STEPS / 2 ? from.other : from.model;
        const t = model.triangles[i];
        const mat = model.materials[first.material];
        guard(t !== undefined && mat !== undefined, 'a model read twice has the same triangles');
        if (mat.cull === GX_CULL_ALL || !draws(model.joints[t.joint] ?? '')) return;
        const textured = mat.main !== undefined;
        const corner = (v: ModelVertex): ModelVertex => cornerColour(stand(v), mat.tev, textured);
        const key = `${source}/${t.material}/${step}`;
        if (mat.main && !to.textures.has(key)) to.textures.set(key, surfaceTexture({ ...from, model }, mat, mat.main.texture, (255 * step) / BLEND_STEPS));
        to.triangles.push({
            v: [corner(t.v[0]), corner(t.v[1]), corner(t.v[2])],
            texture: textured ? key : undefined,
            transparency: mat.transparency,
            cull: mat.cull,
            blend: mat.transparency === 'translucent' && !isPlain(mat.blend) ? mat.blend : undefined,
        });
    });
}
