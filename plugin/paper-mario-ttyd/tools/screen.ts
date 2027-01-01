/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): where the game puts the parts of its points display (src/statuswindow.c) and a number's digits (src/driver/icondrv.c), and their numbers in the icon list (include/icon_ids.h) */
import { guard } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import { sampleBetween } from '../../gamecube/sample.js';

/*
 * The top of the game's own screen for Ref, put together from the disc's pictures as the game does it: Mario's
 * and Goombella's points, Star Points, coins and Star Power. The numbers in it are made up.
 */

/** A part: the icon, its middle, its bottom edge, its size against the picture's own. */
type Part = readonly [icon: number, x: number, bottom: number, scale?: number];

export const SCREEN_SIZE = { width: 608, height: 100 } as const;
/* what lies behind it in the game is the room: a calm dusk stands in for one */
const BEHIND = [58, 74, 104] as const;
/* the strip starts a little above the first row */
const ABOVE = 8;

const [BANNER_HP, BANNER_FP, BANNER_SP, BANNER_COINS] = [0x1d8, 0x1d9, 0x1da, 0x1db];
const [TIMES, SLASH, DIGIT] = [0x1de, 0x1e0, 0x1e1];
const [MARIO, GOOMBELLA, FP, SP, STAR_POINTS, COIN] = [0x1ab, 0x1ac, 0x1b9, 0x1ba, 0x1bb, 0x1bc];
const [ORB, ORB_EMPTY] = [0x1bf, 0x1c7];

const PARTS: readonly Part[] = [
    [BANNER_HP, 108, 40], [MARIO, 38, 40], [SLASH, 124, 34], [BANNER_FP, 288, 40], [FP, 220, 40], [SLASH, 305, 34], [BANNER_COINS, 492, 40],
    [STAR_POINTS, 400, 40], [COIN, 490, 40], [TIMES, 422, 34], [TIMES, 512, 34], [BANNER_SP, 360, 76], [SP, 220, 80, 0.9],
    [BANNER_HP, 108, 76], [GOOMBELLA, 38, 80], [SLASH, 124, 70],
];

/** A number from its last digit on; each digit has a large and a small picture, one after the other. */
function digits(value: number, x: number, bottom: number, small = false): Part[] {
    const step = small ? 16 : 20;
    return [...String(value)].reverse().map((digit, i) => [DIGIT + Number(digit) * 2 + (small ? 1 : 0), x - i * step, bottom] as const);
}
const NUMBERS: readonly Part[] = [
    ...digits(8, 104, 36), ...digits(10, 170, 35, true), ...digits(5, 286, 36), ...digits(10, 352, 35, true), ...digits(42, 462, 36), ...digits(57, 572, 36),
    ...digits(7, 104, 72), ...digits(10, 170, 72, true),
];
/* two stars' worth, one of it there */
const ORBS: readonly Part[] = [[ORB, 260, 71], [ORB_EMPTY, 292, 71]];

function draw(onto: RgbaImage, picture: RgbaImage, [, middle, bottom, scale = 1]: Part): void {
    const [w, h] = [picture.width * scale, picture.height * scale];
    const [left, top] = [middle - w / 2, bottom + ABOVE - h];
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(onto.height, top + h); y++) {
        for (let x = Math.max(0, Math.floor(left)); x < Math.min(onto.width, left + w); x++) {
            const [r, g, b, a] = sampleBetween(picture, (x + 0.5 - left) / scale - 0.5, (y + 0.5 - top) / scale - 0.5);
            const at = (y * onto.width + x) * 4;
            [r, g, b].forEach((over, c) => (onto.pixels[at + c] = Math.round((over * a + (onto.pixels[at + c] ?? 0) * (255 - a)) / 255)));
        }
    }
}

/** `iconOf` gives the picture the icon list has under a number. */
export function drawScreen(iconOf: (icon: number) => RgbaImage): RgbaImage {
    const { width, height } = SCREEN_SIZE;
    const pixels = new Uint8Array(width * height * 4);
    for (let i = 0; i < pixels.length; i += 4) pixels.set([...BEHIND, 255], i);
    const screen = { width, height, pixels };
    for (const part of [...PARTS, ...ORBS, ...NUMBERS]) draw(screen, iconOf(part[0]), part);
    return screen;
}

const SOLID = 32;
/** A picture without the empty edge around it. */
export function trimmed({ width, height, pixels }: RgbaImage): RgbaImage {
    let [left, top, right, bottom] = [width, height, -1, -1];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if ((pixels[(y * width + x) * 4 + 3] ?? 0) < SOLID) continue;
            [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
        }
    }
    guard(right >= 0, 'the picture is empty');
    const [w, h] = [right - left + 1, bottom - top + 1];
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) out.set(pixels.subarray(((top + y) * width + left) * 4, ((top + y) * width + right + 1) * 4), y * w * 4);
    return { width: w, height: h, pixels: out };
}
