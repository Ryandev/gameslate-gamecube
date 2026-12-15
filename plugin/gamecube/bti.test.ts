import { describe, expect, it } from 'vitest';
import { decodeBti, GX_TF, GX_TL, imageBytes, rgb5a3, rgb565 } from './bti.js';
import { writer } from './fixtures/fake-disc.js';

/* Hand-made textures: a header (ResTIMG's fields this reads), then the palette and the image. */
function bti(format: number, width: number, height: number, image: readonly number[], palette?: { format: number; colours: readonly number[] }): Uint8Array {
    const paletteAt = 0x20;
    const imageAt = paletteAt + (palette ? palette.colours.length * 2 : 0);
    const w = writer()
        .u8(format)
        .u8(0)
        .u16(width)
        .u16(height)
        .u8(0)
        .u8(0)
        .u8(palette ? 1 : 0)
        .u8(palette?.format ?? 0)
        .u16(palette?.colours.length ?? 0)
        .u32(palette ? paletteAt : 0)
        .pad(0x1c)
        .u32(imageAt);
    for (const c of palette?.colours ?? []) w.u16(c);
    return w.raw(image).done();
}

/* a header claiming more colours than the file holds */
function withPaletteCount(tex: Uint8Array, count: number): Uint8Array {
    const out = tex.slice();
    new DataView(out.buffer).setUint16(0xa, count);
    return out;
}

const pixel = (img: { width: number; pixels: Uint8Array }, x: number, y: number) =>
    [...img.pixels.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];

describe('texel colours', () => {
    it.each([
        [0xffff, [255, 255, 255, 255]],
        [0x8000 | (31 << 10), [255, 0, 0, 255]],
        [0x7f00, [255, 0, 0, 255]],
        [0x0f0f, [255, 0, 255, 0]],
        [0x3abc, [170, 187, 204, 109]],
    ])('RGB5A3 %s', (v, rgba) => expect(rgb5a3(v)).toEqual(rgba));
    it.each([
        [0xf800, [255, 0, 0, 255]],
        [0x07e0, [0, 255, 0, 255]],
        [0x001f, [0, 0, 255, 255]],
    ])('RGB565 %s', (v, rgba) => expect(rgb565(v)).toEqual(rgba));
});

describe('decodeBti', () => {
    it('reads RGB5A3 in 4×4 tiles, left to right, then down', () => {
        /* 8×4: two tiles, the first all white, the second red; texel 5 of the first is clear */
        const image = [...Array.from({ length: 16 }, (_, i) => (i === 5 ? [0x00, 0x00] : [0xff, 0xff])).flat(), ...Array.from({ length: 16 }, () => [0xfc, 0x00]).flat()];
        const img = decodeBti(bti(GX_TF.RGB5A3, 8, 4, image));
        expect([img.width, img.height]).toEqual([8, 4]);
        expect(pixel(img, 0, 0)).toEqual([255, 255, 255, 255]);
        expect(pixel(img, 1, 1)).toEqual([0, 0, 0, 0]);
        expect(pixel(img, 4, 0)).toEqual([255, 0, 0, 255]);
        expect(pixel(img, 7, 3)).toEqual([255, 0, 0, 255]);
    });

    it('crops a texture narrower than its tiles', () => {
        const image = Array.from({ length: 16 }, (_, i) => [0x80, i]).flat();
        const img = decodeBti(bti(GX_TF.RGB5A3, 3, 2, image));
        expect(img.pixels.length).toBe(3 * 2 * 4);
        /* texel (2, 1) is the tile's 6th: x + y × 4 */
        expect(pixel(img, 2, 1)).toEqual(rgb5a3(0x8006));
    });

    it('reads I4 two texels a byte, high nibble first, in 8×8 tiles, intensity as alpha', () => {
        const image = [0x0f, ...Array.from({ length: 31 }, () => 0x88)];
        const img = decodeBti(bti(GX_TF.I4, 8, 8, image));
        /* the intensity is the alpha too, as Dolphin's generic decoder reads I4 and I8 */
        expect(pixel(img, 0, 0)).toEqual([0, 0, 0, 0]);
        expect(pixel(img, 1, 0)).toEqual([255, 255, 255, 255]);
        expect(pixel(img, 7, 7)).toEqual([0x88, 0x88, 0x88, 0x88]);
    });

    it('reads IA4 (alpha high) and IA8 (alpha first)', () => {
        const ia4 = decodeBti(bti(GX_TF.IA4, 8, 4, [0xf3, ...Array.from({ length: 31 }, () => 0)]));
        expect(pixel(ia4, 0, 0)).toEqual([0x33, 0x33, 0x33, 0xff]);
        const ia8 = decodeBti(bti(GX_TF.IA8, 4, 4, [0x40, 0x90, ...Array.from({ length: 30 }, () => 0)]));
        expect(pixel(ia8, 0, 0)).toEqual([0x90, 0x90, 0x90, 0x40]);
    });

    it('reads RGBA8 from its two passes: alpha and red, then green and blue', () => {
        const ar = Array.from({ length: 16 }, (_, i) => [0x80, i]).flat();
        const gb = Array.from({ length: 16 }, (_, i) => [i * 2, i * 3]).flat();
        const img = decodeBti(bti(GX_TF.RGBA8, 4, 4, [...ar, ...gb]));
        expect(pixel(img, 1, 1)).toEqual([5, 10, 15, 0x80]);
    });

    it('reads C8 and C4 through their palettes', () => {
        const palette = { format: GX_TL.RGB565, colours: [0x0000, 0xf800, 0x07e0] };
        const c8 = decodeBti(bti(GX_TF.C8, 8, 4, [2, 1, ...Array.from({ length: 30 }, () => 0)], palette));
        expect(pixel(c8, 0, 0)).toEqual([0, 255, 0, 255]);
        expect(pixel(c8, 1, 0)).toEqual([255, 0, 0, 255]);
        const c4 = decodeBti(bti(GX_TF.C4, 8, 8, [0x12, ...Array.from({ length: 31 }, () => 0)], { format: GX_TL.IA8, colours: [0x0000, 0xff10, 0x8020] }));
        expect(pixel(c4, 0, 0)).toEqual([0x10, 0x10, 0x10, 0xff]);
        expect(pixel(c4, 1, 0)).toEqual([0x20, 0x20, 0x20, 0x80]);
    });

    it('throws on a palette index past the palette', () =>
        expect(() => decodeBti(bti(GX_TF.C8, 8, 4, [3, ...Array.from({ length: 31 }, () => 0)], { format: GX_TL.RGB565, colours: [0, 0] }))).toThrow(
            /index 3 past its 2/,
        ));

    it('reads CMPR: four 4×4 blocks a tile; ends in order blend 5:3 and 3:5, else the midpoint, and clear', () => {
        /* red over blue: indices 0, 1, 2, 3 */
        const opaque = [0xf8, 0x00, 0x00, 0x1f, 0b00011011, 0, 0, 0];
        /* blue under red: indices 3, 2 */
        const clear = [0x00, 0x1f, 0xf8, 0x00, 0b11100000, 0, 0, 0];
        /* equal ends: the three-colour mode, index 3 clear */
        const equal = [0xf8, 0x00, 0xf8, 0x00, 0b11000000, 0, 0, 0];
        const img = decodeBti(bti(GX_TF.CMPR, 8, 8, [...opaque, ...clear, ...equal, ...opaque]));
        expect(pixel(img, 0, 0)).toEqual([255, 0, 0, 255]);
        expect(pixel(img, 1, 0)).toEqual([0, 0, 255, 255]);
        /* Dolphin's DXTBlend: (5 × near + 3 × far) >> 3, not DXT1's thirds (170, 85) */
        expect(pixel(img, 2, 0)).toEqual([159, 0, 95, 255]);
        expect(pixel(img, 3, 0)).toEqual([95, 0, 159, 255]);
        /* the midpoint rounds toward the first end, as std::midpoint: clear at index 3, opaque at 2 */
        expect(pixel(img, 4, 0)).toEqual([127, 0, 128, 0]);
        expect(pixel(img, 5, 0)).toEqual([127, 0, 128, 255]);
        expect(pixel(img, 0, 4)).toEqual([255, 0, 0, 0]);
        expect(pixel(img, 4, 4)).toEqual([255, 0, 0, 255]);
    });

    it('reads RGB565 as an image', () => {
        const img = decodeBti(bti(GX_TF.RGB565, 4, 4, [0x07, 0xe0, 0xf8, 0x00, ...Array.from({ length: 28 }, () => 0)]));
        expect([pixel(img, 0, 0), pixel(img, 1, 0)]).toEqual([
            [0, 255, 0, 255],
            [255, 0, 0, 255],
        ]);
    });

    it('reads C14X2 two bytes a texel, its top two bits ignored', () => {
        const palette = { format: GX_TL.RGB565, colours: [0x0000, 0xf800, 0x07e0] };
        const img = decodeBti(bti(GX_TF.C14X2, 4, 4, [0xc0, 0x02, 0x00, 0x01, ...Array.from({ length: 28 }, () => 0)], palette));
        expect([pixel(img, 0, 0), pixel(img, 1, 0)]).toEqual([
            [0, 255, 0, 255],
            [255, 0, 0, 255],
        ]);
    });

    it('reads a header at an offset, its own offsets counted from it', () => {
        const tex = bti(GX_TF.I8, 8, 4, Array.from({ length: 32 }, (_, i) => i));
        const inside = new Uint8Array([...new Uint8Array(0x40), ...tex]);
        expect(pixel(decodeBti(inside, 0x40), 3, 1)).toEqual([11, 11, 11, 11]);
    });

    it.each([
        ['an image past the end', bti(GX_TF.RGB5A3, 8, 8, [0, 0]), /image runs off/],
        ['a format the GameCube has none of', bti(0x7, 4, 4, Array.from({ length: 64 }, () => 0)), /format 0x7/],
        ['an empty texture', bti(GX_TF.I8, 0, 4, []), /0×4/],
        ['a short header', new Uint8Array(0x10), /header runs off/],
        ['a palette past the end', withPaletteCount(bti(GX_TF.C8, 8, 4, Array.from({ length: 32 }, () => 0), { format: GX_TL.RGB565, colours: [0, 0] }), 0x100), /palette runs off/],
        ['a palette format the GameCube has none of', bti(GX_TF.C8, 8, 4, Array.from({ length: 32 }, () => 0), { format: 3, colours: [0, 0] }), /palette format 3/],
    ])('throws on %s', (_, data, error) => expect(() => decodeBti(data)).toThrow(error));

    it('sizes an image in whole tiles', () => {
        expect(imageBytes(GX_TF.CMPR, 48, 48)).toBe(48 * 48 / 2);
        expect(imageBytes(GX_TF.RGB5A3, 5, 5)).toBe(8 * 8 * 2);
    });
});
