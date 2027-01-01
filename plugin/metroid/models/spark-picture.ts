import { guardNotNull } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { Vec3 } from '../cursor.js';
import { findIds, wanted } from '../log/read-log.js';
import type { Pak } from '../pak.js';
import { textureCache } from '../rooms/textures.js';
import { read, scratch } from '../rooms/wasm.js';

/** One of the sparks (PART) a creature without a shape is made of. */
export interface Spark {
    readonly file: number;
    /** what the game colours it, each from 0 to 1 */
    readonly colour: Vec3;
    /** it only adds light: it is as clear as it is dark */
    readonly adds?: true;
}

/* larger than any: the whole picture */
const SIDE = 256;

/** A creature that is a cloud of sparks, by one of them. */
export function sparkPicture(pak: Pak, { file, colour, adds }: Spark): RgbaImage {
    const texture = findIds(pak.read('PART', file), wanted(pak.ids('TXTR')))[0];
    guardNotNull(texture, () => `spark 0x${file.toString(16)} has no picture`);
    return scratch(() => {
        const { at, width, height } = textureCache(pak)(texture.id, SIDE);
        const pixels = new Uint8Array(read(at, width * height * 4));
        for (let i = 0; i < pixels.length; i += 4) {
            const bright = Math.max(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0);
            /* the light itself is whole where there is any, and the clearness says how much */
            const whole = adds && bright > 0 ? 255 / bright : 1;
            colour.forEach((share, c) => (pixels[i + c] = Math.round((pixels[i + c] ?? 0) * whole * share)));
            if (adds) pixels[i + 3] = bright;
        }
        return { width, height, pixels };
    });
}
