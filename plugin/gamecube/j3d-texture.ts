/*! Derived from zeldaret/tww (CC0-1.0): ResTIMG's wrap fields (JSystem/JUtility/JUTTexture.h) and GXTexWrapMode's numbers */
import { decodeBti, type RgbaImage } from './bti.js';

/*
 * A texture of a J3D model's TEX1 block: its image, decoded by `bti.ts` (TEX1 holds one ResTIMG
 * header per texture, its offsets counted from itself), and how it repeats past its edge, which a
 * map needs to lay it over a surface and a `.bti` icon doesn't.
 */

export const TIMG_BYTES = 0x20;
const WRAP_S_AT = 0x6;
const WRAP_T_AT = 0x7;

/** How a texture repeats past its edge (GXTexWrapMode). */
export const GX_WRAP = { CLAMP: 0, REPEAT: 1, MIRROR: 2 } as const;

export interface TimgTexture {
    readonly image: RgbaImage;
    readonly wrapS: number;
    readonly wrapT: number;
}

/** The texture whose header starts at `at` in `data`. */
export function readTimg(data: Uint8Array, at: number): TimgTexture {
    if (at < 0 || at + TIMG_BYTES > data.length) throw new Error(`a texture header at ${at} runs off the end (${data.length} bytes)`);
    const wrapS = data[at + WRAP_S_AT] ?? 0;
    const wrapT = data[at + WRAP_T_AT] ?? 0;
    for (const wrap of [wrapS, wrapT]) {
        if (wrap > GX_WRAP.MIRROR) throw new Error(`a texture header at ${at} has wrap mode ${wrap}`);
    }
    return { image: decodeBti(data, at), wrapS, wrapT };
}
