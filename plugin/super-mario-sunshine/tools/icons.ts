import type { AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readArchive } from '../../gamecube/rarc.js';
import { sampleBetween } from '../../gamecube/sample.js';
import { fitIcon, getByName, ICON_PX } from '../../wind-waker/tools/icons.js';
import { SCREEN } from '../guide/screen.js';
import { ICON_ARCHIVE, ICON_TEXTURES, LOGO, LOGO_ARCHIVE, LOGO_TEXTURE, PLATED, plateOf } from '../icons.js';
import { drawScreen, SCREEN_ARCHIVE } from './screen.js';

/* The game's own pictures of what is found and worn, from the player's disc, for the pages and the pins. */

/* the plate a pin's picture lies on: nearly white, with a rim dark enough to show on pale sand */
const PLATE = [244, 251, 255] as const;
const RIM = [22, 58, 92] as const;
const RIM_PX = 5;
/* how far from the middle a pin's picture may reach */
const REACH_PX = 58;

const at = ({ width, height, pixels }: RgbaImage, x: number, y: number, c: number): number => (x < 0 || y < 0 || x >= width || y >= height ? 0 : (pixels[(y * width + x) * 4 + c] ?? 0));

/** The farthest pixel that shows, from the picture's middle. */
function reach(image: RgbaImage): number {
    let far = 1;
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) if (at(image, x, y, 3) > 200) far = Math.max(far, Math.hypot(x + 0.5 - image.width / 2, y + 0.5 - image.height / 2));
    return far;
}

/** The picture as large as fits on a pale round plate with a dark rim. */
export function onPlate(image: RgbaImage): RgbaImage {
    const pixels = new Uint8Array(ICON_PX * ICON_PX * 4);
    const scale = reach(image) / REACH_PX;
    const half = ICON_PX / 2;
    for (let y = 0; y < ICON_PX; y++) {
        for (let x = 0; x < ICON_PX; x++) {
            const [dx, dy] = [x + 0.5 - half, y + 0.5 - half];
            const out = Math.hypot(dx, dy);
            if (out > half) continue;
            const under = out > half - RIM_PX ? RIM : PLATE;
            const [r, g, b, a] = sampleBetween(image, dx * scale + (image.width - 1) / 2, dy * scale + (image.height - 1) / 2);
            const [over, bare] = [a / 255, 1 - a / 255];
            pixels.set([r * over + under[0] * bare, g * over + under[1] * bare, b * over + under[2] * bare, 255].map(Math.round), (y * ICON_PX + x) * 4);
        }
    }
    return { width: ICON_PX, height: ICON_PX, pixels };
}

const iconOutput = (id: string, { width, height, pixels }: RgbaImage): AssetOutput => ({ kind: 'image', id, width, height, pixels, purpose: 'icon', encoding: { format: 'webp', lossless: true } });

export function buildIcons(disc: GcDisc): AssetOutput[] {
    const files = readArchive(disc.read(ICON_ARCHIVE));
    const texture = (id: keyof typeof ICON_TEXTURES): RgbaImage => decodeBti(getByName(files, ICON_TEXTURES[id]));
    return [
        ...Object.entries(ICON_TEXTURES).map(([id, name]) => iconOutput(id, fitIcon(decodeBti(getByName(files, name))))),
        ...PLATED.map(id => iconOutput(plateOf(id), onPlate(texture(id)))),
        iconOutput(SCREEN, drawScreen(readArchive(disc.read(SCREEN_ARCHIVE)))),
        iconOutput(LOGO, decodeBti(getByName(readArchive(disc.read(LOGO_ARCHIVE)), LOGO_TEXTURE))),
    ];
}
