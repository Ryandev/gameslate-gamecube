import { describe, expect, it } from 'vitest';
import { GX_TF } from './bti.js';
import { readSmallestTimg, readTimg, TIMG_BYTES } from './j3d-texture.js';

/* a header at 4 (after 4 bytes the test leaves), its I8 image right after it */
function timg(wrapS: number, wrapT: number): Uint8Array {
    const data = new Uint8Array(4 + TIMG_BYTES + 32);
    const view = new DataView(data.buffer);
    data[4] = GX_TF.I8;
    view.setUint16(4 + 2, 8);
    view.setUint16(4 + 4, 4);
    data[4 + 6] = wrapS;
    data[4 + 7] = wrapT;
    view.setUint32(4 + 0x1c, TIMG_BYTES);
    data.fill(77, 4 + TIMG_BYTES);
    return data;
}

describe('readTimg', () => {
    it('decodes the image its header points to, counted from the header, with its wrap modes', () => {
        const t = readTimg(timg(2, 0), 4);
        expect([t.image.width, t.image.height, t.wrapS, t.wrapT]).toEqual([8, 4, 2, 0]);
        expect(t.image.pixels[0]).toBe(77);
    });

    it('refuses a wrap mode GX has none of, and a header past the end', () => {
        expect(() => readTimg(timg(3, 0), 4)).toThrow(/wrap mode 3/);
        expect(() => readTimg(timg(0, 0), 40)).toThrow(/runs off the end/);
    });
});

describe('readSmallestTimg', () => {
    /* 16 by 8, 8 by 4 and 4 by 2, one value each: an I8 tile is 8 by 4, so 128, 32 and 32 bytes */
    const copies = (levels: number): Uint8Array => {
        const data = new Uint8Array(TIMG_BYTES + 128 + 32 + 32);
        const view = new DataView(data.buffer);
        data[0] = GX_TF.I8;
        view.setUint16(2, 16);
        view.setUint16(4, 8);
        data[6] = 1;
        data[0x18] = levels;
        view.setUint32(0x1c, TIMG_BYTES);
        data.fill(200, TIMG_BYTES).fill(100, TIMG_BYTES + 128).fill(30, TIMG_BYTES + 160);
        return data;
    };

    it('decodes the last copy at its own size, and the whole texture where there is one alone', () => {
        const far = readSmallestTimg(copies(3), 0);
        expect([far.image.width, far.image.height, far.image.pixels[0], far.wrapS]).toEqual([4, 2, 30, 1]);
        expect(readSmallestTimg(copies(2), 0).image.pixels[0]).toBe(100);
        expect(readSmallestTimg(copies(1), 0)).toEqual(readTimg(copies(1), 0));
    });

    it('refuses more copies than the file holds', () => {
        expect(() => readSmallestTimg(copies(5), 0)).toThrow(/the image runs off the end/);
    });
});
