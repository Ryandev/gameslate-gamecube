import type { Ground } from './ground.js';
import { CORNER_VALUES, type RoomModel } from './room-model.js';
import type { Texels } from './textures.js';
import { call, put, read, scratch } from './wasm.js';

/*
 * A room seen from straight above, a pixel at a time: the highest thing that faces the sky there,
 * among those under the head of someone standing on the highest ground she gets to. So a roof, a
 * beam and a lamp go, and a bridge stays. The colours are the game's own: its light, times its
 * texture, plus its glow, and then the app's own lift. The module draws it (tools/wasm/metroid-rooms.as).
 */

/** Where a room's part of the picture lies on the layer's, and how a place in the world gets there. */
export interface Window {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
    /** px = x · scale + tx, py = −y · scale + ty, on the layer's picture */
    readonly scale: number;
    readonly tx: number;
    readonly ty: number;
}

/* what may stand over the ground and still be drawn: a crate, a console, a railing */
const OVER_GROUND = 3;
/** How far past her ground the picture reaches, in the game's metres: the foot of its walls. */
export const REACH = 1.5;
export const NOWHERE = -1e9;
const WHOLE = 255;
/* the app's lift for a game's dark picture (MAP-216): shadows most, black and white not at all */
const LIFT = 0.72;
const LIFTED = Uint8Array.from({ length: WHOLE + 1 }, (_, c) => Math.round(WHOLE * (c / WHOLE) ** LIFT));

/** The room's window in the module, and the highest ground within `reach` pixels of each of its own. */
function openWindow(w: Window, { points, corners }: Ground, reach: number): number {
    call('room', w.width, w.height, w.scale, w.tx - w.left, w.ty - w.top);
    return call('ground', put(points), put(corners), corners.length, reach);
}

/** The highest ground at each pixel, NOWHERE with none. */
export const groundHeights = (w: Window, ground: Ground): Float32Array =>
    scratch(() => new Float32Array(read(openWindow(w, ground, 0), w.width * w.height * 4).slice().buffer));

/* the three paints' places in a corner's values */
const LIGHT_AT = 3;
const SURFACE_AT = 5;
const GLOW_AT = 7;

/** A texture at the least size that is `wanted` across. */
export type TextureOf = (id: number, wanted: number) => Texels;

type Drawing = Readonly<Record<'light' | 'surface' | 'glow', Texels | undefined>>;
const PAINTS = [
    { paint: 'light', at: LIGHT_AT },
    { paint: 'surface', at: SURFACE_AT },
    { paint: 'glow', at: GLOW_AT },
] as const;
/* a texture has up to this many texels a pixel, before the next size down is taken */
const TEXELS_A_PIXEL = 1.5;

/**
 * How big each material's textures are to be so they have about a texel a pixel, as the console
 * picks one for a thing so far off: a bigger one would leave a speckle of the few texels the pixels
 * happen on. Undefined for a material nothing is drawn with.
 */
function sizesWanted(scale: number, { corners, of, materials }: RoomModel): (readonly number[] | undefined)[] {
    const onPicture = new Float64Array(materials.length);
    const inTexture = PAINTS.map(() => new Float64Array(materials.length));
    const area = (at: number): number => {
        const b = at + CORNER_VALUES;
        const c = b + CORNER_VALUES;
        const x = corners[at] ?? 0;
        const y = corners[at + 1] ?? 0;
        return Math.abs(((corners[b] ?? 0) - x) * ((corners[c + 1] ?? 0) - y) - ((corners[c] ?? 0) - x) * ((corners[b + 1] ?? 0) - y));
    };
    for (let t = 0; t < of.length; t++) {
        const m = of[t] ?? 0;
        const at = t * 3 * CORNER_VALUES;
        onPicture[m] = (onPicture[m] ?? 0) + area(at) * scale * scale;
        PAINTS.forEach((p, i) => {
            const sum = inTexture[i];
            if (sum && materials[m]?.[p.paint]) sum[m] = (sum[m] ?? 0) + area(at + p.at);
        });
    }
    return materials.map((_, m) => {
        const pixels = onPicture[m] ?? 0;
        if (pixels === 0) return undefined;
        return inTexture.map(sum => {
            const across = Math.sqrt((sum[m] ?? 0) / pixels);
            return across > 0 ? TEXELS_A_PIXEL / across : 1;
        });
    });
}

const LOOKS = { 'see-through': 0, solid: 1, holes: 2 } as const;

/** The materials as the module reads them: how each is drawn, then its light, surface and glow, each its texels and size. */
function putMaterials({ materials }: RoomModel, textures: readonly (Drawing | undefined)[]): number {
    const words = (t: Texels | undefined): number[] => (t ? [t.at, t.width, t.height] : [0, 0, 0]);
    return put(
        Int32Array.from(
            materials.flatMap((material, i) => {
                const textured = textures[i];
                return [material && textured ? LOOKS[material.look] : 0, ...words(textured?.light), ...words(textured?.surface), ...words(textured?.glow)];
            }),
        ),
    );
}

export interface RoomToDraw {
    readonly model: RoomModel;
    readonly ground: Ground;
    /** its surfaces' and glows' textures, which other rooms have too */
    readonly shared: TextureOf;
    /** its light, which is its own: let go of with the room */
    readonly own: TextureOf;
}

/** A floor's picture in the module: its pixels, and the rank of the room each is (0 for none). */
export interface Canvas {
    readonly pixels: number;
    readonly owner: number;
    readonly width: number;
}

/** The room drawn, and laid on each canvas where no room of a higher rank is. */
export function drawRoom(w: Window, { model, ground, shared, own }: RoomToDraw, on: readonly { readonly canvas: Canvas; readonly rank: number }[]): void {
    const sizes = sizesWanted(w.scale, model);
    const pick = (textureOf: TextureOf, m: number, i: number) => {
        const paint = model.materials[m]?.[PAINTS[i]?.paint ?? 'light'];
        const wanted = sizes[m]?.[i];
        return paint && wanted !== undefined ? textureOf(paint.texture, wanted) : undefined;
    };
    /* before the room's own buffers, for these stay */
    const kept = sizes.map((_, m) => ({ surface: pick(shared, m, 1), glow: pick(shared, m, 2) }));
    scratch(() => {
        const textures = kept.map((k, m) => (sizes[m] ? { ...k, light: pick(own, m, 0) } : undefined));
        openWindow(w, ground, Math.max(1, Math.round(REACH * w.scale)));
        const [corners, of, materials] = [put(model.corners), put(model.of), putMaterials(model, textures)];
        call('shapes', corners, of, model.of.length, materials, OVER_GROUND);
        const view = call('paint', corners, of, materials, put(LIFTED));
        for (const { canvas, rank } of on) call('lay', view, w.left, w.top, canvas.pixels, canvas.owner, canvas.width, rank);
    });
}
