/*! Derived from doldecomp/sms (CC0-1.0): what a stage draws (TMapModelManager::init's model, TMapStaticObj::initModel, TMapObjBase::makeMActors) and where an object stands (TMapObjBase::calcRootMatrix) */
import { guardNotNull } from '@mabelguide/sdk';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import { jointMatrix, readJ3d, type Blend, type J3dModel, type ModelMaterial, type ModelVertex } from '../../gamecube/j3d.js';
import type { RarcFiles } from '../../gamecube/rarc.js';
import { bakedTexture, cornerColour, meanTexel, type SceneTriangle, type Scenery } from '../../wind-waker/tools/scenery.js';
import { parseCol, type ColTriangle } from './col.js';
import type { ObjectFiles } from './object-models.js';
import { placed, sceneNodes, type Placed, type SceneNode } from './scene.js';

/*
 * What a stage looks like: its map model, the still parts beside it (its sea, its river), and the
 * objects it places with a model of their own (a house's fence, a tree, a crate). What a player
 * picks up is left out, being a pin; so are the creatures and people, which move.
 */

export interface ModelTables {
    readonly objects: ReadonlyMap<string, ObjectFiles>;
    readonly parts: ReadonlyMap<string, string | undefined>;
}

const MAP_MODEL = 'map/map/map.bmd';
export const SEA_MODEL = 'map/map/sea.bmd';
const SCENE = 'map/scene.bin';
const GX_CULL_ALL = 3;

/* picked up, or gone in a moment: a pin where the map marks it, never scenery */
const PICKED_UP = /^(coin|shine|mushroom|fruit|joint_coin|eggyoshi|.*nozzle_item)/i;
/* what the game draws only in a mirror, or as a shimmer over the sea */
const MIRRORED = /^(reflect|seaindirect|indirectobj)/i;
/* parts of a map's model a player never sees from above: the passages under it, and the insides of the plaza's and the airstrip's huts, which stand in the sky over them */
const PASSAGES_JOINT = 'underpass';
const HUT_JOINTS: ReadonlySet<string> = new Set(['maniya', 'cafe', '01naka']);
/* the goop a player washes off: the map draws the place clean, as it can't follow the washing */
const GOOP = /pollution/i;

/* a thing whose class names its files itself: the tub of the last fight */
const CLASS_FILES: Readonly<Record<string, { model: string; collision: readonly string[]; /** the shape is one slice of this many round it */ slices: number }>> = {
    Bathtub: { model: 'bath.bmd', collision: ['bath_col_inside1.col'], slices: 30 },
};

interface Part {
    readonly file: string;
    readonly at: Placed | undefined;
}

const S16_A_DEGREE = 0x8000 / 180;

function stand<P extends { x: number; y: number; z: number }>(v: P, m: readonly number[] | undefined): P {
    if (!m) return v;
    const row = (k: number): number => (m[k] ?? 0) * v.x + (m[k + 1] ?? 0) * v.y + (m[k + 2] ?? 0) * v.z + (m[k + 3] ?? 0);
    return { ...v, x: row(0), y: row(4), z: row(8) };
}

export interface PlacedThing {
    readonly node: SceneNode;
    readonly at: Placed;
    /** the name its class looks it up by; undefined where its data starts with something else */
    readonly name: string | undefined;
}

/** Everything a stage places: an object, a creature, a person, a part of the stage. */
export function placedThings(files: RarcFiles): PlacedThing[] {
    const scene = files.get(SCENE);
    guardNotNull(scene, 'the stage has no scene');
    /* a manager, a light, a camera: no actor, so nothing that stands anywhere */
    return sceneNodes(scene)
        .filter(node => isPlacedObject(node.data))
        .map(node => {
            const at = placed(node);
            return { node, at, name: at.rest.findText() };
        });
}

/** The models a stage places, by file, each with where it stands. */
export function placedParts(things: readonly PlacedThing[], files: RarcFiles, tables: ModelTables): Part[] {
    return things.flatMap(({ node, at, name }) => {
        const own = CLASS_FILES[node.type];
        if (own) return [{ file: `mapobj/${own.model}`, at }];
        if (name === undefined || PICKED_UP.test(name) || MIRRORED.test(name) || GOOP.test(name)) return [];
        const still = node.type === 'MapStaticObj';
        const file = (still ? tables.parts.get(name) : tables.objects.get(name)?.model)?.toLowerCase();
        if (file === undefined) return [];
        const path = still ? file : `mapobj/${file}`;
        return files.has(path) ? [{ file: path, at }] : [];
    });
}

const standsAt = (at: Placed): number[] => jointMatrix(at.scale, at.turn.map(d => d * S16_A_DEGREE), at.at);

/** The collision of the objects a stage places, each where it stands. */
export function placedCollision(things: readonly PlacedThing[], files: RarcFiles, tables: ModelTables): ColTriangle[] {
    const shapes = new Map<string, ColTriangle[]>();
    return things.flatMap(({ node, at, name }) => {
        const one = name === undefined || PICKED_UP.test(name) ? undefined : tables.objects.get(name)?.collision?.toLowerCase();
        const own = CLASS_FILES[node.type];
        const slices = own?.slices ?? 1;
        const turned = Array.from({ length: slices }, (_, i) => standsAt({ ...at, turn: [at.turn[0], at.turn[1] + (i * 360) / slices, at.turn[2]] }));
        return (own?.collision ?? [one]).flatMap(file => {
            const data = file === undefined ? undefined : files.get(`mapobj/${file}`);
            if (file === undefined || !data) return [];
            const shape = shapes.get(file) ?? parseCol(data);
            shapes.set(file, shape);
            return turned.flatMap(m => shape.map(t => ({ ...t, a: stand(t.a, m), b: stand(t.b, m), c: stand(t.c, m) })));
        });
    });
}

/* an actor's data is nine numbers, then a name whose length fits what is left */
function isPlacedObject(data: Uint8Array): boolean {
    const NUMBERS = 36;
    if (data.length < NUMBERS + 8) return false;
    const view = new DataView(data.buffer, data.byteOffset, data.length);
    const length = view.getUint16(NUMBERS);
    if (length > data.length - NUMBERS - 6) return false;
    const lights = view.getInt32(NUMBERS + 2 + length);
    return lights >= 0 && lights < 16;
}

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
interface Drawn {
    readonly model: J3dModel;
    readonly dim: (index: number) => TimgTexture;
    /** the most texels a side of a baked texture keeps; undefined for the usual */
    readonly side: number | undefined;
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
const BLEND_STEPS = 8;
const RAS_ALPHA_AS_COLOUR = 11;
const RAS_ALPHA = 5;

const blends = (mat: ModelMaterial): boolean =>
    mat.transparency === 'opaque' && mat.alpha === 'vertex' && mat.tev.stages.length > 1 && mat.tev.stages.some(s => s.colorIn.includes(RAS_ALPHA_AS_COLOUR) || s.alphaIn.includes(RAS_ALPHA));

function blendStep(mat: ModelMaterial, [a, b, c]: readonly [ModelVertex, ModelVertex, ModelVertex]): number {
    return blends(mat) ? Math.round(((a.a + b.a + c.a) / 3 / 255) * BLEND_STEPS) : BLEND_STEPS;
}

/** Which of the map model's joints a layer draws. */
export const outside = (joint: string): boolean => joint !== PASSAGES_JOINT && !HUT_JOINTS.has(joint);

export function stageScenery(source: string, files: RarcFiles, tables: ModelTables, draws: (joint: string) => boolean = outside, side?: number): Scenery {
    const models = new Map<string, Drawn>();
    const triangles: SceneTriangle[] = [];
    const textures = new Map<string, () => TimgTexture>();
    const parts = placedParts(placedThings(files), files, tables);
    /* the sea stands where its model has it, whether the scene names it or not */
    const sea = files.has(SEA_MODEL) && !parts.some(p => p.file === SEA_MODEL) ? [{ file: SEA_MODEL, at: undefined }] : [];
    for (const { file, at } of [{ file: MAP_MODEL, at: undefined }, ...sea, ...parts]) {
        let drawn = models.get(file);
        if (!drawn) {
            const data = files.get(file);
            guardNotNull(data, () => `${source} has no ${file}`);
            const model = readJ3d(data);
            drawn = { model, dim: dimmest(model), side };
            models.set(file, drawn);
        }
        const from = drawn;
        const { model } = from;
        const m = at && standsAt(at);
        for (const t of model.triangles) {
            const mat: ModelMaterial | undefined = model.materials[t.material];
            guardNotNull(mat, () => `${source}'s ${file} names material ${t.material}`);
            if (mat.cull === GX_CULL_ALL || !draws(model.joints[t.joint] ?? '')) continue;
            const textured = mat.main !== undefined;
            const corner = (v: ModelVertex): ModelVertex => cornerColour(stand(v, m), mat.tev, textured);
            const step = blendStep(mat, t.v);
            const key = `${source}/${file}/${t.material}/${step}`;
            if (mat.main && !textures.has(key)) textures.set(key, surfaceTexture(from, mat, mat.main.texture, (255 * step) / BLEND_STEPS));
            triangles.push({
                v: [corner(t.v[0]), corner(t.v[1]), corner(t.v[2])],
                texture: textured ? key : undefined,
                transparency: mat.transparency,
                cull: mat.cull,
                blend: mat.transparency === 'translucent' && !isPlain(mat.blend) ? mat.blend : undefined,
            });
        }
    }
    return { triangles, textures };
}
