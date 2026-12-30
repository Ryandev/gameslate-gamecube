import type { AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { TWW_BORROWED_ICONS, TWW_ICON_ARCHIVE, TWW_ICON_TEXTURES } from '../icons.js';
import { buildLogo } from './logo.js';

/*
 * The menus' pictures (TWW-24), from the player's own disc: each texture TWW_ICON_TEXTURES names
 * in the item icon archive, decoded and set on a 128 px square at a whole-pixel scale, so the
 * game's pixels stay square. Nothing here is committed (data-licensing.md).
 */

export const ICON_PX = 128;
/* the room the picture may take, leaving a margin as OoT's icons do */
const FIT_PX = 120;

/** A texture on the icon square: scaled up by the largest whole factor that fits, centred. */
export function fitIcon(tex: RgbaImage): RgbaImage {
    if (tex.width > ICON_PX || tex.height > ICON_PX) throw new Error(`a ${tex.width}×${tex.height} icon is bigger than ${ICON_PX} px`);
    const scale = Math.max(1, Math.floor(FIT_PX / Math.max(tex.width, tex.height)));
    const w = tex.width * scale;
    const h = tex.height * scale;
    const left = Math.floor((ICON_PX - w) / 2);
    const top = Math.floor((ICON_PX - h) / 2);
    const pixels = new Uint8Array(ICON_PX * ICON_PX * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const from = (Math.floor(y / scale) * tex.width + Math.floor(x / scale)) * 4;
            pixels.set(tex.pixels.subarray(from, from + 4), ((top + y) * ICON_PX + left + x) * 4);
        }
    }
    return { width: ICON_PX, height: ICON_PX, pixels };
}

/** A file of the archive by its name alone, in whatever folder it sits; throws on none or two. */
export function getByName(files: RarcFiles, name: string): Uint8Array {
    const wanted = name.toLowerCase();
    const found = [...files].filter(([path]) => path.slice(path.lastIndexOf('/') + 1) === wanted);
    const [hit, twin] = found;
    if (!hit) throw new Error(`${TWW_ICON_ARCHIVE} has no ${name}`);
    if (twin) throw new Error(`${TWW_ICON_ARCHIVE} has ${name} twice (${hit[0]}, ${twin[0]})`);
    return hit[1];
}

/** Every icon the pack names, the header's logo last, as images the core writes to `icons/<id>.webp`. */
export function buildIcons(disc: GcDisc): AssetOutput[] {
    const files = readArchive(disc.read(TWW_ICON_ARCHIVE));
    const named = Object.entries(TWW_ICON_TEXTURES).map(([id, texture]) => ({ id, texture, dimmed: false }));
    const borrowed = Object.entries(TWW_BORROWED_ICONS).map(([id, b]) => ({ id, ...b }));
    const icons = [...named, ...borrowed].map(({ id, texture, dimmed }): AssetOutput => {
        const icon = fitIcon(decodeBti(getByName(files, texture)));
        if (dimmed) for (let a = 3; a < icon.pixels.length; a += 4) icon.pixels[a] = (icon.pixels[a] ?? 0) >> 1;
        return {
            kind: 'image',
            id,
            width: icon.width,
            height: icon.height,
            pixels: icon.pixels,
            purpose: 'icon',
            encoding: { format: 'webp', lossless: true },
        };
    });
    return [...icons, buildLogo(disc)];
}
