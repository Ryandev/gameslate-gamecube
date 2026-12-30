import type { RgbaImage } from '../../gamecube/bti.js';
import { Atlas, frameWorld, type Rect } from '../../wind-waker/tools/mesh.js';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import { placement, textureCache, type LayerFrame } from '../../wind-waker/tools/render.js';
import type { Scenery, SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { roomModule, type RoomModule } from './wasm.js';

/*
 * A room's picture and mesh, made by the plugin's WebAssembly module (tools/wasm/room-pictures.as):
 * the room goes in once, and each layer is asked for in turn.
 */

/* a triangle as the module reads it: three corners of six numbers, its colour, its material, how
 * it is drawn, its side; and a triangle of the ground */
const NUMBERS = 24;
const GROUND_NUMBERS = 9;
const NUMBER_BYTES = 8;
/* triangles written at a time: the interpreter holds a copy of each writing */
const AT_ONCE = 4096;
/* a material: where its picture is and its size, and from here its place in the atlas and whether
 * the mesh uses it; the rest is the module's own */
const MATERIAL_BYTES = 48;
const RECT = 24;
const USED = 32;
const KINDS = { opaque: 0, cutout: 1, translucent: 2 } as const;

/* a tilted map shows what stands this near the ground (4 to 8 m), and no country beyond it */
const NEAR = 400;
/** The most a room's mesh weighs: what the Wind Waker's largest place does (6.6 MB). A room of the
 * game can have 300,000 triangles, most of them twigs. */
export const MESH_BYTES_MAX = 6_500_000;
/* faces whose sun differs by less than one of so many steps are lit alike, and share their corners */
const SUN_STEPS = 24;
/* corners nearer each other than this are one, in a mesh that weighs too much: 8 cm, and then half
 * as much again until it doesn't */
const FIRST_GRID = 8;
const NEXT_GRID = 1.5;
const TEXTURE_MAX = 128;
/* a mesh is looked at from this many times nearer than its picture is drawn from. Its textures are the
 * copies seen from there: the app has no smaller ones, and a forest floor seen whole was all specks */
const CLOSER = 3;
/** A map darker on average than this, of 255, is made as bright: the night's rooms are drawn from pictures
 * nearly black, which a television's lamps lit and a page can't. */
export const LIGHT_LEAST = 72;
/* the module tells a gain in these */
const GAIN_ONE = 1024;
const ANY_HEIGHT = [-Infinity, Infinity] as const;

export interface LayerLook extends LayerFrame {
    readonly ground: readonly Triangle[];
    /** a picture shows its ground and what stands right beside it: how far beside, in map units,
     * and the colour of ground no model draws */
    readonly beside: { readonly reach: number; readonly floor: string };
    /** whether floors were taken off over this ground: nothing of them is drawn */
    readonly isUnder?: boolean;
}

export interface RoomPainter {
    /** the layer from above, and how much lighter it was made; undefined when nothing of it shows */
    picture(look: LayerLook): { readonly image: RgbaImage; readonly gain: number } | undefined;
    /** the layer to tilt, made as much lighter as its picture was */
    mesh(look: LayerLook, gain: number): { readonly mesh: Uint8Array; readonly atlas: RgbaImage } | undefined;
}

function writeTriangles(module: RoomModule, triangles: readonly SceneTriangle[], materialOf: (t: SceneTriangle) => number): number {
    const at = module.take(triangles.length * NUMBERS * NUMBER_BYTES);
    const numbers = new Float64Array(AT_ONCE * NUMBERS);
    const bytes = new Uint8Array(numbers.buffer);
    for (let first = 0; first < triangles.length; first += AT_ONCE) {
        const some = triangles.slice(first, first + AT_ONCE);
        let n = 0;
        for (const t of some) {
            const { v, transparency, cull } = t;
            for (const c of v) {
                numbers[n++] = c.x;
                numbers[n++] = c.y;
                numbers[n++] = c.z;
                numbers[n++] = c.u;
                numbers[n++] = c.v;
                numbers[n++] = c.a;
            }
            numbers[n++] = v[0].r;
            numbers[n++] = v[0].g;
            numbers[n++] = v[0].b;
            numbers[n++] = materialOf(t);
            numbers[n++] = KINDS[transparency];
            numbers[n++] = cull;
        }
        module.write(at + first * NUMBERS * NUMBER_BYTES, bytes.subarray(0, n * NUMBER_BYTES));
    }
    return at;
}

interface Material {
    readonly no: number;
    readonly texture: string;
    readonly transparency: SceneTriangle['transparency'];
}

/** The room's materials in the module: each picture in each way it is drawn, and where their table lies. */
function writeMaterials(module: RoomModule, scenery: Scenery) {
    const materials = new Map<string, Material>();
    const keyOf = ({ texture, transparency }: SceneTriangle): string => `${transparency}/${texture}`;
    for (const t of scenery.triangles) {
        const { texture, transparency } = t;
        if (texture !== undefined && !materials.has(keyOf(t))) materials.set(keyOf(t), { no: materials.size, texture, transparency });
    }
    const textureOf = textureCache(scenery);
    const table = new DataView(new ArrayBuffer(materials.size * MATERIAL_BYTES));
    /* many materials share a picture */
    const pictures = new Map<RgbaImage, number>();
    for (const { no, texture } of materials.values()) {
        const { image } = textureOf(texture);
        const at = pictures.get(image) ?? module.put(image.pixels);
        pictures.set(image, at);
        [at, image.width, image.height].forEach((n, k) => table.setInt32(no * MATERIAL_BYTES + k * 4, n, true));
    }
    return {
        materials: [...materials.values()],
        numberOf: (t: SceneTriangle): number => (t.texture === undefined ? -1 : (materials.get(keyOf(t))?.no ?? -1)),
        table: module.put(new Uint8Array(table.buffer)),
    };
}

function putGround(module: RoomModule, ground: readonly Triangle[]): number {
    const numbers = new Float64Array(ground.length * GROUND_NUMBERS);
    let n = 0;
    for (const t of ground) {
        for (const { x, y, z } of t) {
            numbers[n++] = x;
            numbers[n++] = y;
            numbers[n++] = z;
        }
    }
    return module.put(new Uint8Array(numbers.buffer));
}

/* red in the lowest byte, as a point's four lie in memory */
const pointOf = (hex: string): number => [5, 3, 1].reduce((n, i) => n * 256 + parseInt(hex.slice(i, i + 2), 16), 0);

export function openPainter(scenery: Scenery): RoomPainter {
    const module = roomModule();
    const { materials, numberOf, table } = writeMaterials(module, scenery);
    const triangles = writeTriangles(module, scenery.triangles, numberOf);
    module.call('room', triangles, scenery.triangles.length, table, materials.length);

    /** The atlas of the pictures the picked triangles use, each one's place written to its material. */
    const atlasOf = (gain: number): RgbaImage => {
        const atlas = new Atlas();
        const used = new DataView(module.read(table, materials.length * MATERIAL_BYTES).buffer);
        const size = module.take(4);
        for (const { no, texture, transparency } of materials) {
            if (used.getInt32(no * MATERIAL_BYTES + USED, true) === 0) continue;
            const at = module.call('shrunk', no, TEXTURE_MAX, size, gain);
            const [height, width] = new Uint16Array(module.read(size, 4).buffer);
            const image: RgbaImage = { width: width ?? 0, height: height ?? 0, pixels: module.read(at, (width ?? 0) * (height ?? 0) * 4) };
            const rect: Rect = atlas.rect(`${transparency}/${texture}`, () => ({ image, wrapS: 1, wrapT: 1 }), transparency);
            module.write(table + no * MATERIAL_BYTES + RECT, new Uint8Array(Uint16Array.from(rect).buffer));
        }
        return atlas.image();
    };

    return {
        picture: look => {
            const { w, h, m } = placement(look);
            const [low, high] = look.band ?? ANY_HEIGHT;
            const reach = Math.round((look.beside.reach * w) / look.viewBox[0]);
            module.call('layer');
            const ground = putGround(module, look.ground);
            const at = module.call('paint', w, h, m[0], m[2], m[4], m[5], ground, look.ground.length, reach, pointOf(look.beside.floor), low, high, look.isUnder ? 1 : 0);
            if (at === 0) return undefined;
            const gain = module.call('brighten', at, w * h, LIGHT_LEAST) / GAIN_ONE;
            return { image: { width: w, height: h, pixels: module.read(at, w * h * 4) }, gain };
        },
        mesh: (look, gain) => {
            const { x0, x1, z0, z1 } = frameWorld(look);
            const [low, high] = look.band ?? ANY_HEIGHT;
            module.call('layer');
            const ground = putGround(module, look.ground);
            if (module.call('pick', x0, x1, z0, z1, low, high, ground, look.ground.length, NEAR, placement(look).m[0] * CLOSER, look.isUnder ? look.beside.reach / look.affine[0] : 0) === 0) return undefined;
            const atlas = atlasOf(gain);
            let at = module.call('mesh', 0, SUN_STEPS, gain);
            for (let grid = FIRST_GRID; module.call('meshBytes') > MESH_BYTES_MAX; grid *= NEXT_GRID) at = module.call('mesh', grid, SUN_STEPS, gain);
            return at === 0 ? undefined : { mesh: module.read(at, module.call('meshBytes')), atlas };
        },
    };
}
