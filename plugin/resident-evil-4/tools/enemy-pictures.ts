/*! Derived from adonis-singh/re4 (CC0-1.0): tools/arc_names.py and config/, which of an enemy archive's files are its models and their textures */
import { guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { FOES, type FoeId } from '../foes.js';
import { pictureId } from '../guide/enemies.js';
import { openDas, type ArchivePart } from './archive.js';
import { lightened } from './item-pictures.js';
import { readModel, type ModelCorner, type ModelPart } from './model.js';
import { readTpl } from './tpl.js';

/*
 * The enemies' pictures, drawn from their own models on the player's disc: a person's head and
 * shoulders, a beast whole. Somebody who comes apart in the fight is drawn as they are first met.
 */

export const ENEMY_PX = 160;
/* drawn this many times larger, then made smaller: smooth edges */
const FINER = 2;
const MARGIN = 0.04;
/* an archive's files are numbered from the start of its header, four words before the first */
const HEADER_WORDS = 4;
/* a side turned right away from the light keeps this much of its colour */
const DARKEST = 0.6;
/* how far down from the top of the head a person is shown, for somebody 1,900 units high */
const BUST = 620;
const SOLID = 128;

type ModelNo = readonly [model: number, textures: number];
interface Drawn {
    readonly archive: string;
    readonly models: readonly ModelNo[];
    /** units down from the top, for a person; without it the whole of it is shown */
    readonly bust?: number;
    /** a long beast would be a thin line: the picture is this share of its longest side, and has its head in it */
    readonly head?: number;
    /** turned this far to the side, and seen from this far above, in degrees */
    readonly turn?: number;
    readonly above?: number;
}

const DRAWN: Readonly<Record<FoeId, Drawn>> = {
    'village-ganado': { archive: 'em10', models: [[0x1bc, 0x1bd], [0x1be, 0x1bd]], bust: BUST },
    'dr-salvador': { archive: 'em15', models: [[0x1e0, 0x1e1], [0x1e2, 0x1e1], [0x1e4, 0x1e5]], bust: BUST },
    'del-lago': { archive: 'em2f', models: [[4, 5], [6, 5]], turn: 40, above: 30, head: 0.5 },
    'las-plagas': { archive: 'em25', models: [[4, 5]], turn: 25, above: 35, head: 0.75 },
    'el-gigante': { archive: 'em2b', models: [[5, 7]], bust: 3200 },
    colmillos: { archive: 'em22', models: [[4, 5]], turn: 40, above: 12 },
    'bella-sisters': { archive: 'em16', models: [[0x1cd, 0x1ce], [0x1cf, 0x1ce], [0x1d1, 0x1d2]], bust: BUST },
    'bitores-mendez': { archive: 'em34', models: [[4, 8], [5, 8], [6, 8]], bust: 900 },
    'castle-ganado': { archive: 'em11', models: [[0x1fc, 0x1fd], [0x1fe, 0x201]], bust: BUST },
    /* his own face under the mask is raw flesh: the red robe with the plain head tells him as well */
    'leader-zealot': { archive: 'em11', models: [[0x1fc, 0x21a], [0x1fe, 0x201]], bust: BUST },
    garrador: { archive: 'em1b', models: [[0x221, 0x222]], bust: 900 },
    novistador: { archive: 'em2d', models: [[5, 6]], turn: 35, bust: 1700 },
    armadura: { archive: 'em3c', models: [[5, 6]], bust: 800 },
    verdugo: { archive: 'em2c', models: [[5, 6]], turn: 30, bust: 1300 },
    'ramon-salazar': { archive: 'em34', models: [[9, 0xb], [0xa, 0xb]], bust: 560 },
    'soldier-ganado': { archive: 'em1f', models: [[0x22f, 0x230], [0x231, 0x232]], bust: BUST },
    'hammer-ganado': { archive: 'em1f', models: [[0x247, 0x248], [0x24d, 0x24e]], bust: 800 },
    jj: { archive: 'em1d', models: [[0x22b, 0x22c]], bust: 800 },
    regenerator: { archive: 'em36', models: [4, 5, 6, 7, 8, 9, 0xa, 0xb, 0xc, 0xd, 0xe, 0xf, 0x10, 0x11, 0x12].map(m => [m, 0x13] as const), bust: 800 },
    'iron-maiden': { archive: 'em36', models: [0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23].map(m => [m, 0x24] as const), bust: 800 },
    'u-3': { archive: 'em32', models: [[6, 5]], turn: 40, above: 30 },
    'jack-krauser': { archive: 'em39', models: [[0x15, 0x17], [5, 0x10], [6, 0x18], [7, 0x12], [8, 0x19]], bust: BUST },
    'flying-machine': { archive: 'em3a', models: [[5, 6]], turn: 25, above: 30 },
    'osmund-saddler': { archive: 'em30', models: [[4, 5], [6, 7], [8, 7], [9, 5], [0xb, 5]], bust: BUST },
};

type Point = readonly [x: number, y: number, z: number];
type Turned = (c: ModelCorner) => Point;

function turned(turn: number, above: number): Turned {
    const [ct, st] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    const [ca, sa] = [Math.cos((above * Math.PI) / 180), Math.sin((above * Math.PI) / 180)];
    return ({ x, y, z }) => {
        const [x1, z1] = [x * ct + z * st, z * ct - x * st];
        return [x1, y * ca - z1 * sa, z1 * ca + y * sa];
    };
}

interface Seen {
    readonly left: number;
    readonly top: number;
    readonly size: number;
}

/** The square of the model that is drawn: all of it, or a person's head and shoulders. */
function frameOf(points: readonly Point[], { bust, head = 1 }: Drawn): Seen {
    let [x0, x1, y0, y1, xHead, yHead, zHead] = [Infinity, -Infinity, Infinity, -Infinity, 0, 0, -Infinity];
    for (const [x, y, z] of points) {
        if (z > zHead) [xHead, yHead, zHead] = [x, y, z];
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
    }
    const size = (bust ?? Math.max(x1 - x0, y1 - y0) * head) * (1 + 2 * MARGIN);
    /* a person stands on the model's own middle line, whatever the arms hold */
    if (bust !== undefined) return { left: -size / 2, top: y1 + size * MARGIN, size };
    /* a beast's head is what comes nearest to the eye: the frame slides towards it, but never past the beast's own edge */
    const slide = (low: number, high: number, to: number): number => (high - low <= size ? (low + high) / 2 : Math.max(low + size / 2, Math.min(high - size / 2, to)));
    return { left: slide(x0, x1, xHead) - size / 2, top: slide(y0, y1, yHead) + size / 2, size };
}

interface Skin {
    readonly part: ModelPart;
    readonly textures: ReadonlyArray<() => RgbaImage>;
}

const wrap = (n: number, size: number): number => ((Math.floor(n * size) % size) + size) % size;

function textureOf({ textures }: Skin, no: number): RgbaImage {
    const texture = textures[no];
    guardNotNull(texture, () => `an enemy's model uses texture ${no} of ${textures.length}`);
    return texture();
}

/** How light a side is: full when it faces the eye and a little up. */
function lightOn([a, b, c]: readonly [Point, Point, Point]): number {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(nx, ny, nz);
    if (length === 0) return 1;
    /* a side's two faces are drawn alike, so only how far it turns from the eye counts */
    const facing = Math.abs(nz * 0.9 + ny * 0.4) / length;
    return DARKEST + (1 - DARKEST) * Math.min(1, facing);
}

interface Canvas {
    readonly px: number;
    readonly pixels: Uint8Array;
    readonly depth: Float32Array;
    readonly seen: Seen;
}

function fill({ px, pixels, depth, seen }: Canvas, corners: readonly [ModelCorner, ModelCorner, ModelCorner], points: readonly [Point, Point, Point], look: { texture: RgbaImage; clear: RgbaImage | undefined }): void {
    const scale = px / seen.size;
    const onPage = ([x, y]: Point): readonly [number, number] => [(x - seen.left) * scale, (seen.top - y) * scale];
    const [[ax, ay], [bx, by], [cx, cy]] = [onPage(points[0]), onPage(points[1]), onPage(points[2])];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area === 0) return;
    const light = lightOn(points);
    const [a, b, c] = corners;
    const { texture, clear } = look;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(px - 1, Math.ceil(Math.max(ay, by, cy))); y++)
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(px - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
            const wb = ((x + 0.5 - ax) * (cy - ay) - (cx - ax) * (y + 0.5 - ay)) / area;
            const wc = ((bx - ax) * (y + 0.5 - ay) - (x + 0.5 - ax) * (by - ay)) / area;
            const wa = 1 - wb - wc;
            if (wa < 0 || wb < 0 || wc < 0) continue;
            const at = y * px + x;
            const z = wa * points[0][2] + wb * points[1][2] + wc * points[2][2];
            if (z <= (depth[at] ?? 0)) continue;
            const [u, v] = [wa * a.u + wb * b.u + wc * c.u, wa * a.v + wb * b.v + wc * c.v];
            const from = (wrap(v, texture.height) * texture.width + wrap(u, texture.width)) * 4;
            const solid = clear ? (clear.pixels[(wrap(v, clear.height) * clear.width + wrap(u, clear.width)) * 4] ?? 0) : (texture.pixels[from + 3] ?? 0);
            if (solid < SOLID) continue;
            depth[at] = z;
            for (let k = 0; k < 3; k++) pixels[at * 4 + k] = (texture.pixels[from + k] ?? 0) * light;
            pixels[at * 4 + 3] = 255;
        }
}

/** Each square of `n` by `n` points made one. */
function smaller({ width, pixels }: RgbaImage, n: number): RgbaImage {
    const size = width / n;
    const out = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const sum = [0, 0, 0, 0];
            for (let i = 0; i < n * n; i++) {
                const from = ((y * n + Math.floor(i / n)) * width + x * n + (i % n)) * 4;
                const a = pixels[from + 3] ?? 0;
                for (let k = 0; k < 3; k++) sum[k] = (sum[k] ?? 0) + (pixels[from + k] ?? 0) * a;
                sum[3] = (sum[3] ?? 0) + a;
            }
            const a = sum[3] ?? 0;
            if (a > 0) out.set([(sum[0] ?? 0) / a, (sum[1] ?? 0) / a, (sum[2] ?? 0) / a, a / (n * n)], (y * size + x) * 4);
        }
    return { width: size, height: size, pixels: out };
}

function drawFoe(archive: readonly ArchivePart[], drawn: Drawn): RgbaImage {
    const { models, turn = 0, above = 0 } = drawn;
    const file = (no: number): Uint8Array => {
        const part = archive[no - HEADER_WORDS];
        guardNotNull(part, () => `an enemy's archive has no file ${no}`);
        return part.data;
    };
    const skins = models.flatMap(([model, list]): Skin[] => {
        const textures = readTpl(file(list));
        return readModel(file(model)).map(part => ({ part, textures }));
    });
    const place = turned(turn, above);
    const seen = frameOf(skins.flatMap(s => s.part.triangles.flatMap(t => t.map(place))), drawn);
    const px = ENEMY_PX * FINER;
    const canvas: Canvas = { px, seen, pixels: new Uint8Array(px * px * 4), depth: new Float32Array(px * px).fill(-Infinity) };
    for (const skin of skins) {
        const look = { texture: textureOf(skin, skin.part.texture), clear: skin.part.alphaTexture === undefined ? undefined : textureOf(skin, skin.part.alphaTexture) };
        for (const corners of skin.part.triangles) fill(canvas, corners, [place(corners[0]), place(corners[1]), place(corners[2])], look);
    }
    return lightened(smaller({ width: px, height: px, pixels: canvas.pixels }, FINER));
}

/** Every enemy's picture, by the name its card has. Either disc has them all. */
export function buildEnemyPictures(disc: GcDisc): AssetOutput[] {
    const archives = new Map<string, ArchivePart[]>();
    const open = (name: string): ArchivePart[] => {
        const known = archives.get(name) ?? openDas(disc.read(`em/${name}.drs`));
        archives.set(name, known);
        return known;
    };
    return FOES.map(f => {
        const { width, height, pixels } = drawFoe(open(DRAWN[f.id].archive), DRAWN[f.id]);
        return { kind: 'image', id: pictureId(f.name), width, height, pixels, purpose: 'actor', encoding: { format: 'webp', lossless: true } };
    });
}
