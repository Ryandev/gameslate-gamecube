import { describe, expect, it } from 'vitest';
import { cardPicture, enemyPictures, isDark, rimmed } from './rim.js';

type Colour = readonly [number, number, number];
/** A square of one colour in the middle of a clear picture. */
const square = (px: number, from: number, to: number, [r, g, b]: Colour) => {
    const pixels = new Uint8Array(px * px * 4);
    for (let y = from; y < to; y++) for (let x = from; x < to; x++) pixels.set([r, g, b, 255], (y * px + x) * 4);
    return { width: px, height: px, pixels };
};
const pixel = ({ width, pixels }: { width: number; pixels: Uint8Array }, x: number, y: number) => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
const BLACK: Colour = [20, 30, 25];
const PALE = [236, 232, 220, 255];

describe('a pale line round a dark picture', () => {
    it('is drawn all round it, even where it fills the picture, and leaves the picture’s own pixels', () => {
        const made = rimmed(square(56, 0, 56, BLACK));
        expect([made.width, made.height]).toEqual([60, 60]);
        for (const [x, y] of [[1, 30], [58, 30], [30, 1], [30, 58]] as const) expect(pixel(made, x, y)).toEqual(PALE);
        for (const [x, y] of [[2, 2], [30, 30], [57, 57]] as const) expect(pixel(made, x, y)).toEqual([...BLACK, 255]);
    });

    it('is no wider than its share, and nothing lies beyond it', () => {
        const made = rimmed(square(112, 40, 60, BLACK));
        /* 112 / 28: 4 wide, soft over the last */
        const row = Array.from({ length: made.width }, (_, x) => pixel(made, x, 54)[3]);
        expect(row.filter(a => a === 255)).toHaveLength(20 + 2 * 3);
        expect(row.slice(0, 40)).toEqual(Array.from({ length: 40 }, () => 0));
    });

    it('is on the mark alone: the card of a dark one has the picture as it was', () => {
        const picture = square(28, 4, 24, BLACK);
        const made = enemyPictures('Black Beetle', picture, ['Black Beetle']).flatMap(o => (o.kind === 'image' ? [o] : []));
        expect(made.map(o => o.id)).toEqual(['black_beetle', 'card_black_beetle']);
        expect(made[0]?.pixels).toEqual(rimmed(picture).pixels);
        expect(made[1]?.pixels).toBe(picture.pixels);
        expect(cardPicture('Black Beetle', ['Black Beetle'])).toBe('card_black_beetle');
    });

    it('isn’t drawn for one that stands out, whose mark and card have one picture', () => {
        const picture = square(28, 4, 24, [250, 220, 60]);
        expect(isDark(picture)).toBe(false);
        expect(enemyPictures('Yellow Frog', picture, ['Black Beetle'])).toMatchObject([{ id: 'yellow_frog', pixels: picture.pixels }]);
        expect(cardPicture('Yellow Frog', ['Black Beetle'])).toBe('yellow_frog');
    });

    it('has its limit at a luminance of a tenth, for half of what is drawn', () => {
        /* a grey of 89 is 0.0999 bright, one of 90 is 0.1022 */
        const [under, over] = [[89, 89, 89], [90, 90, 90]] as const;
        expect([isDark(square(20, 2, 18, under)), isDark(square(20, 2, 18, over))]).toEqual([true, false]);
        /* the same picture with one row more or less of it dark: 9 of 16, and 8 */
        const rows = (dark: number) => {
            const picture = square(16, 0, 16, over);
            for (let i = 0; i < dark * 16; i++) picture.pixels.set(under, i * 4);
            return picture;
        };
        expect([isDark(rows(9)), isDark(rows(8))]).toEqual([true, false]);
    });

    it('goes by what is drawn, not by the clear ground round it', () => {
        expect(isDark(square(100, 48, 52, [240, 240, 240]))).toBe(false);
        expect(isDark(square(100, 48, 52, BLACK))).toBe(true);
    });
});
