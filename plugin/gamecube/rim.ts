import { actorLabelToSlug, type AssetOutput } from '@mabelguide/sdk';
import type { RgbaImage } from './bti.js';

/*
 * A pale line round a dark picture, so that it is seen on the Map's dark mark, 28 points wide: a black
 * beetle there is a red ring with nothing in it. The line is for the mark alone: its card, where the picture
 * is big, shows it as the game draws it.
 * Every plugin's dark pictures have this fault, so its place is the app's own mark: once the core has
 * done its issue #1437, "Round marks: a light ground behind a dark picture", this file comes out.
 */

const PALE = [236, 232, 220] as const;
/* of the longer side: a point and a bit once it is drawn as a mark */
const RIM_SHARE = 1 / 28;
const SEEN = 128;
/* relative luminance, as WCAG has it. The mark's ground is 0.054 in Pikmin's colours: this is 1.45 to 1 against it */
const DARK = 0.1;
/* a step to the side and one across, in thirds of a pixel */
const [SIDE, ACROSS, PIXEL] = [3, 4, 3];

const linear = (v: number): number => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);

/** Whether half of what is drawn is about as dark as the ground it lies on. */
export function isDark({ pixels }: RgbaImage): boolean {
    let [drawn, dark] = [0, 0];
    for (let i = 0; i < pixels.length; i += 4) {
        if ((pixels[i + 3] ?? 0) < SEEN) continue;
        drawn++;
        if (0.2126 * linear(pixels[i] ?? 0) + 0.7152 * linear(pixels[i + 1] ?? 0) + 0.0722 * linear(pixels[i + 2] ?? 0) < DARK) dark++;
    }
    return dark * 2 > drawn;
}

/** How far each pixel is from the nearest drawn one, in thirds of a pixel: down the picture and back up. */
function farFrom(drawn: Uint8Array, width: number, height: number): Float32Array {
    const far = Float32Array.from(drawn, d => (d ? 0 : Infinity));
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= width || y >= height ? Infinity : (far[y * width + x] ?? Infinity));
    for (const way of [1, -1]) {
        for (let n = 0; n < far.length; n++) {
            const i = way === 1 ? n : far.length - 1 - n;
            const [x, y] = [i % width, Math.floor(i / width)];
            far[i] = Math.min(far[i] ?? Infinity, at(x - way, y) + SIDE, at(x, y - way) + SIDE, at(x - way, y - way) + ACROSS, at(x + way, y - way) + ACROSS);
        }
    }
    return far;
}

/** The picture with the line round it, and room for the line. */
export function rimmed(image: RgbaImage): RgbaImage {
    const rim = Math.max(1, Math.round(Math.max(image.width, image.height) * RIM_SHARE));
    const [width, height] = [image.width + 2 * rim, image.height + 2 * rim];
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < image.height; y++) pixels.set(image.pixels.subarray(y * image.width * 4, (y + 1) * image.width * 4), ((y + rim) * width + rim) * 4);
    const far = farFrom(Uint8Array.from({ length: width * height }, (_, i) => ((pixels[i * 4 + 3] ?? 0) >= SEEN ? 1 : 0)), width, height);
    for (let i = 0; i < far.length; i++) {
        /* the line, soft over its last pixel, under what the picture itself has there */
        const line = Math.min(1, Math.max(0, rim - (far[i] ?? Infinity) / PIXEL));
        const own = (pixels[i * 4 + 3] ?? 0) / 255;
        const all = own + line * (1 - own);
        if (all === 0) continue;
        PALE.forEach((pale, c) => { pixels[i * 4 + c] = Math.round(((pixels[i * 4 + c] ?? 0) * own + pale * line * (1 - own)) / all); });
        pixels[i * 4 + 3] = Math.round(all * 255);
    }
    return { width, height, pixels };
}

/** What an enemy's card asks for; `dark`: the names of those whose mark has a picture of its own, for its rim. */
export const cardPicture = (name: string, dark: readonly string[]): string => (dark.includes(name) ? `card_${actorLabelToSlug(name)}` : actorLabelToSlug(name));

/** An enemy's picture under the id the Map draws as its mark, and, for a dark one, as the game draws it for its card. */
export function enemyPictures(name: string, picture: RgbaImage, dark: readonly string[]): AssetOutput[] {
    const output = (id: string, { width, height, pixels }: RgbaImage): AssetOutput => ({ kind: 'image', id, width, height, pixels, purpose: 'actor', encoding: { format: 'webp', lossless: true } });
    const mark = actorLabelToSlug(name);
    return dark.includes(name) ? [output(mark, rimmed(picture)), output(cardPicture(name, dark), picture)] : [output(mark, picture)];
}
