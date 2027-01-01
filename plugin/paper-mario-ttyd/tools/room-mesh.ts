import type { AssetOutput } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { Transparency } from '../../gamecube/j3d-material.js';
import { Atlas, packMesh, SHADER_WRAP, type Rect } from '../../wind-waker/tools/mesh.js';
import { toMap } from '../units.js';
import type { Part, Sampler } from './map-file.js';
import type { Look, Skin } from './painter.js';

/*
 * A room's shapes for the Map to tip over: the same ones its picture is painted from, in the same textures, and
 * turned as the picture is, with their own height.
 */

/** A part of the room, and how it is drawn. */
export type Drawn = readonly [Part, Look];

const WHITE: Rect = [1, 1, 2, 2];
const ENCODING = { format: 'webp', quality: 88 } as const;
/* a see-through thing stays to be seen, and stays see-through */
const CLEAR_ALPHA = { least: 48, most: 215 } as const;
/* a side of a shape shorter than this, in the game's units, is a leaf's edge */
const SPECK = 0.5;
const CULL_FRONT = 0;
const CULL_ALL = 2;
const CULL_NONE = 3;
const TRANSPARENCY: Readonly<Record<Look['clearness'], Transparency>> = { solid: 'opaque', cut: 'cutout', clear: 'translucent' };

const samePlace = (a: Sampler, b: Sampler): boolean => a.wrapS === b.wrapS && a.wrapT === b.wrapT && a.place.every((v, i) => v === b.place[i]);

/** The one texture a mesh can show: of two laid on one another alike, both in one. */
function textureOf({ image, over, sampler }: Skin): RgbaImage {
    if (!over || !samePlace(sampler, over.sampler)) return image;
    const { width, height } = image;
    const pixels = Uint8Array.from(image.pixels);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4;
            const from = (Math.floor((y * over.image.height) / height) * over.image.width + Math.floor((x * over.image.width) / width)) * 4;
            const share = (over.image.pixels[from + 3] ?? 0) / 255;
            for (let c = 0; c < 4; c++) pixels[at + c] = Math.round((pixels[at + c] ?? 0) * (1 - share) + (c === 3 ? 255 : (over.image.pixels[from + c] ?? 0)) * share);
        }
    }
    return { width, height, pixels };
}

/** Whether a triangle can ever be looked at from in front or above: the Map tips over no further than that. */
function everSeen(corners: readonly (readonly number[])[], cull: number): boolean {
    const [a = [], b = [], c = []] = corners;
    const side = (p: readonly number[], q: readonly number[], i: number): number => (q[i] ?? 0) - (p[i] ?? 0);
    const [ux, uy, uz, vx, vy, vz] = [side(a, b, 0), side(a, b, 1), side(a, b, 2), side(a, c, 0), side(a, c, 1), side(a, c, 2)];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (Math.hypot(nx, ny, nz) < SPECK * SPECK) return false;
    if (cull === CULL_NONE) return true;
    /* the front winds clockwise, so this points out of the back */
    const out = cull === CULL_FRONT ? 1 : -1;
    return ny * out > 0 || nz * out > 0;
}

/** One room's shapes as a mesh with its textures beside it. */
export function buildRoomMesh(room: string, shapes: readonly Drawn[]): AssetOutput[] {
    const atlas = new Atlas();
    const [solid, clear]: [number[][], number[][]] = [[], []];
    for (const [part, { clearness, cull, alpha, skin }] of shapes) {
        if (cull === CULL_ALL) continue;
        const sampler = skin?.sampler;
        const transparency = TRANSPARENCY[clearness];
        const name = `${sampler?.name ?? ''} ${skin?.over?.sampler.name ?? ''} ${clearness}`;
        const rect = skin && sampler ? atlas.rect(name, () => ({ image: textureOf(skin), wrapS: sampler.wrapS, wrapT: sampler.wrapT }), transparency) : WHITE;
        const uvs = skin && part.uvs[skin.uv];
        for (let t = 0; t < part.count; t++) {
            const corners = [0, 1, 2].map(i => {
                const p = (t * 3 + i) * 3;
                return [part.places[p] ?? 0, part.places[p + 1] ?? 0, part.places[p + 2] ?? 0] as const;
            });
            if (!everSeen(corners, cull)) continue;
            corners.forEach(([x, y, z], i) => {
                const [u0, v0] = [uvs?.[(t * 3 + i) * 2] ?? 0, uvs?.[(t * 3 + i) * 2 + 1] ?? 0];
                const [a, b, c, d, e, f] = sampler?.place ?? [1, 0, 0, 0, 1, 0];
                const colour = (t * 3 + i) * 4;
                const shade = (k: number): number => part.colours[colour + k] ?? 0;
                const seen = clearness === 'clear' ? Math.max(CLEAR_ALPHA.least, Math.min(CLEAR_ALPHA.most, shade(3) * alpha)) : 255;
                (clearness === 'clear' ? clear : solid).push([
                    ...toMap(room, [x, y, z]), skin ? a * u0 + b * v0 + c : 0.5, skin ? d * u0 + e * v0 + f : 0.5,
                    ...rect,
                    shade(0), shade(1), shade(2), Math.round(seen),
                    SHADER_WRAP[sampler?.wrapS ?? 1] ?? 0, SHADER_WRAP[sampler?.wrapT ?? 1] ?? 0,
                ]);
            });
        }
    }
    if (solid.length + clear.length === 0) return [];
    /* the core takes a mesh's atlas as the first image with its id, so it comes before the picture */
    return [
        { kind: 'image', id: room, purpose: 'atlas', encoding: ENCODING, ...atlas.image() },
        { kind: 'mesh', id: room, data: packMesh(solid, clear), atlas: room },
    ];
}
