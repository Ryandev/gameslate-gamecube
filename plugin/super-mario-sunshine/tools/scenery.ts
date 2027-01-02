/*! Derived from doldecomp/sms (CC0-1.0): what a stage draws (TMapModelManager::init's model, TMapStaticObj::initModel, TMapObjBase::makeMActors) and where an object stands (TMapObjBase::calcRootMatrix) */
import { guardNotNull } from '@mabelguide/sdk';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import { jointMatrix, readJ3d, type J3dModel, type ModelVertex } from '../../gamecube/j3d.js';
import type { Rgba } from '../../gamecube/tev.js';
import { drawModel, drawn, type Drawn } from '../../wind-waker/tools/model-scenery.js';
import type { RarcFiles } from '../../gamecube/rarc.js';
import { meanTexel, type SceneTriangle, type Scenery } from '../../wind-waker/tools/scenery.js';
import { parseCol, type ColTriangle } from './col.js';
import type { ObjectFiles } from './object-models.js';
import { placed, sceneNodes, SceneReader, stagePositions, type Placed, type SceneNode } from './scene.js';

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
const TABLES = 'map/tables.bin';

/* picked up, or gone in a moment: a pin where the map marks it, never scenery */
const PICKED_UP = /^(coin|shine|mushroom|fruit|joint_coin|eggyoshi|.*nozzle_item)/i;
/* what the game draws only in a mirror, or as a shimmer over the sea */
const MIRRORED = /^(reflect|seaindirect|indirectobj)/i;
/* flat on the sand until he waters the bud on it, and soon flat again (TSandBase::mScaleMin) */
const GROWS: ReadonlySet<string> = new Set(['SandBombBase', 'SandLeafBase', 'SandCastle']);
const FLAT = 0.00001;
/* what a thing is dressed in: its own file holds only a stand-in, a black cross on white (TMapObjBase::initUnique) */
const WEARS: readonly (readonly [RegExp, string])[] = [
    [/^kibako/, 'kibako'],
    [/^barrel_normal/, 'barrel'],
    [/^(big|mini)windmill|^bia(bell|door|turnbridge|watermill)|^lampbianco/, 'bianco'],
    [/^leafboat/, 'leafboat'],
    [/^riccoship/, 'riccoship'],
    [/^sand(bombbase|leafbase|castle)/, 'sandbombbase'],
    [/^mirror[sml]\./, 'mirror'],
    [/^nozzlebox/, 'nozzlebox'],
    [/^brickblock/, 'brickblock'],
    [/^watermelonblock/, 'watermelonblock'],
    [/^flower(orange|pink|purple)/, 'flower'],
    [/^arrowboard/, 'arrowboard'],
];
const IN_OBJECTS = 'mapobj/';
const wornBy = (file: string): string | undefined => (file.startsWith(IN_OBJECTS) ? WEARS.find(([is]) => is.test(file.slice(IN_OBJECTS.length)))?.[1] : undefined);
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
    /** the colour the stage gives it, and how strongly it shows; undefined for one in its model's own */
    readonly ink?: Rgba | undefined;
}

/* drawn on a wall or the ground in the stage's colour, for water to bring out or wash off (TWaterHitPictureHideObj::load, loadAfter) */
const SIGNS: ReadonlySet<string> = new Set(['WaterHitPictureHideObj', 'HideObjPictureTwin']);
/* how strongly one shows before any water, of 255: a faint one is to be found, the others stand out in full */
const FAINT: Readonly<Record<string, number>> = { ChipShine: 32, star_sign: 30 };
const SIGN_HEAD_BYTES = 16;

/* GXTevColorArg's lit colour and its alpha, and nothing at all */
const LIT: ReadonlySet<number> = new Set([10, 11]);
const ZERO = 15;
const unlit = (input: number): number => (LIT.has(input) ? ZERO : input);

/* a thing's highlight is where a lamp shines off it: none seen from straight above, and taken for full light it turns a melon white */
const dull = (model: J3dModel): J3dModel => ({
    ...model,
    materials: model.materials.map(mat => ({
        ...mat,
        tev: { ...mat.tev, stages: mat.tev.stages.map(s => (s.isHighlight ? { ...s, colorIn: [unlit(s.colorIn[0]), unlit(s.colorIn[1]), unlit(s.colorIn[2]), unlit(s.colorIn[3])] as const } : s)) },
    })),
});

function inkOf({ node, at, name }: PlacedThing): Rgba | undefined {
    if (name === undefined || !SIGNS.has(node.type)) return undefined;
    const own = at.rest.copy();
    /* what it hides and how that comes out */
    own.rest(SIGN_HEAD_BYTES);
    return [own.u32() & 0xff, own.u32() & 0xff, own.u32() & 0xff, FAINT[name] ?? 255];
}

/* a bare white body the program covers in blocks of another model (TSandBird::makeObjFromJointName): it has their colour here */
const COVERED_IN: Readonly<Record<string, string>> = { 'mapobj/sandbird.bmd': 'mapobj/sandbirdblock.bmd' };

function coveredIn(model: J3dModel, block: J3dModel): J3dModel {
    const [r = 255, g = 255, b = 255] = meanTexel(block.texture(0).image).pixels;
    const corner = (v: ModelVertex): ModelVertex => ({ ...v, r, g, b });
    return { ...model, triangles: model.triangles.map(t => ({ ...t, v: [corner(t.v[0]), corner(t.v[1]), corner(t.v[2])] as const })) };
}

/* the program writes the colour into the first register */
const inked = (model: J3dModel, colour: Rgba): J3dModel => ({ ...model, materials: model.materials.map(mat => ({ ...mat, tev: { ...mat.tev, registers: mat.tev.registers.map((own, i) => (i === 0 ? colour : own)) } })) });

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

const flat = (at: Placed): Placed => ({ ...at, scale: [at.scale[0], FLAT, at.scale[2]] });

/** Everything a stage places: an object, a creature, a person, a part of the stage. */
export function placedThings(files: RarcFiles): PlacedThing[] {
    const scene = files.get(SCENE);
    guardNotNull(scene, 'the stage has no scene');
    /* a manager, a light, a camera: no actor, so nothing that stands anywhere */
    const things = sceneNodes(scene)
        .filter(node => isPlacedObject(node.data))
        .map(node => {
            const at = placed(node);
            return { node, at: GROWS.has(node.type) ? flat(at) : at, name: at.rest.findText() };
        });
    const tables = files.get(TABLES);
    return tables ? [...things, ...namedSpots(tables)] : things;
}

/* the spots a stage has by name, which nothing stands at: the light under the sun in the plaza */
const namedSpots = (tables: Uint8Array): PlacedThing[] => stagePositions(tables).map(({ node, at }) => ({ node, at: { at, turn: [0, 0, 0], scale: [1, 1, 1], character: '', rest: new SceneReader(new Uint8Array()) }, name: undefined }));

/** The models a stage places, by file, each with where it stands. */
export function placedParts(things: readonly PlacedThing[], files: RarcFiles, tables: ModelTables): Part[] {
    return things.flatMap(thing => {
        const { node, at, name } = thing;
        const own = CLASS_FILES[node.type];
        if (own) return [{ file: `mapobj/${own.model}`, at }];
        if (name === undefined || PICKED_UP.test(name) || MIRRORED.test(name) || GOOP.test(name)) return [];
        const still = node.type === 'MapStaticObj';
        const file = (still ? tables.parts.get(name) : tables.objects.get(name)?.model)?.toLowerCase();
        if (file === undefined) return [];
        const path = still ? file : `mapobj/${file}`;
        return files.has(path) ? [{ file: path, at, ink: inkOf(thing) }] : [];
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

/** Which of the map model's joints a layer draws. */
export const outside = (joint: string): boolean => joint !== PASSAGES_JOINT && !HUT_JOINTS.has(joint);

export function stageScenery(source: string, files: RarcFiles, tables: ModelTables, draws: (joint: string) => boolean = outside, side?: number): Scenery {
    const models = new Map<string, Drawn>();
    const modelOf = (file: string, ink: Rgba | undefined): Drawn => {
        const data = files.get(file);
        guardNotNull(data, () => `${source} has no ${file}`);
        const table = wornBy(file);
        const bare = readJ3d(data, undefined, table === undefined ? undefined : files.get(`${IN_OBJECTS}${table}.bmt`));
        const block = files.get(COVERED_IN[file] ?? '');
        const model = block ? coveredIn(bare, readJ3d(block)) : bare;
        return drawn(dull(ink ? inked(model, ink) : model), side);
    };
    const triangles: SceneTriangle[] = [];
    const textures = new Map<string, () => TimgTexture>();
    const parts = placedParts(placedThings(files), files, tables);
    /* the sea stands where its model has it, whether the scene names it or not */
    const sea = files.has(SEA_MODEL) && !parts.some(p => p.file === SEA_MODEL) ? [{ file: SEA_MODEL, at: undefined }] : [];
    const all: readonly Part[] = [{ file: MAP_MODEL, at: undefined }, ...sea, ...parts];
    for (const { file, at, ink } of all) {
        const key = ink ? `${file}/${ink.join('-')}` : file;
        const from = models.get(key) ?? modelOf(file, ink);
        models.set(key, from);
        const m = at && standsAt(at);
        drawModel({ triangles, textures }, `${source}/${key}`, from, { stand: v => stand(v, m), draws });
    }
    return { triangles, textures };
}
