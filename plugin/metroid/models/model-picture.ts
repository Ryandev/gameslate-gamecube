import { guardNotNull, type Bytes } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { Vec3 } from '../cursor.js';
import type { Pak } from '../pak.js';
import { lightPiece } from '../rooms/pieces.js';
import type { Lamp } from '../rooms/lamps.js';
import type { RoomFormat } from '../rooms/room-file.js';
import { CORNER_VALUES, readObjectModel, type Material, type RoomModel } from '../rooms/room-model.js';
import { textureCache } from '../rooms/textures.js';
import { drawRoom, type TextureOf } from '../rooms/top-view.js';
import { blank, put, read, scratch } from '../rooms/wasm.js';
import { withSheen } from './sheen.js';

/*
 * A thing's own model as a picture: turned so that the eye is where a room's drawing has the sky, then
 * drawn the way a room is. A little from above and from one side, so that a box shows three of its faces.
 */

/** Which way the eye stands, in degrees: round the thing from its front, and up from level. */
export interface View {
    readonly round: number;
    readonly up: number;
}
const VIEW: View = { round: 30, up: 15 };
const SIDE = 256;
const EDGE = 4;
/* white from over the eye's left shoulder, and a little from everywhere */
const LAMPS: readonly Lamp[] = [
    { kind: 0, colour: [1, 1, 1], at: [0, 0, 0], towards: [0, 0, -1], strength: 0.45, angle: 0, fade: 0 },
    { kind: 1, colour: [1, 1, 1], at: [0, 0, 0], towards: [0.5, -0.5, -0.7], strength: 1, angle: 0, fade: 0 },
];

/** Turns points so the eye looks down on them: across, up the picture, then towards the eye. */
function facing({ round, up }: View): (points: Float32Array) => void {
    const [a, b] = [(round * Math.PI) / 180, (up * Math.PI) / 180];
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    return points => {
        for (let i = 0; i + 2 < points.length; i += 3) {
            const [x, y, z] = [points[i] ?? 0, points[i + 1] ?? 0, points[i + 2] ?? 0];
            const [across, away] = [x * ca - y * sa, x * sa + y * ca];
            points[i] = across;
            points[i + 1] = z * cb + away * sb;
            points[i + 2] = z * sb - away * cb;
        }
    };
}

/** One of a thing's models, and where it stands among the others. */
export interface Part {
    readonly file: Bytes;
    readonly place?: (points: Float32Array) => void;
}

export interface Drawn {
    readonly format: RoomFormat;
    readonly view?: View | undefined;
    /** what is made of light is drawn over the rest: without it such a thing shows only its solid parts */
    readonly lit?: boolean | undefined;
    /** only so much of it from its foot up, in its own units: for a thing at the end of a long pole */
    readonly height?: number | undefined;
}

/** The thing whole in a square, clear round it. */
export function modelPicture(pak: Pak, parts: readonly Part[], { format, view = VIEW, lit = false, height }: Drawn): RgbaImage {
    const turn = facing(view);
    const shapes = (glows: boolean) =>
        together(
            parts.map(({ file, place }) =>
                readObjectModel(
                    file,
                    format,
                    points => {
                        place?.(points);
                        turn(points);
                    },
                    glows,
                ),
            ),
        );
    const solid = lit ? undefined : scratch(() => drawn(pak, shapes(false), [() => true], height));
    /* a thing made of light alone, or of panes, has nothing solid to see */
    const layers = solid ?? scratch(() => drawn(pak, withSheen(shapes(true)), [m => !m.adds, m => m.adds === true], height));
    const [under, light] = layers ?? [];
    guardNotNull(under, 'a model with nothing to see');
    if (!light) return lightened(under);
    /* one made of nothing but light is as faint as it is dark: it is put in more light first, or a small picture hides it */
    const isAllLight = under.pixels.every((n, i) => i % 4 !== 3 || n === 0);
    return isAllLight ? withLight(under, lightened(light)) : lightened(withLight(under, light));
}

/** Several models as one. */
function together(models: readonly RoomModel[]): RoomModel {
    const corners = new Float32Array(models.reduce((n, m) => n + m.corners.length, 0));
    const of = new Uint16Array(models.reduce((n, m) => n + m.of.length, 0));
    let [corner, triangle, material] = [0, 0, 0];
    for (const m of models) {
        corners.set(m.corners, corner);
        of.set(m.of.map(no => no + material), triangle);
        corner += m.corners.length;
        triangle += m.of.length;
        material += m.materials.length;
    }
    return { materials: models.flatMap(m => m.materials), corners, of };
}

/** Light over a thing, and over nothing: there it is as clear as it is dark. */
function withLight({ width, height, pixels: under }: RgbaImage, { pixels: light }: RgbaImage): RgbaImage {
    const pixels = new Uint8Array(under.length);
    for (let i = 0; i < pixels.length; i += 4) {
        const isLit = (light[i + 3] ?? 0) > 0;
        const solid = (under[i + 3] ?? 0) / 255;
        const alpha = Math.max(solid, isLit ? Math.max(light[i] ?? 0, light[i + 1] ?? 0, light[i + 2] ?? 0) / 255 : 0);
        if (alpha === 0) continue;
        for (const c of [0, 1, 2]) pixels[i + c] = Math.min(255, Math.round(((under[i + c] ?? 0) * solid + (isLit ? (light[i + c] ?? 0) : 0)) / alpha));
        pixels[i + 3] = Math.round(alpha * 255);
    }
    return { width, height, pixels };
}

/* so many times finer, at most */
const FINEST = 8;

/**
 * Textures with their dots run into each other, as the console draws one that is larger on the screen than
 * it was made. The module takes the nearest dot, which a room's map never shows and a picture does.
 */
function smoothed(textures: TextureOf): TextureOf {
    return (id, wanted) => {
        const made = textures(id, wanted);
        const times = Math.min(FINEST, 2 ** Math.floor(Math.log2(Math.max(1, wanted / Math.max(made.width, made.height)))));
        if (times === 1) return made;
        const [width, height] = [made.width * times, made.height * times];
        const from = read(made.at, made.width * made.height * 4).slice();
        const pixels = new Uint8Array(width * height * 4);
        for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
                const [u, v] = [(x + 0.5) / times - 0.5, (y + 0.5) / times - 0.5];
                const [left, top] = [Math.floor(u), Math.floor(v)];
                /* past an edge it starts again */
                const dot = (dx: number, dy: number, c: number) => from[(((top + dy + made.height) % made.height) * made.width + ((left + dx + made.width) % made.width)) * 4 + c] ?? 0;
                const [right, down] = [u - left, v - top];
                for (let c = 0; c < 4; c++) pixels[(y * width + x) * 4 + c] = Math.round((dot(0, 0, c) * (1 - right) + dot(1, 0, c) * right) * (1 - down) + (dot(0, 1, c) * (1 - right) + dot(1, 1, c) * right) * down);
            }
        return { at: put(pixels), width, height };
    };
}

/** A model's shapes in a square, a picture for each of some parts of its materials; none where nothing of them shows. */
function drawn(pak: Pak, shapes: RoomModel, layers: readonly ((m: Material) => boolean)[], height = Infinity): RgbaImage[] | undefined {
    if (shapes.of.length === 0) return undefined;
    const [low, high]: [[number, number, number], [number, number, number]] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0; i < shapes.corners.length; i += CORNER_VALUES)
        for (const axis of [0, 1, 2] as const) {
            low[axis] = Math.min(low[axis], shapes.corners[i + axis] ?? 0);
            high[axis] = Math.max(high[axis], shapes.corners[i + axis] ?? 0);
        }
    const light = lightPiece(shapes, LAMPS);
    const shared = smoothed(textureCache(pak));
    const own: TextureOf = () => ({ at: put(light.pixels), width: light.width, height: light.height });
    const models = layers.map((isOn): RoomModel => ({ ...shapes, materials: shapes.materials.map(m => m && isOn(m) ? { ...m, light: m.adds ? undefined : { texture: -1, coordinates: 0 } } : undefined) }));
    /** What is in a box of the picture's plane, as large as it goes. */
    const draw = (model: RoomModel, box: Box): RgbaImage => {
        const scale = (SIDE - 2 * EDGE) / Math.max(box.right - box.left, box.top - box.bottom);
        const window = { left: 0, top: 0, width: SIDE, height: SIDE, scale, tx: SIDE / 2 - ((box.left + box.right) / 2) * scale, ty: SIDE / 2 + ((box.bottom + box.top) / 2) * scale };
        const canvas = { pixels: blank(SIDE * SIDE * 4), owner: blank(SIDE * SIDE), width: SIDE };
        drawRoom(window, { model, ground: overAll(low, high), shared, own }, [{ canvas, rank: 1 }]);
        return { width: SIDE, height: SIDE, pixels: read(canvas.pixels, SIDE * SIDE * 4).slice() };
    };
    const whole: Box = { left: low[0], right: high[0], bottom: low[1], top: Math.min(high[1], low[1] + height) };
    /* a part that isn't seen takes room too: the second drawing is of what the first shows */
    const seen = models.flatMap(m => seenIn(draw(m, whole), whole) ?? []);
    if (seen.length === 0) return undefined;
    const round = seen.reduce((a, b) => ({ left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), bottom: Math.min(a.bottom, b.bottom), top: Math.max(a.top, b.top) }));
    return models.map(m => draw(m, round));
}

/** A box of the plane the picture is on, in the model's units, up the picture. */
interface Box {
    readonly left: number;
    readonly right: number;
    readonly bottom: number;
    readonly top: number;
}

/** The part of the box a picture of it shows anything in, if it shows any. */
function seenIn({ pixels }: RgbaImage, box: Box): Box | undefined {
    let [left, right, top, bottom] = [SIDE, -1, SIDE, -1];
    for (let i = 0; i < SIDE * SIDE; i++) {
        if (!pixels[i * 4 + 3]) continue;
        const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
        [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
    }
    if (right < 0) return undefined;
    const unit = Math.max(box.right - box.left, box.top - box.bottom) / (SIDE - 2 * EDGE);
    const [midX, midY] = [(box.left + box.right) / 2, (box.bottom + box.top) / 2];
    const [acrossAt, upAt] = [(x: number) => midX + (x - SIDE / 2) * unit, (y: number) => midY - (y - SIDE / 2) * unit];
    return { left: acrossAt(left), right: acrossAt(right + 1), top: upAt(top), bottom: upAt(bottom + 1) };
}

/* a dark thing is lit until its brighter third is this bright, and never more than so many times */
const BRIGHT = 190;
const BRIGHTER_PART = 1 / 3;
const MOST_LIGHT = 2.5;

/** The same, with a dark thing in more light: a pin is small, and its ground is dark. */
function lightened({ width, height, pixels }: RgbaImage): RgbaImage {
    const seen: number[] = [];
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3]) seen.push(Math.max(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0));
    seen.sort((a, b) => b - a);
    const times = Math.min(MOST_LIGHT, Math.max(1, BRIGHT / Math.max(1, seen[Math.floor(seen.length * BRIGHTER_PART)] ?? BRIGHT)));
    return { width, height, pixels: pixels.map((n, i) => (i % 4 === 3 ? n : Math.min(255, Math.round(n * times)))) };
}

/* a room is drawn up to the head of who stands in it: here she stands over all of it */
function overAll(low: Vec3, high: Vec3) {
    const far = high[0] - low[0] + high[1] - low[1];
    const [left, right, bottom, top, z] = [low[0] - far, high[0] + far, low[1] - far, high[1] + far, high[2]];
    return { points: Float32Array.of(left, bottom, z, right, bottom, z, right, top, z, left, top, z), corners: Uint16Array.of(0, 1, 2, 0, 2, 3) };
}
