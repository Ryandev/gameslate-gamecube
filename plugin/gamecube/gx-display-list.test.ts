import { describe, expect, it } from 'vitest';
import { writer } from './fixtures/fake-disc.js';
import { drawnTriangles, GX_ATTR, GX_ATTR_TYPE, trianglesOf, type VertexFormat } from './gx-display-list.js';

/* positions as s16 with 2 fraction bits, so 4 reads as 1; colours RGBA8; coordinates f32 */
const positions = (pts: ReadonlyArray<readonly [number, number, number]>): VertexFormat => {
    const w = writer();
    for (const p of pts) for (const v of p) w.u16((v * 4) & 0xffff);
    return { attr: GX_ATTR.POS, count: 1, type: 3, frac: 2, data: w.done() };
};
const colours: VertexFormat = { attr: GX_ATTR.CLR0, count: 1, type: 5, frac: 0, data: Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]) };
const coords = (set: number): VertexFormat => ({ attr: GX_ATTR.TEX0 + set, count: 1, type: 4, frac: 0, data: writer().f32(0.25).f32(0.75).f32(0.5).f32(1).done() });
const square = positions([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]);

describe('trianglesOf', () => {
    it('splits strips with every second triangle turned, fans about their first vertex and quads in two', () => {
        expect(trianglesOf(0x98, [0, 1, 2, 3])).toEqual([[0, 1, 2], [2, 1, 3]]);
        expect(trianglesOf(0xa0, [0, 1, 2, 3])).toEqual([[0, 1, 2], [0, 2, 3]]);
        expect(trianglesOf(0x80, [0, 1, 2, 3])).toEqual([[0, 1, 2], [0, 2, 3]]);
        expect(trianglesOf(0xa8, [0, 1])).toEqual([]);
        expect(() => trianglesOf(0xc0, [0, 1, 2])).toThrow(/primitive c0/);
    });
});

describe('drawnTriangles', () => {
    it('reads each vertex through its indices, 8 or 16 bits, with its matrix slot', () => {
        const dl = writer().u8(0x08).raw([0, 0, 0, 0, 0]).u8(0x61).raw([0, 0, 0, 0]).u8(0x90).u16(3);
        for (const [i, m] of [[0, 3], [1, 6], [2, 0]] as const) dl.u8(m).u16(i).u8(i % 2).u8(i % 2);
        const tris = drawnTriangles(
            dl.done(),
            [
                { attr: GX_ATTR.PNMTXIDX, type: GX_ATTR_TYPE.DIRECT },
                { attr: GX_ATTR.POS, type: GX_ATTR_TYPE.INDEX16 },
                { attr: GX_ATTR.CLR0, type: GX_ATTR_TYPE.INDEX8 },
                { attr: GX_ATTR.TEX0 + 1, type: GX_ATTR_TYPE.INDEX8 },
            ],
            [square, colours, coords(1)],
            1,
        );
        expect(tris).toHaveLength(1);
        const [a, b, c] = tris[0] ?? [];
        expect([a?.x, a?.z, b?.x, c?.z]).toEqual([0, 0, 1, 1]);
        expect([a?.matrix, b?.matrix, c?.matrix]).toEqual([1, 2, 0]);
        expect([b?.r, b?.g, b?.b, b?.a]).toEqual([5, 6, 7, 8]);
        expect([b?.u, b?.v]).toEqual([0.5, 1]);
    });

    it('reads no coordinates when the material shows none, leaves a shape with no colours white, and refuses a set the shape does not send', () => {
        const dl = writer().u8(0x90).u16(3).u8(0).u8(0).u8(1).u8(1).u8(2).u8(0).done();
        const attrs = [{ attr: GX_ATTR.POS, type: GX_ATTR_TYPE.INDEX8 }, { attr: GX_ATTR.TEX0 + 1, type: GX_ATTR_TYPE.INDEX8 }];
        const [t] = drawnTriangles(dl, attrs, [square, coords(1)], undefined);
        expect([t?.[1].u, t?.[1].v, t?.[1].r, t?.[1].a]).toEqual([0, 0, 255, 255]);
        expect(() => drawnTriangles(dl, attrs, [square, coords(1)], 0)).toThrow(/texture coordinates 0, which the shape doesn't send/);
    });

    it.each([
        ['RGB565', 0, [0xf8, 0x1f], [255, 0, 255, 255]],
        ['RGB8', 1, [10, 20, 30], [10, 20, 30, 255]],
        ['RGBX8', 2, [10, 20, 30, 99], [10, 20, 30, 255]],
        ['RGBA4', 3, [0x12, 0x3f], [0x11, 0x22, 0x33, 0xff]],
        ['RGBA6', 4, [0xfc, 0x0f, 0xc0], [255, 0, 255, 0]],
        ['RGBA8', 5, [1, 2, 3, 4], [1, 2, 3, 4]],
    ] as const)('reads a %s vertex colour', (_name, type, bytes, rgba) => {
        const dl = writer().u8(0x90).u16(3).u8(0).u8(0).u8(1).u8(0).u8(2).u8(0).done();
        const colour: VertexFormat = { attr: GX_ATTR.CLR0, count: 1, type, frac: 0, data: Uint8Array.from(bytes) };
        const [t] = drawnTriangles(dl, [{ attr: GX_ATTR.POS, type: GX_ATTR_TYPE.INDEX8 }, { attr: GX_ATTR.CLR0, type: GX_ATTR_TYPE.INDEX8 }], [square, colour], undefined);
        expect([t?.[0].r, t?.[0].g, t?.[0].b, t?.[0].a]).toEqual(rgba);
    });

    it.each([
        ['U8', 0, [4, 8], [1, 2]],
        ['S8', 1, [0xfc, 8], [-1, 2]],
        ['U16', 2, [0, 4, 0, 8], [1, 2]],
    ] as const)('reads %s positions with their fraction bits, XY only with z 0', (_name, type, bytes, xy) => {
        const dl = writer().u8(0x90).u16(3).u8(0).u8(0).u8(0).done();
        const pos: VertexFormat = { attr: GX_ATTR.POS, count: 0, type, frac: 2, data: Uint8Array.from(bytes) };
        const [t] = drawnTriangles(dl, [{ attr: GX_ATTR.POS, type: GX_ATTR_TYPE.INDEX8 }], [pos], undefined);
        expect([t?.[0].x, t?.[0].y, t?.[0].z]).toEqual([...xy, 0]);
    });

    it('refuses a call to another list, an unknown command, a draw past its end and an index past its array', () => {
        const pos = [{ attr: GX_ATTR.POS, type: GX_ATTR_TYPE.INDEX8 }];
        expect(() => drawnTriangles(Uint8Array.from([0x40, 0, 0, 0, 0, 0, 0, 0, 0]), pos, [square],undefined)).toThrow(/calls another/);
        expect(() => drawnTriangles(Uint8Array.from([0x18]), pos, [square],undefined)).toThrow(/command 18/);
        expect(() => drawnTriangles(Uint8Array.from([0x90, 0, 3, 0, 1]), pos, [square],undefined)).toThrow(/runs off/);
        expect(() => drawnTriangles(Uint8Array.from([0x90, 0, 3, 0, 1, 9]), pos, [square],undefined)).toThrow(/element 9/);
        expect(() => drawnTriangles(Uint8Array.from([0x90, 0, 3, 0, 1, 2]), pos, [],undefined)).toThrow(/no vertex array/);
        expect(() => drawnTriangles(Uint8Array.from([]), [{ attr: GX_ATTR.CLR0, type: GX_ATTR_TYPE.INDEX8 }], [colours],undefined)).toThrow(/no positions/);
    });
});
