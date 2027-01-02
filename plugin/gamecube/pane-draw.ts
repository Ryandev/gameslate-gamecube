/*! Derived from projectPiki/pikmin2 (CC0-1.0): how a pane turns and grows round where it is held, and its children with it (J2DPane::makeMatrix) */
import { guardNotNull } from '@mabelguide/sdk';
import type { RgbaImage } from './bti.js';
import type { Pane, PanePicture } from './blo.js';
import { evaluateTev, type Rgba } from './tev.js';

/* Draws the panes of a screen's file (`blo.ts`) on a picture, each over the one before it. */

/** From a pane's own places to the picture's: a across, b down, and where its hold lies. */
export type Place = readonly [xx: number, xy: number, yx: number, yy: number, x: number, y: number];
export const FLAT: Place = [1, 0, 0, 1, 0, 0];
export type TextureOf = (name: string) => RgbaImage;
/** Draws more on the picture once a pane is there, before those that lie on it. */
export type After = (pane: Pane, place: Place) => void;

export function placeOf(pane: Pick<Pane, 'at' | 'scale' | 'turn'>, [xx, xy, yx, yy, x, y]: Place): Place {
    const turn = (-pane.turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [a, b, c, d] = [cos * pane.scale[0], -sin * pane.scale[1], sin * pane.scale[0], cos * pane.scale[1]];
    const [px, py] = pane.at;
    return [xx * a + xy * c, xx * b + xy * d, yx * a + yy * c, yx * b + yy * d, xx * px + xy * py + x, yx * px + yy * py + y];
}

/** One pixel over what is there, as solid as it is. */
export function over(onto: RgbaImage, x: number, y: number, [r, g, b, a]: Rgba): void {
    const at = (y * onto.width + x) * 4;
    [r, g, b].forEach((c, i) => (onto.pixels[at + i] = Math.round((c * a + (onto.pixels[at + i] ?? 0) * (255 - a)) / 255)));
}

const mix = (corners: readonly (readonly number[])[], across: number, down: number, i: number): number => {
    const c = (corner: number): number => corners[corner]?.[i] ?? 0;
    return (c(0) * (1 - across) + c(1) * across) * (1 - down) + (c(2) * (1 - across) + c(3) * across) * down;
};
const held = (v: number, most: number): number => Math.min(most, Math.max(0, v));

/* between the four points round a place, colour and strength apart as the console mixes them; past an edge the edge goes on */
function texel({ width, height, pixels }: RgbaImage, u: number, v: number): Rgba {
    const [x, y] = [u * width - 0.5, v * height - 0.5];
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const c = (px: number, py: number, i: number): number => pixels[(held(py, height - 1) * width + held(px, width - 1)) * 4 + i] ?? 0;
    const at = (i: number): number => (c(x0, y0, i) * (x0 + 1 - x) + c(x0 + 1, y0, i) * (x - x0)) * (y0 + 1 - y) + (c(x0, y0 + 1, i) * (x0 + 1 - x) + c(x0 + 1, y0 + 1, i) * (x - x0)) * (y - y0);
    return [at(0), at(1), at(2), at(3)];
}

/** Each pixel of the picture inside a pane, with how far across and down the pane it lies. */
export function pixelsIn(onto: RgbaImage, pane: Pick<Pane, 'width' | 'height' | 'hold'>, [xx, xy, yx, yy, x, y]: Place, each: (px: number, py: number, across: number, down: number) => void): void {
    const corners = [[0, 0], [pane.width, 0], [0, pane.height], [pane.width, pane.height]].map(([w = 0, h = 0]) => {
        const [a, b] = [w - pane.hold[0], h - pane.hold[1]];
        return [xx * a + xy * b + x, yx * a + yy * b + y] as const;
    });
    const [xs, ys] = [corners.map(c => c[0]), corners.map(c => c[1])];
    const size = xx * yy - xy * yx;
    if (size === 0) return;
    /* spread-ok: a pane's four corners */
    for (let py = Math.max(0, Math.floor(Math.min(...ys))); py < Math.min(onto.height, Math.max(...ys)); py++) {
        /* spread-ok: a pane's four corners */
        for (let px = Math.max(0, Math.floor(Math.min(...xs))); px < Math.min(onto.width, Math.max(...xs)); px++) {
            const [a, b] = [px + 0.5 - x, py + 0.5 - y];
            const across = ((a * yy - b * xy) / size + pane.hold[0]) / pane.width;
            const down = ((b * xx - a * yx) / size + pane.hold[1]) / pane.height;
            if (across >= 0 && across < 1 && down >= 0 && down < 1) each(px, py, across, down);
        }
    }
}

function drawPicture(onto: RgbaImage, pane: Pane, picture: PanePicture, place: Place, textureOf: TextureOf): void {
    const maps = picture.textures.map(name => (name === undefined ? undefined : textureOf(name)));
    pixelsIn(onto, pane, place, (px, py, across, down) => {
        const [u, v] = [mix(picture.at, across, down, 0), mix(picture.at, across, down, 1)];
        const ras: Rgba = [mix(picture.colours, across, down, 0), mix(picture.colours, across, down, 1), mix(picture.colours, across, down, 2), mix(picture.colours, across, down, 3)];
        const sampled = (stage: number): Rgba => {
            const map = maps[picture.setup.stages[stage]?.texMap ?? 0];
            guardNotNull(map, () => `${pane.name} samples a texture it has not`);
            return texel(map, u, v);
        };
        over(onto, px, py, evaluateTev(picture.setup, sampled, ras));
    });
}

/** A hidden pane hides what lies on it. */
export function drawPanes(onto: RgbaImage, panes: readonly Pane[], textureOf: TextureOf, { from = FLAT, after }: { readonly from?: Place; readonly after?: After } = {}): void {
    for (const pane of panes) {
        if (!pane.isVisible) continue;
        const place = placeOf(pane, from);
        if (pane.picture) drawPicture(onto, pane, pane.picture, place, textureOf);
        after?.(pane, place);
        drawPanes(onto, pane.children, textureOf, { from: place, ...(after ? { after } : {}) });
    }
}
