import { Bytes, guard, guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readJ3d, type J3dModel, type ModelMaterial, type ModelVertex } from '../../gamecube/j3d.js';
import { getArchiveFile, readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { untexturedColour, type Rgba, type TevSetup } from '../../gamecube/tev.js';
import { bakedTexture, meanTexel } from '../../wind-waker/tools/scenery.js';
import { renderStill } from '../../wind-waker/tools/still.js';
import { litEnd, type ActorModel } from '../../wind-waker/tools/token.js';
import { enemyPictures } from '../../gamecube/rim.js';
import { DARK } from '../guide/creature-notes.js';
import { YOSHI_ITEM } from '../icons.js';
import { CREATURE_MODELS, type CreatureModel } from './creature-models.js';

/*
 * The Manual's picture of each creature, drawn from the game's own model on the player's disc.
 * Nothing here is committed. The light is a middling grey, for these models add their own shine to it.
 */

const LIGHT = 120;
const VIEW = { turn: -24, above: 12 } as const;
const GX_CULL_ALL = 3;
const WHITE: Rgba = [255, 255, 255, 255];
const J3D_HEAD = 0x20;
const J3D_COUNT_AT = 0xc;
const MATERIAL_BLOCKS: readonly string[] = ['MAT3', 'TEX1'];

interface Block {
    readonly name: string;
    readonly data: Uint8Array;
}

function blocksOf(file: Uint8Array): Block[] {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
    const blocks: Block[] = [];
    for (let at = J3D_HEAD, i = 0; i < view.getUint32(J3D_COUNT_AT); i++) {
        const size = view.getUint32(at + 4);
        guard(size >= 8 && at + size <= file.length, () => `J3D block ${i} has size ${size}`);
        blocks.push({ name: new Bytes(file).toString('latin1', at, at + 4), data: file.subarray(at, at + size) });
        at += size;
    }
    return blocks;
}

/** A model in the materials and pictures of another file (.bmt), as the game dresses it. */
export function dressed(model: Uint8Array, materials: Uint8Array): Uint8Array {
    const worn = blocksOf(materials).filter(b => MATERIAL_BLOCKS.includes(b.name));
    guard(worn.length === MATERIAL_BLOCKS.length, () => `a material file has ${worn.length} of ${MATERIAL_BLOCKS.length} blocks`);
    const blocks = [...blocksOf(model).filter(b => !MATERIAL_BLOCKS.includes(b.name)), ...worn];
    const out = new Uint8Array(blocks.reduce((n, b) => n + b.data.length, J3D_HEAD));
    out.set(model.subarray(0, J3D_HEAD));
    const head = new DataView(out.buffer);
    head.setUint32(8, out.length);
    head.setUint32(J3D_COUNT_AT, blocks.length);
    let at = J3D_HEAD;
    for (const { data } of blocks) {
        out.set(data, at);
        at += data.length;
    }
    return out;
}

/** The material's colours as the program leaves them. */
export function painted({ name, tev }: Pick<ModelMaterial, 'name' | 'tev'>, { dirt, paint = [] }: Pick<CreatureModel, 'dirt' | 'paint'>): TevSetup {
    const registers = tev.registers.map((colour, i) => paint.find(p => p.register === i && (p.material === '*' || p.material === name))?.colour ?? colour);
    const konst = tev.konst.map(([r, g, b, a], i): Rgba => [r, g, b, i === 0 && dirt !== undefined ? dirt : a]);
    return { ...tev, registers, konst };
}

const texelOf = ({ pixels: [r = 0, g = 0, b = 0, a = 0] }: RgbaImage): Rgba => [r, g, b, a];

/** What a surface with no picture of its own shows: one colour, from what its lookups give. */
function plainColour(model: J3dModel, mat: ModelMaterial, tev: TevSetup, light: Rgba): Rgba {
    return untexturedColour(tev, light, map => {
        const texture = mat.maps[map];
        if (texture === undefined) return WHITE;
        const { image } = model.texture(texture);
        return texelOf(mat.toonMaps.has(map) ? litEnd(image) : meanTexel(image));
    });
}

export function drawnModel(model: J3dModel, look: Omit<CreatureModel, 'scene' | 'model'>): ActorModel {
    const level = look.light ?? LIGHT;
    const light: Rgba = [level, level, level, 255];
    const looks = model.materials.map(mat => {
        const tev = painted(mat, look);
        const read = (map: number, image: RgbaImage): RgbaImage => (mat.toonMaps.has(map) ? litEnd(image) : image);
        return { mat, colour: mat.main ? WHITE : plainColour(model, mat, tev, light), bake: mat.main && bakedTexture(model, mat, tev, mat.main.texture, read, light) };
    });
    const lookAt = (i: number) => {
        const found = looks[i];
        guardNotNull(found, () => `the model names material ${i} of ${looks.length}`);
        return found;
    };
    const triangles = model.triangles.flatMap(({ v, material }) => {
        const { mat, colour: [r, g, b, a], bake } = lookAt(material);
        if (mat.cull === GX_CULL_ALL) return [];
        const corner = (c: ModelVertex): ModelVertex => ({ ...c, r, g, b, a });
        return [{ v: [corner(v[0]), corner(v[1]), corner(v[2])] as const, texture: bake ? String(material) : undefined, transparency: mat.transparency, cull: mat.cull }];
    });
    return {
        triangles,
        texture(key) {
            const { bake } = lookAt(Number(key));
            guardNotNull(bake, () => `the model has no texture ${key}`);
            return bake();
        },
    };
}

/** One creature's picture, from the files of a stage it is in. */
export function drawCreature(files: RarcFiles, look: Omit<CreatureModel, 'scene'>): RgbaImage {
    const own = getArchiveFile(files, `${look.model}.bmd`);
    const file = look.wears === undefined ? own : dressed(own, getArchiveFile(files, look.wears));
    /* a model that can be dirty looks its slime up first and its own picture second */
    const model = readJ3d(file, look.dirt === undefined ? undefined : () => 0);
    const { skin } = look;
    const image = skin && decodeBti(getArchiveFile(files, skin.file));
    const worn: J3dModel = skin && image ? { ...model, texture: i => ({ ...model.texture(i), ...(skin.textures.includes(i) ? { image } : {}) }) } : model;
    const still = renderStill(drawnModel(worn, look), { ...VIEW, ...look.view });
    guardNotNull(still, () => `${look.model} draws nothing`);
    return still;
}

const output = (id: string, purpose: 'actor' | 'icon', { width, height, pixels }: RgbaImage): AssetOutput => ({ kind: 'image', id, width, height, pixels, purpose, encoding: { format: 'webp', lossless: true } });

/** Yoshi, for what Mario has with him and the Manual: the disc has no small picture of him, but it has his model. */
export const yoshiPicture = (disc: GcDisc): AssetOutput => output(YOSHI_ITEM, 'icon', drawCreature(readArchive(disc.read('data/yoshi.szs')), { model: 'yoshi_model' }));

export function buildCreaturePictures(disc: GcDisc): AssetOutput[] {
    const archive = (scene: string): RarcFiles => readArchive(disc.read(`data/scene/${scene}.szs`));
    const scenes = new Set(Object.values(CREATURE_MODELS).map(m => m.scene));
    /* a stage's file at a time: together they don't fit */
    return [...scenes].flatMap(scene => {
        const files = archive(scene);
        return Object.entries(CREATURE_MODELS).flatMap(([name, look]) => (look.scene === scene ? enemyPictures(name, drawCreature(files, look), DARK) : []));
    });
}
