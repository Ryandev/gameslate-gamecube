import { describe, expect, it } from 'vitest';
import { decodeBti, GX_TF, imageBytes } from '../../gamecube/bti.js';
import type { Pak } from '../pak.js';
import { withMetroidModule } from '../../testing/wasm.js';
import { textureCache } from './textures.js';
import { put, read, scratch } from './wasm.js';

withMetroidModule();

const CMPR = 10;
const RGB565 = 7;
const NUMBER = { [CMPR]: GX_TF.CMPR, [RGB565]: GX_TF.RGB565 } as const;

/* a hand-made texture: its sizes one after another, of bytes that look like any */
function texture(format: typeof CMPR | typeof RGB565, sizes: readonly (readonly [number, number])[]) {
    const images = sizes.map(([w, h], n) => Uint8Array.from({ length: imageBytes(NUMBER[format], w, h) }, (_, i) => (Math.imul(i + 1, 40503 + n * 2) >>> 5) & 0xff));
    const [width, height] = sizes[0] ?? [0, 0];
    const head = new DataView(new ArrayBuffer(12));
    head.setUint32(0, format);
    head.setUint16(4, width);
    head.setUint16(6, height);
    head.setUint32(8, sizes.length);
    const bytes = new Uint8Array([...new Uint8Array(head.buffer), ...images.flatMap(i => [...i])]);
    const pak: Pak = {
        ids: () => [1],
        named: () => expect.unreachable('a texture goes by its number'),
        inModule: () => ({ at: put(bytes), size: bytes.length }),
        read: () => expect.unreachable('a texture is unpacked in the module'),
        open: () => expect.unreachable('a texture is read whole'),
    };
    return { pak, images };
}

/* the console's other games' reader, on the same bytes */
function byBti(format: number, width: number, height: number, image: Uint8Array): Uint8Array {
    const bti = new Uint8Array(32 + image.length);
    const v = new DataView(bti.buffer);
    v.setUint8(0, format);
    v.setUint16(2, width);
    v.setUint16(4, height);
    v.setUint32(0x1c, 32);
    bti.set(image, 32);
    return decodeBti(bti).pixels;
}

describe('a texture of the second game', () => {
    it.each([
        ['the compressed format', CMPR, [[32, 16], [16, 8], [8, 4], [4, 2]]],
        ['another', RGB565, [[16, 8], [8, 4], [4, 2]]],
    ] as const)('gives the colours bti.ts does, at the game’s own size nearest what is asked: %s', (_, format, sizes) => {
        const { pak, images } = texture(format, sizes);
        sizes.forEach(([width, height], i) => {
            scratch(() => {
                const texels = textureCache(pak)(1, width);
                expect([texels.width, texels.height]).toEqual([width, height]);
                expect(read(texels.at, width * height * 4)).toEqual(byBti(NUMBER[format], width, height, images[i] ?? new Uint8Array()));
            });
        });
        expect(scratch(() => textureCache(pak)(1, 1)).width).toBe(4);
    });

    it('is read once a size, and keeps only its texels', () => {
        const { pak, images } = texture(CMPR, [[32, 16], [16, 8]]);
        let reads = 0;
        const textureOf = textureCache({ ...pak, inModule: (type, id) => (reads++, pak.inModule(type, id)) });
        scratch(() => {
            const [first, small, again] = [textureOf(1, 100), textureOf(1, 16), textureOf(1, 32)];
            expect([reads, again]).toEqual([2, first]);
            expect(small.at - first.at).toBe(32 * 16 * 4);
            expect(read(first.at, 32 * 16 * 4)).toEqual(byBti(GX_TF.CMPR, 32, 16, images[0] ?? new Uint8Array()));
        });
    });
});
