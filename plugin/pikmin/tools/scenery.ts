import { guard, guardNotNull } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import { bakeTev, evaluateTev, type Rgba, type TevSetup } from '../../gamecube/tev.js';
import { shrink } from '../../wind-waker/tools/mesh.js';
import { cornerColour, meanTexel, type SceneTriangle, type Scenery } from '../../wind-waker/tools/scenery.js';
import { movedCoords, type ModMaterial } from './mod-material.js';
import { shownStage, type ModModel } from './mod.js';

/*
 * What an area looks like by day: its model as triangles in the world, each with its material's
 * texture baked. The clouds' shadows drift over the ground as two more textures, laid by
 * coordinates of their own, so they have no place against the ground's: they give their mean all
 * over.
 */

/* on a page of a whole area a texture is a few dozen points across, so it is mixed smaller: mixing is most of a map's time */
const MIXED_SIDE = 128;
/* a stage that reads no map: it sees white */
const NO_MAP = 0xff;

type Curve = readonly [from: Rgba, to: Rgba];
const BLACK: Rgba = [0, 0, 0, 0];
const FULL: Rgba = [255, 255, 255, 255];
/* one of each way a channel could lean on another, or bend */
const PROBES: readonly Rgba[] = [[255, 0, 0, 255], [0, 255, 0, 0], [0, 0, 255, 128], [128, 64, 192, 255]];
const colourOf = ({ pixels: [r, g, b, a] }: RgbaImage): Rgba => [r ?? 0, g ?? 0, b ?? 0, a ?? 0];
const along = ([from, to]: Curve, k: number, value: number): number => (from[k] ?? 0) + (((to[k] ?? 0) - (from[k] ?? 0)) * value) / 255;

/**
 * What a mix makes of its one changing texture, where every channel only runs from one shade to
 * another: most of a level's do, and then a few points say all of them. `fixed`: per map, its one
 * colour, or undefined for the texture itself.
 */
export function straightMix(tev: TevSetup, fixed: readonly (Rgba | undefined)[]): Curve | undefined {
    const at = (texel: Rgba): Rgba => evaluateTev(tev, i => fixed[tev.stages[i]?.texMap ?? NO_MAP] ?? texel, FULL);
    const curve: Curve = [at(BLACK), at(FULL)];
    return PROBES.every(p => at(p).every((v, k) => Math.abs(v - along(curve, k, p[k] ?? 0)) <= 1)) ? curve : undefined;
}

function recoloured({ width, height, pixels }: RgbaImage, curve: Curve): RgbaImage {
    const shades = [0, 1, 2, 3].map(k => Uint8Array.from({ length: 256 }, (_, v) => Math.round(along(curve, k, v))));
    const [r, g, b, a] = shades;
    guard(r !== undefined && g !== undefined && b !== undefined && a !== undefined, 'a colour has four channels');
    const out = new Uint8Array(pixels.length);
    for (let i = 0; i < pixels.length; i += 4) {
        out[i] = r[pixels[i] ?? 0] ?? 0;
        out[i + 1] = g[pixels[i + 1] ?? 0] ?? 0;
        out[i + 2] = b[pixels[i + 2] ?? 0] ?? 0;
        out[i + 3] = a[pixels[i + 3] ?? 0] ?? 0;
    }
    return { width, height, pixels: out };
}

/** Mixes a material's textures as the game does, laid by the first one's coordinates. */
function mixer(model: ModModel): (mat: ModMaterial, main: { readonly map: number; readonly coord: number }) => TimgTexture {
    const means = new Map<number, RgbaImage>();
    const small = new Map<number, RgbaImage>();
    const once = (held: Map<number, RgbaImage>, attribute: number, make: (image: RgbaImage) => RgbaImage): RgbaImage => {
        const known = held.get(attribute);
        if (known) return known;
        const made = make(model.texture(attribute).image);
        held.set(attribute, made);
        return made;
    };
    return (mat, main) => {
        const { tev } = mat;
        const attribute = mat.maps[main.map];
        guardNotNull(tev, 'a textured material has its mixing');
        guardNotNull(attribute, 'a textured material names its texture');
        const own = mat.coords.get(main.coord)?.set;
        const maps = mat.maps.map((a, map) => {
            const laidBy = tev.stages.find(s => s.texMap === map)?.texCoord;
            return laidBy !== undefined && mat.coords.get(laidBy)?.set === own ? once(small, a, image => shrink(image, MIXED_SIDE)) : once(means, a, meanTexel);
        });
        const image = once(small, attribute, i => shrink(i, MIXED_SIDE));
        /* the maps that are the same all over give their one colour; the rest change point by point */
        const plain = maps.every(m => m === image || m.width * m.height === 1);
        const curve = plain ? straightMix(tev, maps.map(m => (m === image ? undefined : colourOf(m)))) : undefined;
        return { ...model.texture(attribute), image: curve ? recoloured(image, curve) : bakeTev(tev, image, maps) };
    };
}

function lit(v: ModelVertex, mat: ModMaterial): ModelVertex {
    const [r, g, b] = mat.colourFromVertex ? [v.r, v.g, v.b] : mat.colour;
    return { ...v, r, g, b, a: mat.alphaFromVertex ? v.a : mat.colour[3] };
}

export interface Placing {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    /** which way it faces, in radians: 0 to +z, growing to +x */
    readonly facing: number;
}

function stood(v: ModelVertex, at: Placing | undefined): ModelVertex {
    if (!at) return v;
    const [s, c] = [Math.sin(at.facing), Math.cos(at.facing)];
    return { ...v, x: c * v.x + s * v.z + at.x, y: v.y + at.y, z: -s * v.x + c * v.z + at.z };
}

/** A model's scenery; `source` names it in its textures' keys. */
export function modScenery(source: string, model: ModModel, at?: Placing): Scenery {
    const textures = new Map<string, () => TimgTexture>();
    const mix = mixer(model);
    const looks = model.materials.map((mat, i) => {
        const main = shownStage(mat);
        if (!main) return { mat, key: undefined, matrix: undefined };
        const key = `${source}/${i}`;
        let made: TimgTexture | undefined;
        textures.set(key, () => (made ??= mix(mat, main)));
        return { mat, key, matrix: mat.coords.get(main.coord)?.matrix };
    });
    const triangles: SceneTriangle[] = [];
    for (const { v, material, cull } of model.triangles) {
        const look = looks[material];
        guardNotNull(look, () => `${source} draws with material ${material}, which it hasn't`);
        const { mat, key, matrix } = look;
        if (mat.glow) continue;
        const corner = (p: ModelVertex): ModelVertex => {
            const placed = lit(movedCoords(stood(p, at), matrix), mat);
            return mat.tev ? cornerColour(placed, mat.tev, key !== undefined) : placed;
        };
        triangles.push({ v: [corner(v[0]), corner(v[1]), corner(v[2])], texture: key, transparency: mat.transparency, cull });
    }
    return { triangles, textures };
}
