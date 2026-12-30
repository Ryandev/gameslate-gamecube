import { Bytes, guard } from '@mabelguide/sdk';
import { decodeTexture, GX_TF, imageBytes, type BtiHeader, type RgbaImage } from '../../gamecube/bti.js';
import { roomModule } from './wasm.js';

/* A TPL, the GameCube's list of textures: for each, where its header and its palette's lie. */

const TPL_VERSION = 0x0020af30;
const HEADER_BYTES = 12;
const ENTRY_BYTES = 8;
const TEXTURES_MAX = 0x400;

/* The kinds nearly all of a room's textures are, decoded by the plugin's WebAssembly module: a room
 * has a few million points of them. */
function decoded(data: Uint8Array, header: BtiHeader): RgbaImage {
    const { format, width, height, imageOffset } = header;
    const length = imageBytes(format, width, height);
    const isFast = format === GX_TF.CMPR || format === GX_TF.I4;
    if (!isFast || width === 0 || height === 0 || imageOffset + length > data.length) return decodeTexture(data, 0, header);
    const module = roomModule();
    const from = module.put(data.subarray(imageOffset, imageOffset + length));
    const out = module.take(width * height * 4);
    module.call('decode', from, format === GX_TF.CMPR ? 1 : 0, width, height, out);
    return { width, height, pixels: module.read(out, width * height * 4) };
}

/** Reads each texture of the list at `at` when it is first asked for. */
export function readTpl(file: Uint8Array, at = 0): Array<() => RgbaImage> {
    const data = file.subarray(at);
    guard(data.length >= HEADER_BYTES, 'a texture list shorter than its header');
    const b = new Bytes(data);
    guard(b.readUInt32BE(0) === TPL_VERSION, () => `a texture list of version 0x${b.readUInt32BE(0).toString(16)}`);
    const count = b.readUInt32BE(4);
    const listAt = b.readUInt32BE(8);
    guard(count <= TEXTURES_MAX && listAt + count * ENTRY_BYTES <= data.length, () => `a list of ${count} textures`);
    const known = new Map<number, RgbaImage>();
    const read = (i: number): RgbaImage => {
        const image = b.readUInt32BE(listAt + i * ENTRY_BYTES);
        const palette = b.readUInt32BE(listAt + i * ENTRY_BYTES + 4);
        return decoded(data, {
            height: b.readUInt16BE(image),
            width: b.readUInt16BE(image + 2),
            format: b.readUInt32BE(image + 4),
            imageOffset: b.readUInt32BE(image + 8),
            paletteCount: palette === 0 ? 0 : b.readUInt16BE(palette),
            paletteFormat: palette === 0 ? 0 : b.readUInt32BE(palette + 4),
            paletteOffset: palette === 0 ? 0 : b.readUInt32BE(palette + 8),
        });
    };
    return Array.from({ length: count }, (_, i) => () => {
        const image = known.get(i) ?? read(i);
        known.set(i, image);
        return image;
    });
}
