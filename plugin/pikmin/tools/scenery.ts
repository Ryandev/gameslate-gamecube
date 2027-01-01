import { guard, guardNotNull } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import { bakeTev, evaluateTev, type Rgba, type TevSetup } from '../../gamecube/tev.js';
import { shrink } from '../../wind-waker/tools/mesh.js';
import { wrapIndex } from '../../wind-waker/tools/render.js';
import { cornerColour, meanTexel, type SceneTriangle, type Scenery } from '../../wind-waker/tools/scenery.js';
import { movedCoords, type CoordMatrix, type ModMaterial } from './mod-material.js';
import { shownStage, type ModModel } from './mod.js';

/*
 * What an area looks like by day: its model as triangles in the world, each with its material's
 * texture baked. The clouds' shadows drift over the ground as two more textures, laid by
 * coordinates of their own, so they have no place against the ground's: they give their mean all
 * over. The light on water moves too: it stands still here, as it is when the area opens.
 */

/* on a page of a whole area a texture is a few dozen points across, so it is mixed smaller: mixing is most of a map's time */
const MIXED_SIDE = 128;
/* a stage that reads no map: it sees white */
const NO_MAP = 0xff;
const GX_REPEAT = 1;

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

const GLITTER_SIDE = 1024;
/*
 * A whole area's page shows the water far smaller than the screen the game is played on, and its
 * lines of light would be thinner than a point: they are laid this many times larger.
 */
const GLITTER_LARGER = 2;
const SHADES = 256;

/** Along one side of the tile, for each point: the texel before it, the one after, and how far between. */
function readAlong(size: number, wrap: number, times: number, move: number): { readonly from: Uint16Array; readonly to: Uint16Array; readonly part: Float32Array } {
    const [from, to, part] = [new Uint16Array(GLITTER_SIDE), new Uint16Array(GLITTER_SIDE), new Float32Array(GLITTER_SIDE)];
    for (let i = 0; i < GLITTER_SIDE; i++) {
        const at = (((i + 0.5) / GLITTER_SIDE) * times + move) * size - 0.5;
        const before = Math.floor(at);
        from[i] = wrapIndex((before + 0.5) / size, size, wrap);
        to[i] = wrapIndex((before + 1.5) / size, size, wrap);
        part[i] = at - before;
    }
    return { from, to, part };
}

/** A grey texture's shades over the tile, laid `across` by `down` times in it. */
function shadesOver({ image: { width, height, pixels }, wrapS, wrapT }: TimgTexture, [across, down]: readonly [number, number], [moveX, moveY]: readonly [number, number]): Uint8Array {
    const [x, y] = [readAlong(width, wrapS, across, moveX), readAlong(height, wrapT, down, moveY)];
    const grey = new Uint8Array(width * height);
    for (let i = 0; i < grey.length; i++) grey[i] = pixels[i * 4] ?? 0;
    const out = new Uint8Array(GLITTER_SIDE * GLITTER_SIDE);
    for (let v = 0; v < GLITTER_SIDE; v++) {
        const [top, bottom, ky] = [(y.from[v] ?? 0) * width, (y.to[v] ?? 0) * width, y.part[v] ?? 0];
        for (let u = 0; u < GLITTER_SIDE; u++) {
            const left = x.from[u] ?? 0;
            const right = x.to[u] ?? 0;
            const kx = x.part[u] ?? 0;
            const above = (grey[top + left] ?? 0) * (1 - kx) + (grey[top + right] ?? 0) * kx;
            const below = (grey[bottom + left] ?? 0) * (1 - kx) + (grey[bottom + right] ?? 0) * kx;
            out[v * GLITTER_SIDE + u] = above * (1 - ky) + below * ky;
        }
    }
    return out;
}

/**
 * One still frame of the light on water: two sizes of one grey texture, one taken from the other,
 * each moving its own way in the game. The tile is once the larger, and the smaller a whole number
 * of times, so that tiles join. It is white all over and its alpha says how much
 * is added, so a drawer that only lays one thing over another shows it too. The chip leaves out
 * what comes to a middling strength once a corner's own fading (`fade`, the mean) is counted.
 */
function glitter(model: ModModel, mat: ModMaterial, coarse: CoordMatrix, fade: number): TimgTexture {
    const { tev, light } = mat;
    guard(tev !== undefined && light !== undefined, 'only a light on water is drawn as one');
    const [first, second, ...more] = mat.maps.map((attribute, map) => {
        const [sx = 1, , moveX = 0, , sy = 1, moveY = 0] = mat.coords.get(tev.stages.find(s => s.texMap === map)?.texCoord ?? NO_MAP)?.matrix ?? [];
        const times = (scale: number, tile: number): number => Math.max(1, Math.round(scale / tile));
        return shadesOver(model.texture(attribute), [times(sx, coarse[0]), times(sy, coarse[4])], [moveX, moveY]);
    });
    guard(first !== undefined && second !== undefined && more.length === 0, 'a light on water is two textures');
    const added = (one: number, two: number): number => {
        const [r, , , a] = evaluateTev(tev, i => (tev.stages[i]?.texMap === 0 ? [one, one, one, one] : [two, two, two, two]), FULL);
        return light.shows((a * fade) / 255) ? (a * r) / 255 : 0;
    };
    /* each pair of shades is mixed once */
    const known = new Uint8Array(SHADES * SHADES);
    const mixes = new Uint8Array(SHADES * SHADES);
    const pixels = new Uint8Array(GLITTER_SIDE * GLITTER_SIDE * 4).fill(255);
    for (let i = 0; i < first.length; i++) {
        const one = first[i] ?? 0;
        const two = second[i] ?? 0;
        const pair = one * SHADES + two;
        if (known[pair] === 0) mixes[pair] = added(one, two);
        known[pair] = 1;
        pixels[i * 4 + 3] = mixes[pair] ?? 0;
    }
    return { image: { width: GLITTER_SIDE, height: GLITTER_SIDE, pixels }, wrapS: GX_REPEAT, wrapT: GX_REPEAT };
}

/** How far a material's corners let it through, on the mean of the ground they cover. */
function fadeOf(model: ModModel, material: number): number {
    let [sum, covered] = [0, 0];
    for (const { v: [a, b, c], material: own } of model.triangles) {
        if (own !== material) continue;
        const area = Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z));
        sum += (area * (a.a + b.a + c.a)) / 3;
        covered += area;
    }
    return covered === 0 ? 255 : sum / covered;
}

/** The larger of the two sizes a light on water is laid in: the tile's. */
function coarsest(mat: ModMaterial): CoordMatrix {
    const [first, ...rest] = [...mat.coords.values()].flatMap(c => (c.matrix ? [c.matrix] : []));
    guardNotNull(first, 'a light on water moves over it');
    return rest.reduce<CoordMatrix>((a, b) => [Math.min(a[0], b[0]), 0, 0, 0, Math.min(a[4], b[4]), 0], [first[0], 0, 0, 0, first[4], 0]);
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

/** What a surface with no place on its texture gives of it: the mean all over, for it only mirrors it. */
function mirrored(model: ModModel): (mat: ModMaterial) => (map: number) => Rgba {
    const means = new Map<number, Rgba>();
    return mat => map => {
        const attribute = mat.maps[map];
        if (attribute === undefined) return FULL;
        const mean = means.get(attribute) ?? colourOf(meanTexel(model.texture(attribute).image));
        means.set(attribute, mean);
        return mean;
    };
}

/** A model's scenery; `source` names it in its textures' keys. `mirrors`: what has no place on its texture has its mean, not white. */
export function modScenery(source: string, model: ModModel, at?: Placing, mirrors = false): Scenery {
    const textures = new Map<string, () => TimgTexture>();
    const mix = mixer(model);
    const mirror = mirrors ? mirrored(model) : undefined;
    const looks = model.materials.map((mat, i) => {
        const main = shownStage(mat);
        if (!main) return { mat, key: undefined, matrix: undefined };
        const key = `${source}/${i}`;
        const tile = mat.light && coarsest(mat);
        const laid: CoordMatrix | undefined = tile && [tile[0] / GLITTER_LARGER, 0, 0, 0, tile[4] / GLITTER_LARGER, 0];
        let made: TimgTexture | undefined;
        textures.set(key, () => (made ??= tile ? glitter(model, mat, tile, fadeOf(model, i)) : mix(mat, main)));
        return { mat, key, matrix: laid ?? mat.coords.get(main.coord)?.matrix };
    });
    const triangles: SceneTriangle[] = [];
    for (const { v, material, cull } of model.triangles) {
        const look = looks[material];
        guardNotNull(look, () => `${source} draws with material ${material}, which it hasn't`);
        const { mat, key, matrix } = look;
        if (mat.shadow) continue;
        const corner = (p: ModelVertex): ModelVertex => {
            const placed = lit(movedCoords(stood(p, at), matrix), mat);
            return mat.tev && !mat.light ? cornerColour(placed, mat.tev, key !== undefined, mirror?.(mat)) : placed;
        };
        triangles.push({ v: [corner(v[0]), corner(v[1]), corner(v[2])], texture: key, transparency: mat.transparency, cull, blend: mat.light?.blend });
    }
    return { triangles, textures };
}
