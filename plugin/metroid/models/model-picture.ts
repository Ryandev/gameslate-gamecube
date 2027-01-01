import { guardNotNull, type Bytes } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { Vec3 } from '../cursor.js';
import type { Pak } from '../pak.js';
import { lightPiece } from '../rooms/pieces.js';
import type { Lamp } from '../rooms/lamps.js';
import type { RoomFormat } from '../rooms/room-file.js';
import { CORNER_VALUES, readObjectModel, type RoomModel } from '../rooms/room-model.js';
import { textureCache } from '../rooms/textures.js';
import { drawRoom, type TextureOf } from '../rooms/top-view.js';
import { blank, put, read, scratch } from '../rooms/wasm.js';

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

/** The model whole in a square, clear round it. */
export function modelPicture(pak: Pak, file: Bytes, { format, view = VIEW }: { readonly format: RoomFormat; readonly view?: View }): RgbaImage {
    /* a thing made of light alone, or of light over what is clear, is drawn by its light */
    const picture = scratch(() => drawn(pak, readObjectModel(file, format, facing(view)))) ?? scratch(() => drawn(pak, readObjectModel(file, format, facing(view), true)));
    guardNotNull(picture, 'a model with nothing to see');
    return picture;
}

/** A model's shapes in a square; none where nothing of them shows. */
function drawn(pak: Pak, shapes: RoomModel): RgbaImage | undefined {
    if (shapes.of.length === 0) return undefined;
    const [low, high]: [[number, number, number], [number, number, number]] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0; i < shapes.corners.length; i += CORNER_VALUES)
        for (const axis of [0, 1, 2] as const) {
            low[axis] = Math.min(low[axis], shapes.corners[i + axis] ?? 0);
            high[axis] = Math.max(high[axis], shapes.corners[i + axis] ?? 0);
        }
    const light = lightPiece(shapes, LAMPS);
    const model: RoomModel = { ...shapes, materials: shapes.materials.map(m => m && { ...m, light: { texture: -1, coordinates: 0 } }) };
    const shared = textureCache(pak);
    const own: TextureOf = () => ({ at: put(light.pixels), width: light.width, height: light.height });
    /** What is in a box of the picture's plane, as large as it goes. */
    const draw = (box: Box): RgbaImage => {
        const scale = (SIDE - 2 * EDGE) / Math.max(box.right - box.left, box.top - box.bottom);
        const window = { left: 0, top: 0, width: SIDE, height: SIDE, scale, tx: SIDE / 2 - ((box.left + box.right) / 2) * scale, ty: SIDE / 2 + ((box.bottom + box.top) / 2) * scale };
        const canvas = { pixels: blank(SIDE * SIDE * 4), owner: blank(SIDE * SIDE), width: SIDE };
        drawRoom(window, { model, ground: overAll(low, high), shared, own }, [{ canvas, rank: 1 }]);
        return { width: SIDE, height: SIDE, pixels: read(canvas.pixels, SIDE * SIDE * 4) };
    };
    const whole: Box = { left: low[0], right: high[0], bottom: low[1], top: high[1] };
    /* a part that isn't seen takes room too: the second drawing is of what the first shows */
    const seen = seenIn(draw(whole), whole);
    return seen && lightened(draw(seen));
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
