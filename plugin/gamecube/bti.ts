/*! Derived from zeldaret/tww (CC0-1.0): the BTI header of JUTTexture.h (ResTIMG) */
import { Bytes } from '@mabelguide/sdk';

/*
 * BTI, the GameCube's texture file (JUTTexture's ResTIMG): a 0x20-byte header, then the palette
 * and the image, at offsets counted from the header's start. The image is stored in tiles (blocks
 * of 8×8, 8×4 or 4×4 texels by format, rows of tiles left to right, top to bottom), each texel
 * big-endian. A texture inside a J3D model's TEX1 is the same header, its offsets counted from
 * that header too, so `decodeBti(data, at)` reads either.
 */

export interface RgbaImage {
    readonly width: number;
    readonly height: number;
    /** RGBA, width × height × 4 bytes */
    readonly pixels: Uint8Array;
}

const HEADER_BYTES = 0x20;

/* GXTexFmt */
export const GX_TF = {
    I4: 0x0,
    I8: 0x1,
    IA4: 0x2,
    IA8: 0x3,
    RGB565: 0x4,
    RGB5A3: 0x5,
    RGBA8: 0x6,
    C4: 0x8,
    C8: 0x9,
    C14X2: 0xa,
    CMPR: 0xe,
} as const;

/* GXTlutFmt */
export const GX_TL = { IA8: 0, RGB565: 1, RGB5A3: 2 } as const;

/** Each format's tile in texels, and bits per texel. */
const TILES: Readonly<Record<number, { w: number; h: number; bits: number }>> = {
    [GX_TF.I4]: { w: 8, h: 8, bits: 4 },
    [GX_TF.I8]: { w: 8, h: 4, bits: 8 },
    [GX_TF.IA4]: { w: 8, h: 4, bits: 8 },
    [GX_TF.IA8]: { w: 4, h: 4, bits: 16 },
    [GX_TF.RGB565]: { w: 4, h: 4, bits: 16 },
    [GX_TF.RGB5A3]: { w: 4, h: 4, bits: 16 },
    [GX_TF.RGBA8]: { w: 4, h: 4, bits: 32 },
    [GX_TF.C4]: { w: 8, h: 8, bits: 4 },
    [GX_TF.C8]: { w: 8, h: 4, bits: 8 },
    [GX_TF.C14X2]: { w: 4, h: 4, bits: 16 },
    [GX_TF.CMPR]: { w: 8, h: 8, bits: 4 },
};

export interface BtiHeader {
    readonly format: number;
    readonly width: number;
    readonly height: number;
    readonly paletteFormat: number;
    readonly paletteCount: number;
    /** from the header's start */
    readonly paletteOffset: number;
    /** from the header's start */
    readonly imageOffset: number;
}

/** ResTIMG's fields this decoder reads. */
export function readBtiHeader(data: Uint8Array, at = 0): BtiHeader {
    if (at + HEADER_BYTES > data.length) throw new Error('BTI: the header runs off the end');
    const b = new Bytes(data);
    return {
        format: b.readUInt8(at + 0x0),
        width: b.readUInt16BE(at + 0x2),
        height: b.readUInt16BE(at + 0x4),
        paletteFormat: b.readUInt8(at + 0x9),
        paletteCount: b.readUInt16BE(at + 0xa),
        paletteOffset: b.readUInt32BE(at + 0xc),
        imageOffset: b.readUInt32BE(at + 0x1c),
    };
}

/** The bytes the top mip level takes: whole tiles, a part tile padded out. */
export function imageBytes(format: number, width: number, height: number): number {
    const tile = TILES[format];
    if (!tile) throw new Error(`BTI: format 0x${format.toString(16)} isn't one the GameCube draws`);
    const tilesX = Math.ceil(width / tile.w);
    const tilesY = Math.ceil(height / tile.h);
    return (tilesX * tilesY * tile.w * tile.h * tile.bits) / 8;
}

const x5 = (v: number) => (v << 3) | (v >> 2);
const x6 = (v: number) => (v << 2) | (v >> 4);
const x4 = (v: number) => v * 0x11;
const x3 = (v: number) => (v << 5) | (v << 2) | (v >> 1);

type Rgba = [number, number, number, number];

export function rgb565(v: number): Rgba {
    return [x5((v >> 11) & 0x1f), x6((v >> 5) & 0x3f), x5(v & 0x1f), 0xff];
}

/** Opaque RGB555 with the top bit set; else 3 bits of alpha over RGB444. */
export function rgb5a3(v: number): Rgba {
    if (v & 0x8000) return [x5((v >> 10) & 0x1f), x5((v >> 5) & 0x1f), x5(v & 0x1f), 0xff];
    return [x4((v >> 8) & 0xf), x4((v >> 4) & 0xf), x4(v & 0xf), x3((v >> 12) & 0x7)];
}

/** IA8: intensity in the low byte, alpha in the high one. */
const ia8 = (v: number): Rgba => [v & 0xff, v & 0xff, v & 0xff, v >> 8];

function readPalette(data: Uint8Array, h: BtiHeader, at: number): Rgba[] {
    const b = new Bytes(data);
    const start = at + h.paletteOffset;
    if (start + h.paletteCount * 2 > data.length) throw new Error('BTI: the palette runs off the end');
    const colour = { [GX_TL.IA8]: ia8, [GX_TL.RGB565]: rgb565, [GX_TL.RGB5A3]: rgb5a3 }[h.paletteFormat];
    if (!colour) throw new Error(`BTI: palette format ${h.paletteFormat} isn't one the GameCube draws`);
    return Array.from({ length: h.paletteCount }, (_, i) => colour(b.readUInt16BE(start + i * 2)));
}

/* CMPR: a 4×4 block of 8 bytes, two RGB565 ends and 2 bits a texel. With the first end above the
 * second, the middle two are 5:3 and 3:5 blends (the hardware's blend, not DXT1's thirds); else
 * index 2 is the ends' midpoint and index 3 the same colour, transparent. Facts as Dolphin's
 * TextureDecoder_Generic.cpp (DecodeDXTBlock, DXTBlend) decodes them; no code taken from it. */
const blend58 = (p: number, q: number): number => (p * 5 + q * 3) >> 3;
/* rounds toward the first, as C++'s std::midpoint */
const midpoint = (p: number, q: number): number => p + Math.trunc((q - p) / 2);

function cmprBlock(b: Bytes, at: number): Rgba[] {
    const c0 = b.readUInt16BE(at);
    const c1 = b.readUInt16BE(at + 2);
    const a = rgb565(c0);
    const z = rgb565(c1);
    const each = (f: (p: number, q: number) => number, p: Rgba, q: Rgba, alpha: number): Rgba => [f(p[0], q[0]), f(p[1], q[1]), f(p[2], q[2]), alpha];
    const colours: readonly Rgba[] =
        c0 > c1
            ? [a, z, each(blend58, a, z, 0xff), each(blend58, z, a, 0xff)]
            : [a, z, each(midpoint, a, z, 0xff), each(midpoint, a, z, 0)];
    const out: Rgba[] = [];
    for (let row = 0; row < 4; row++) {
        const bits = b.readUInt8(at + 4 + row);
        for (let col = 0; col < 4; col++) out.push(getAt(colours, (bits >> (6 - col * 2)) & 3, 'CMPR colour'));
    }
    return out;
}

/** An entry a computed index must find: a miss is a decoder bug, not a texel. */
function getAt<T>(list: readonly T[], i: number, what: string): T {
    const v = list[i];
    if (v === undefined) throw new Error(`BTI: ${what} ${i} of ${list.length}`);
    return v;
}

/** Each texel of one tile, in the tile's row order, read from `at`. */
function tileTexels(b: Bytes, format: number, at: number, palette: readonly Rgba[]): Rgba[] {
    const lookup = (i: number): Rgba => {
        const c = palette[i];
        if (!c) throw new Error(`BTI: palette index ${i} past its ${palette.length} colours`);
        return c;
    };
    const texels: Rgba[] = [];
    switch (format) {
        /* I4 and I8: the intensity is the alpha too (a fact as Dolphin decodes them) */
        case GX_TF.I4:
        case GX_TF.C4:
            for (let i = 0; i < 32; i++) {
                const byte = b.readUInt8(at + i);
                for (const v of [byte >> 4, byte & 0xf]) texels.push(format === GX_TF.I4 ? [x4(v), x4(v), x4(v), x4(v)] : lookup(v));
            }
            return texels;
        case GX_TF.I8:
        case GX_TF.C8:
            for (let i = 0; i < 32; i++) {
                const v = b.readUInt8(at + i);
                texels.push(format === GX_TF.I8 ? [v, v, v, v] : lookup(v));
            }
            return texels;
        case GX_TF.IA4:
            for (let i = 0; i < 32; i++) {
                const v = b.readUInt8(at + i);
                const l = x4(v & 0xf);
                texels.push([l, l, l, x4(v >> 4)]);
            }
            return texels;
        case GX_TF.IA8:
        case GX_TF.RGB565:
        case GX_TF.RGB5A3:
        case GX_TF.C14X2:
            for (let i = 0; i < 16; i++) {
                const v = b.readUInt16BE(at + i * 2);
                if (format === GX_TF.IA8) texels.push(ia8(v));
                else if (format === GX_TF.RGB565) texels.push(rgb565(v));
                else if (format === GX_TF.RGB5A3) texels.push(rgb5a3(v));
                else texels.push(lookup(v & 0x3fff));
            }
            return texels;
        case GX_TF.RGBA8:
            /* two passes of 32 bytes: alpha and red, then green and blue */
            for (let i = 0; i < 16; i++) {
                texels.push([b.readUInt8(at + i * 2 + 1), b.readUInt8(at + 32 + i * 2), b.readUInt8(at + 32 + i * 2 + 1), b.readUInt8(at + i * 2)]);
            }
            return texels;
        case GX_TF.CMPR: {
            /* four 4×4 blocks: top left, top right, bottom left, bottom right */
            const blocks = [0, 1, 2, 3].map(k => cmprBlock(b, at + k * 8));
            for (let y = 0; y < 8; y++) {
                for (let x = 0; x < 8; x++) {
                    const block = getAt(blocks, (y >> 2) * 2 + (x >> 2), 'CMPR block');
                    texels.push(getAt(block, (y & 3) * 4 + (x & 3), 'CMPR texel'));
                }
            }
            return texels;
        }
    }
    throw new Error(`BTI: format 0x${format.toString(16)} isn't one the GameCube draws`);
}

const PALETTED: ReadonlySet<number> = new Set([GX_TF.C4, GX_TF.C8, GX_TF.C14X2]);

/** A texture's top mip level as RGBA, from the BTI header at `at`. */
export const decodeBti = (data: Uint8Array, at = 0): RgbaImage => decodeTexture(data, at, readBtiHeader(data, at));

/** The same from any header that says what a BTI's does; its offsets count from `at`. */
export function decodeTexture(data: Uint8Array, at: number, h: BtiHeader): RgbaImage {
    const tile = TILES[h.format];
    if (!tile) throw new Error(`BTI: format 0x${h.format.toString(16)} isn't one the GameCube draws`);
    if (h.width === 0 || h.height === 0) throw new Error(`BTI: a ${h.width}×${h.height} texture`);
    const start = at + h.imageOffset;
    if (start + imageBytes(h.format, h.width, h.height) > data.length) throw new Error('BTI: the image runs off the end');
    const palette = PALETTED.has(h.format) ? readPalette(data, h, at) : [];
    const b = new Bytes(data);
    const pixels = new Uint8Array(h.width * h.height * 4);
    const tileBytes = (tile.w * tile.h * tile.bits) / 8;
    const tilesX = Math.ceil(h.width / tile.w);
    const tilesY = Math.ceil(h.height / tile.h);
    for (let ty = 0; ty < tilesY; ty++) {
        for (let tx = 0; tx < tilesX; tx++) {
            const texels = tileTexels(b, h.format, start + (ty * tilesX + tx) * tileBytes, palette);
            texels.forEach((c, i) => {
                const x = tx * tile.w + (i % tile.w);
                const y = ty * tile.h + Math.floor(i / tile.w);
                if (x < h.width && y < h.height) pixels.set(c, (y * h.width + x) * 4);
            });
        }
    }
    return { width: h.width, height: h.height, pixels };
}
