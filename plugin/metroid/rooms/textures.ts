/*! Derived from PrimeDecomp/echoes (CC0-1.0): the texture layout as its CTexture and CGraphicsPalette read it, and its formats' numbers (ETexelFormat) */
import { Bytes, guard } from '@mabelguide/sdk';
import { decodeBti, GX_TF, imageBytes } from '../../gamecube/bti.js';
import type { Pak } from '../pak.js';
import { call, put, read, take } from './wasm.js';

/*
 * A texture (TXTR): its format, its size, how many sizes it holds, a palette for the formats with
 * one, then the picture whole, at half the size, at a quarter and so on. A map shows a room from so
 * far off that a small one is all it needs, and the game made those itself.
 */
const HEADER_BYTES = 12;
/* the game's number for each format, as the console's own */
const FORMATS = [GX_TF.I4, GX_TF.I8, GX_TF.IA4, GX_TF.IA8, GX_TF.C4, GX_TF.C8, GX_TF.C14X2, GX_TF.RGB565, GX_TF.RGB5A3, GX_TF.RGBA8, GX_TF.CMPR] as const;
const PALETTED: ReadonlySet<number> = new Set([GX_TF.C4, GX_TF.C8, GX_TF.C14X2]);
const PALETTE_HEADER_BYTES = 8;
const BTI_HEADER_BYTES = 0x20;

/** A picture in the module: where its texels are, four bytes each. */
export interface Texels {
    readonly at: number;
    readonly width: number;
    readonly height: number;
}

/** A texture's file in the module. */
interface TextureFile {
    readonly at: number;
    readonly head: Bytes;
}

/* what is read of a file outside the module: its header, and a palette's */
const HEAD_BYTES = HEADER_BYTES + PALETTE_HEADER_BYTES;

function openTexture(pak: Pak, id: number): TextureFile {
    const { at, size } = pak.inModule('TXTR', id);
    return { at, head: new Bytes(read(at, Math.min(HEAD_BYTES, size))) };
}

/** The texture's own size, its longer side. */
const sideOf = ({ head }: TextureFile): number => Math.max(head.readUInt16BE(4), head.readUInt16BE(6));

/** The texture at the size the game made that is at most `side` across, or its smallest. */
function decodeTexture({ at: file, head }: TextureFile, side: number): Texels {
    const format = FORMATS[head.readUInt32BE(0)];
    guard(format !== undefined, () => `a texture of format ${head.readUInt32BE(0)}`);
    let width = head.readUInt16BE(4);
    let height = head.readUInt16BE(6);
    const sizes = head.readUInt32BE(8);
    let at = file + HEADER_BYTES;
    let palette = { at, format: 0, count: 0 };
    if (PALETTED.has(format)) {
        palette = { at: at + PALETTE_HEADER_BYTES, format: head.readUInt32BE(HEADER_BYTES), count: head.readUInt16BE(HEADER_BYTES + 4) * head.readUInt16BE(HEADER_BYTES + 6) };
        at = palette.at + palette.count * 2;
    }
    for (let i = 1; i < sizes && Math.max(width, height) > side; i++) {
        at += imageBytes(format, width, height);
        width = Math.max(1, width >> 1);
        height = Math.max(1, height >> 1);
    }
    if (format === GX_TF.CMPR) {
        const out = take(width * height * 4);
        /* bti.ts's colours (textures.test.ts compares them) */
        call('cmpr', at, width, height, out);
        return { at: out, width, height };
    }
    /* the same bytes under the header the console's other games give them */
    const image = read(at, imageBytes(format, width, height));
    const bti = new Uint8Array(BTI_HEADER_BYTES + palette.count * 2 + image.length);
    const v = new DataView(bti.buffer);
    v.setUint8(0, format);
    v.setUint16(2, width);
    v.setUint16(4, height);
    v.setUint8(9, palette.format);
    v.setUint16(10, palette.count);
    v.setUint32(12, BTI_HEADER_BYTES);
    v.setUint32(0x1c, BTI_HEADER_BYTES + palette.count * 2);
    bti.set(read(palette.at, palette.count * 2), BTI_HEADER_BYTES);
    bti.set(image, BTI_HEADER_BYTES + palette.count * 2);
    return { at: put(decodeBti(bti).pixels), width, height };
}

/**
 * Textures by the size wanted, each kept in the module for as long as the buffers round it: a room
 * has some eighty and shares most with its neighbours, and to copy one in took longer than to draw with it.
 */
export function textureCache(pak: Pak): (id: number, wanted: number) => Texels {
    const sides = new Map<number, number>();
    const made = new Map<string, Texels>();
    const sizeFor = (own: number, wanted: number) => 2 ** Math.max(0, Math.ceil(Math.log2(Math.min(own, wanted))));
    return (id, wanted) => {
        const own = sides.get(id);
        const known = own === undefined ? undefined : made.get(`${id} ${sizeFor(own, wanted)}`);
        if (known) return known;
        const base = call('here');
        const file = openTexture(pak, id);
        const side = sizeFor(sideOf(file), wanted);
        const texels = decodeTexture(file, side);
        /* its file is let go of */
        call('settle', base, texels.at, texels.width * texels.height * 4);
        const kept = { ...texels, at: base };
        sides.set(id, sideOf(file));
        made.set(`${id} ${side}`, kept);
        return kept;
    };
}
