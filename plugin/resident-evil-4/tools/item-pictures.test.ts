import { isValidAssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from '../../gamecube/bti.js';
import { MODELLED, PICTURED } from '../items.js';
import { catalogue } from '../pack.js';
import { drawModel, facingOf, fitIn, lightened } from './item-pictures.js';
import type { ModelCorner, ModelPart } from './model.js';

const filled = (width: number, height: number, of: (x: number, y: number) => readonly number[]): RgbaImage => {
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels.set(of(x, y), (y * width + x) * 4);
    return { width, height, pixels };
};
const at = ({ width, pixels }: RgbaImage, x: number, y: number): number[] => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
const RED = [200, 0, 0, 255];
const BLUE = [0, 0, 200, 255];
const NONE = [0, 0, 0, 0];

describe('REFOUR-23: a thing’s picture', () => {
    it('fills the square by its longer side, in the middle, whatever clear space it came with', () => {
        const picture = fitIn(filled(60, 40, (x, y) => (x >= 10 && x < 50 && y >= 5 && y < 15 ? RED : NONE)));
        expect(picture).toMatchObject({ width: 128, height: 128 });
        expect(at(picture, 64, 64)).toEqual(RED);
        expect(at(picture, 8, 64)).toEqual(RED);
        expect(at(picture, 119, 64)).toEqual(RED);
        /* a quarter as tall as wide: 30 points of the 120 */
        expect(at(picture, 64, 52)).toEqual(RED);
        expect([at(picture, 64, 44)[3], at(picture, 64, 84)[3], at(picture, 2, 64)[3]]).toEqual([0, 0, 0]);
    });

    it('keeps its edge’s colour: clear points beside it lend none of theirs', () => {
        const picture = fitIn(filled(20, 20, (x, y) => (x >= 5 && x < 15 && y >= 5 && y < 15 ? RED : [0, 255, 0, 0])));
        const greens = Array.from({ length: 128 * 128 }, (_, i) => (picture.pixels[i * 4 + 3] ? (picture.pixels[i * 4 + 1] ?? 0) : 0));
        expect(Math.max(...greens)).toBe(0);
    });

    it('is wider for a gun, which fills it from end to end', () => {
        const picture = fitIn(filled(60, 12, () => RED), { width: 192, height: 128 });
        expect(picture).toMatchObject({ width: 192, height: 128 });
        expect([at(picture, 6, 64), at(picture, 185, 64)]).toEqual([RED, RED]);
        expect([at(picture, 96, 40)[3], at(picture, 1, 64)[3]]).toEqual([0, 0]);
    });

    it('is made lighter where a model is near black, and not where it is light already', () => {
        const dark = lightened(filled(4, 1, x => [[4, 0, 0, 255], [0, 0, 0, 255], [60, 30, 30, 255], [255, 255, 255, 0]][x] ?? NONE));
        /* a tint too faint to see stays faint */
        const [r = 0, g = 0] = at(dark, 0, 0);
        expect(g).toBeGreaterThan(8);
        expect(r - g).toBeLessThan(16);
        const [brown = 0, green = 0] = at(dark, 2, 0);
        expect(brown / green).toBeGreaterThan(1.8);
        expect(at(dark, 1, 0)).toEqual([0, 0, 0, 255]);
        expect(at(dark, 2, 0)[0]).toBeGreaterThan(r);
        const light = filled(2, 2, () => [150, 150, 150, 255]);
        expect(lightened(light).pixels).toEqual(light.pixels);
    });

    it('refuses a picture of nothing', () => {
        expect(() => fitIn(filled(4, 4, () => NONE))).toThrow('a picture of nothing');
    });

    const corner = (x: number, y: number, z: number, u = 0.5, v = 0.5): ModelCorner => ({ x, y, z, u, v, r: 255, g: 255, b: 255, a: 255 }) as ModelCorner;
    const sheet = (z: number, texture: number): ModelPart =>
        ({ texture, triangles: [[corner(0, 0, z), corner(10, 0, z), corner(0, 4, z)], [corner(10, 0, z), corner(10, 4, z), corner(0, 4, z)]] }) as unknown as ModelPart;

    it('is drawn from the side that shows most: upright for a gun, from above for a thing that lies', () => {
        expect(facingOf([corner(0, 0, 0), corner(10, 4, 1)])).toMatchObject({ up: 'y', out: 'z' });
        expect(facingOf([corner(0, 0, 0), corner(10, 1, 4)])).toMatchObject({ up: 'z', out: 'y' });
    });

    it('shows what is in front, whichever is drawn first', () => {
        const textures = [RED, BLUE].map(c => () => filled(2, 2, () => c));
        for (const parts of [[sheet(0, 0), sheet(1, 1)], [sheet(1, 1), sheet(0, 0)]]) {
            const { width, height, pixels } = drawModel(parts, textures);
            expect(at({ width, height, pixels }, width >> 1, height >> 1)).toEqual(BLUE);
        }
    });

    it('stands the right way up', () => {
        const textures = [() => filled(1, 2, (_, y) => (y === 0 ? RED : BLUE))];
        const [low, high] = [0.75, 0.25];
        const part = { texture: 0, triangles: [[corner(0, 0, 0, 0, low), corner(10, 0, 0, 0, low), corner(0, 8, 0, 0, high)], [corner(10, 0, 0, 0, low), corner(10, 8, 0, 0, high), corner(0, 8, 0, 0, high)]] } as unknown as ModelPart;
        const picture = drawModel([part], textures);
        expect(at(picture, picture.width >> 1, 4)).toEqual(RED);
        expect(at(picture, picture.width >> 1, picture.height - 6)).toEqual(BLUE);
    });

    it('is there for every slot and count the pack draws, each by a number of its own', () => {
        const made = [...PICTURED, ...MODELLED].map(p => p.id);
        expect(new Set(made).size).toBe(made.length);
        const { width, height, pixels } = fitIn(filled(2, 2, () => RED));
        for (const id of made) expect(isValidAssetOutput({ kind: 'image', id, width, height, pixels, purpose: 'icon' }), id).toBe(true);
        for (const { id, icon } of catalogue.items) expect(made).toContain(icon ?? `none for ${id}`);
        for (const { icon } of catalogue.counters) if (icon) expect(made).toContain(icon);
        for (const p of PICTURED) expect(p.picture).toBeGreaterThan(0);
        expect(new Set(PICTURED.map(p => p.picture)).size).toBe(PICTURED.length);
        for (const m of MODELLED) expect(m.model).toBeGreaterThanOrEqual(0);
    });
});
