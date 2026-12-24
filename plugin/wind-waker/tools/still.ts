import type { RgbaImage } from '../../gamecube/bti.js';
import { boundsOf, drawModel, facesOf, type ActorModel, type ModelView } from './token.js';

/*
 * Ref's picture of a person or an enemy: a model drawn as a map token is (token.ts), but large, on a
 * picture cut to it, its edges smooth, from the side and the part of it that show who it is.
 */

/* the core draws an opened entry's picture at most 206 by 142 px (its QUEST-18): twice that, for a
 * tablet's screen */
export const STILL_WIDTH = 412;
export const STILL_HEIGHT = 284;
const PAD = 4;
/* each pixel is the mean of this many across and down */
const SAMPLES = 2;

/** The part of what the view shows that the picture is cut to, each edge a share of the whole from the left or the top. */
export interface StillCut {
    readonly left?: number;
    readonly right?: number;
    readonly top?: number;
    readonly bottom?: number;
}

export interface StillView extends ModelView {
    readonly cut?: StillCut;
}

/** Each pixel the mean of its samples, a clear one lending no colour. */
function smoothed({ width, height, pixels }: RgbaImage): RgbaImage {
    const [w, h] = [width / SAMPLES, height / SAMPLES];
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let r = 0;
            let g = 0;
            let b = 0;
            let drawn = 0;
            for (let sy = y * SAMPLES; sy < (y + 1) * SAMPLES; sy++) {
                for (let sx = x * SAMPLES; sx < (x + 1) * SAMPLES; sx++) {
                    const i = (sy * width + sx) * 4;
                    /* the renderer draws a sample solid or not at all */
                    if (!pixels[i + 3]) continue;
                    drawn++;
                    r += pixels[i] ?? 0;
                    g += pixels[i + 1] ?? 0;
                    b += pixels[i + 2] ?? 0;
                }
            }
            if (!drawn) continue;
            const at = (y * w + x) * 4;
            out[at] = Math.round(r / drawn);
            out[at + 1] = Math.round(g / drawn);
            out[at + 2] = Math.round(b / drawn);
            out[at + 3] = Math.round((drawn * 255) / (SAMPLES * SAMPLES));
        }
    }
    return { width: w, height: h, pixels: out };
}

/** The picture; undefined when nothing of the model lands on it. */
export function renderStill(model: ActorModel, { cut, ...view }: StillView): RgbaImage | undefined {
    if (!model.triangles.length) return undefined;
    const faces = facesOf(model, view);
    const { minX, maxX, minY, maxY } = boundsOf(faces.flat());
    const { left = 0, right = 1, top = 0, bottom = 1 } = cut ?? {};
    const [spanX, spanY] = [(maxX - minX) * (right - left), (maxY - minY) * (bottom - top)];
    if (!(spanX > 0) || !(spanY > 0)) throw new Error(`a picture is cut to nothing: ${left} to ${right} across, ${top} to ${bottom} down`);
    const scale = Math.min((STILL_WIDTH - 2 * PAD) / spanX, (STILL_HEIGHT - 2 * PAD) / spanY);
    const side = (span: number, most: number) => Math.min(most, Math.ceil(span * scale) + 2 * PAD) * SAMPLES;
    const frame = { scale: scale * SAMPLES, midX: minX + (maxX - minX) * ((left + right) / 2), midY: maxY - (maxY - minY) * ((top + bottom) / 2) };
    const drawn = drawModel(model, faces, frame, { width: side(spanX, STILL_WIDTH), height: side(spanY, STILL_HEIGHT) });
    return drawn && smoothed(drawn);
}
