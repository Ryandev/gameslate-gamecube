import { Bytes, guard, guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { MODELLED, PICTURED, RE4_WEAPONS } from '../items.js';
import { readModel, type ModelCorner, type ModelPart } from './model.js';
import { readTpl } from './tpl.js';

/*
 * The things' pictures, from the player's own disc: keys and treasures have one in the game's own
 * menu; a gun and a box of ammunition is a model there, so it is drawn here, flat on, its two
 * longest sides facing out. Each fills a square, and a gun, long and low, a wider picture.
 */

interface Frame {
    readonly width: number;
    readonly height: number;
}
const SQUARE: Frame = { width: 128, height: 128 };
/* a slot is wider than it is high */
const GUN: Frame = { width: 192, height: 128 };
const MARGIN_PX = 4;
/* black guns on a dark page: a model is made lighter until its points average this, of 255 */
const MODEL_LIGHT = 96;
/* a near-black point's faint tint, made this many times stronger, is a stripe of colour: the rest is grey */
const TINT_MOST = 3;
/* drawn this many times larger, then made smaller: smooth edges */
const FINER = 2;
const SEEN = 16;

const MENU = 'ss/eng/ss_item.dat';
/* the menu's archive: how many files, a spare, then where each lies */
const FILES_AT = 16;
const TEXTURES_FILE = 1;
const SETS_VERSION = 0xb;
const SETS_AT = 0x18;

const findFile = (disc: GcDisc, name: string): string | undefined => [...disc.files.keys()].find(f => f.toLowerCase() === name);

function readFile(disc: GcDisc, name: string): Uint8Array {
    const path = findFile(disc, name);
    guardNotNull(path, `the disc has no ${name}`);
    return disc.read(path);
}

/** The menu's own pictures of keys and treasures, in its order. */
export function readMenuPictures(file: Uint8Array): Array<() => RgbaImage> {
    const b = new Bytes(file);
    const at = b.readUInt32BE(FILES_AT + TEXTURES_FILE * 4);
    guard(b.readUInt32BE(at) === SETS_VERSION, () => `the menu's pictures are of version ${b.readUInt32BE(at)}`);
    const sets = at + b.readUInt32BE(at + SETS_AT);
    /* the first set is the things', the rest the menu's frames */
    return readTpl(file, sets + b.readUInt32BE(sets + 4));
}

type Box = readonly [left: number, top: number, right: number, bottom: number];

function seenBox({ width, height, pixels }: RgbaImage): Box {
    let [left, top, right, bottom] = [width, height, 0, 0];
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            if ((pixels[(y * width + x) * 4 + 3] ?? 0) < SEEN) continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x + 1);
            bottom = Math.max(bottom, y + 1);
        }
    guard(right > left, 'a picture of nothing');
    return [left, top, right, bottom];
}

/* The colour at a place between points, each weighed by how solid it is. */
function between({ width, height, pixels }: RgbaImage, x: number, y: number): [number, number, number, number] {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const sum: [number, number, number, number] = [0, 0, 0, 0];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const [px, py] = [x0 + dx, y0 + dy];
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const at = (py * width + px) * 4;
        const a = (pixels[at + 3] ?? 0) * (1 - Math.abs(x - px)) * (1 - Math.abs(y - py));
        sum[0] += (pixels[at] ?? 0) * a;
        sum[1] += (pixels[at + 1] ?? 0) * a;
        sum[2] += (pixels[at + 2] ?? 0) * a;
        sum[3] += a;
    }
    const a = sum[3];
    return a === 0 ? sum : [sum[0] / a, sum[1] / a, sum[2] / a, a];
}

/** A picture in the middle of its frame, as large as it goes. */
export function fitIn(from: RgbaImage, frame: Frame = SQUARE): RgbaImage {
    const [left, top, right, bottom] = seenBox(from);
    const [w, h] = [right - left, bottom - top];
    const scale = Math.max(w / (frame.width - 2 * MARGIN_PX), h / (frame.height - 2 * MARGIN_PX));
    const pixels = new Uint8Array(frame.width * frame.height * 4);
    const steps = Math.max(1, Math.round(scale));
    for (let y = 0; y < frame.height; y++)
        for (let x = 0; x < frame.width; x++) {
            const sum = [0, 0, 0, 0];
            for (let i = 0; i < steps * steps; i++) {
                const sx = (x + ((i % steps) + 0.5) / steps - frame.width / 2) * scale + left + w / 2 - 0.5;
                const sy = (y + (Math.floor(i / steps) + 0.5) / steps - frame.height / 2) * scale + top + h / 2 - 0.5;
                const [r, g, b, a] = between(from, sx, sy);
                sum[0] = (sum[0] ?? 0) + r * a;
                sum[1] = (sum[1] ?? 0) + g * a;
                sum[2] = (sum[2] ?? 0) + b * a;
                sum[3] = (sum[3] ?? 0) + a;
            }
            const a = sum[3] ?? 0;
            if (a === 0) continue;
            pixels.set([(sum[0] ?? 0) / a, (sum[1] ?? 0) / a, (sum[2] ?? 0) / a, a / (steps * steps)], (y * frame.width + x) * 4);
        }
    return { width: frame.width, height: frame.height, pixels };
}

type Side = 'x' | 'y' | 'z';
interface Facing {
    readonly across: Side;
    readonly up: Side;
    readonly out: Side;
}

function spanOf(corners: readonly ModelCorner[], side: Side): { least: number; size: number } {
    let [least, most] = [Infinity, -Infinity];
    for (const c of corners) {
        least = Math.min(least, c[side]);
        most = Math.max(most, c[side]);
    }
    return { least, size: most - least };
}

/** The view that shows a model's two longest sides, upright where up is one of them. */
export function facingOf(corners: readonly ModelCorner[]): Facing {
    const size = (s: Side): number => spanOf(corners, s).size;
    if (size('z') <= size('y')) return { across: 'x', up: 'y', out: 'z' };
    return { across: 'x', up: 'z', out: 'y' };
}

const wrap = (n: number, size: number): number => ((Math.floor(n * size) % size) + size) % size;

/** A model drawn flat on, by the colours of its own textures. */
export function drawModel(parts: readonly ModelPart[], textures: ReadonlyArray<() => RgbaImage>): RgbaImage {
    const corners = parts.flatMap(p => p.triangles.flat());
    guard(corners.length > 0, 'a model of nothing');
    const { across, up, out } = facingOf(corners);
    const [xs, ys] = [spanOf(corners, across), spanOf(corners, up)];
    const scale = FINER * Math.min((GUN.width - 2 * MARGIN_PX) / xs.size, (GUN.height - 2 * MARGIN_PX) / ys.size);
    const [width, height] = [Math.ceil(xs.size * scale) + 1, Math.ceil(ys.size * scale) + 1];
    const pixels = new Uint8Array(width * height * 4);
    const depth = new Float32Array(width * height).fill(-Infinity);
    /* seen from above, up the picture is away from the eye */
    const upward = up === 'y' ? -1 : 1;
    const place = (c: ModelCorner): [number, number, number] => [
        (c[across] - xs.least) * scale,
        upward < 0 ? (ys.least + ys.size - c[up]) * scale : (c[up] - ys.least) * scale,
        c[out],
    ];
    for (const part of parts) {
        const texture = guardTexture(textures, part.texture);
        const clear = part.alphaTexture === undefined ? undefined : guardTexture(textures, part.alphaTexture);
        for (const [a, b, c] of part.triangles) fillTriangle({ a, b, c, place, texture, clear, width, height, pixels, depth });
    }
    return { width, height, pixels };
}

function guardTexture(textures: ReadonlyArray<() => RgbaImage>, no: number): RgbaImage {
    const texture = textures[no];
    guardNotNull(texture, () => `a model uses texture ${no} of ${textures.length}`);
    return texture();
}

interface Fill {
    readonly a: ModelCorner;
    readonly b: ModelCorner;
    readonly c: ModelCorner;
    readonly place: (c: ModelCorner) => [number, number, number];
    readonly texture: RgbaImage;
    readonly clear: RgbaImage | undefined;
    readonly width: number;
    readonly height: number;
    readonly pixels: Uint8Array;
    readonly depth: Float32Array;
}

function fillTriangle({ a, b, c, place, texture, clear, width, height, pixels, depth }: Fill): void {
    const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [place(a), place(b), place(c)];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area === 0) return;
    const [left, right] = [Math.max(0, Math.floor(Math.min(ax, bx, cx))), Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)))];
    const [top, bottom] = [Math.max(0, Math.floor(Math.min(ay, by, cy))), Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)))];
    for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
            const wb = ((x + 0.5 - ax) * (cy - ay) - (cx - ax) * (y + 0.5 - ay)) / area;
            const wc = ((bx - ax) * (y + 0.5 - ay) - (x + 0.5 - ax) * (by - ay)) / area;
            const wa = 1 - wb - wc;
            if (wa < 0 || wb < 0 || wc < 0) continue;
            const at = y * width + x;
            const z = wa * az + wb * bz + wc * cz;
            if (z <= (depth[at] ?? 0)) continue;
            const [u, v] = [wa * a.u + wb * b.u + wc * c.u, wa * a.v + wb * b.v + wc * c.v];
            const from = (wrap(v, texture.height) * texture.width + wrap(u, texture.width)) * 4;
            const solid = clear ? (clear.pixels[(wrap(v, clear.height) * clear.width + wrap(u, clear.width)) * 4] ?? 0) : (texture.pixels[from + 3] ?? 0);
            if (solid < 128) continue;
            depth[at] = z;
            pixels[at * 4] = texture.pixels[from] ?? 0;
            pixels[at * 4 + 1] = texture.pixels[from + 1] ?? 0;
            pixels[at * 4 + 2] = texture.pixels[from + 2] ?? 0;
            pixels[at * 4 + 3] = 255;
        }
}

const brightness = (pixels: Uint8Array, at: number): number => 0.3 * (pixels[at] ?? 0) + 0.59 * (pixels[at + 1] ?? 0) + 0.11 * (pixels[at + 2] ?? 0);

/** A dark picture made lighter by one curve: black stays black and white white, and its colours stay. */
export function lightened({ width, height, pixels }: RgbaImage): RgbaImage {
    let [sum, seen] = [0, 0];
    for (let at = 0; at < pixels.length; at += 4) {
        if ((pixels[at + 3] ?? 0) < SEEN) continue;
        sum += brightness(pixels, at);
        seen++;
    }
    const average = seen === 0 ? 0 : sum / seen;
    if (average === 0 || average >= MODEL_LIGHT) return { width, height, pixels };
    const curve = Math.log(MODEL_LIGHT / 255) / Math.log(average / 255);
    const out = new Uint8Array(pixels);
    for (let at = 0; at < out.length; at += 4) {
        const was = brightness(pixels, at);
        if (was === 0) continue;
        const lit = 255 * (was / 255) ** curve;
        const gain = Math.min(TINT_MOST, lit / was);
        for (let c = at; c < at + 3; c++) out[c] = Math.min(255, (pixels[c] ?? 0) * gain + lit - was * gain);
    }
    return { width, height, pixels: out };
}

function iconOf(id: string, picture: RgbaImage, frame: Frame = SQUARE): AssetOutput {
    const { width, height, pixels } = fitIn(picture, frame);
    return { kind: 'image', id, width, height, pixels, purpose: 'icon', encoding: { format: 'webp', lossless: true } };
}

/** Every picture the pack's things name. Either disc has them all. */
export function buildItemPictures(disc: GcDisc): AssetOutput[] {
    const menu = readMenuPictures(readFile(disc, MENU));
    return [
        ...PICTURED.map(({ id, picture }) => iconOf(id, guardTexture(menu, picture))),
        ...MODELLED.map(({ id, model }) => {
            const name = `ss/item/idm${model.toString(16).padStart(3, '0')}`;
            const drawn = drawModel(readModel(readFile(disc, `${name}.bin`)), readTpl(readFile(disc, `${name}.tpl`)));
            return iconOf(id, lightened(drawn), RE4_WEAPONS.some(w => w.id === id) ? GUN : SQUARE);
        }),
    ];
}
