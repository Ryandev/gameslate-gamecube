import { isValidAssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { GX_TF } from '../../gamecube/bti.js';
import { openGcDisc } from '../../gamecube/disc.js';
import { buildFirstScreen } from '../../gamecube/fixtures/fake-blo1.js';
import { buildDisc, buildRarc, inputFile, writer } from '../../gamecube/fixtures/fake-disc.js';
import { ICON_ARCHIVE, ICON_TEXTURES, LOGO, LOGO_ARCHIVE, LOGO_TEXTURE, PLATED, plateOf, YOSHI_ITEM } from '../icons.js';
import { SCREEN } from '../guide/screen.js';
import { catalogue } from '../pack.js';
import { SUNSHINE_US_BUILD } from '../stages.js';
import { buildIcons, onPlate } from './icons.js';

const SIDE = 8;
/* a made-up picture of one colour */
function solid(colour: number): Uint8Array {
    const w = writer().u8(GX_TF.RGB5A3).u8(0).u16(SIDE).u16(SIDE).pad(0x1c).u32(0x20);
    for (let i = 0; i < SIDE * SIDE; i++) w.u16(colour);
    return w.done();
}
const discOf = (textures: readonly string[]): Uint8Array =>
    buildDisc(SUNSHINE_US_BUILD, new Map([
        [ICON_ARCHIVE, buildRarc('game', new Map([...textures.map((t, i): [string, Uint8Array] => [`timg/${t}`, solid(0x8000 | (i + 1))]), ['scrn/standard_1.blo', buildFirstScreen([])]]))],
        [LOGO_ARCHIVE, buildRarc('option', new Map([[`timg/${LOGO_TEXTURE}`, solid(0xffff)]]))],
    ]));
/* Yoshi's is drawn from a model, which no made-up disc has (creatures.test.ts) */
const built = (textures: readonly string[]) => buildIcons(openGcDisc(inputFile('game.iso', discOf(textures)))).flatMap(o => (o.kind === 'image' ? [o] : []));
const pixel = ({ width, pixels }: { width: number; pixels: Uint8Array }, x: number, y: number): number[] => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
const luminance = ([r = 0, g = 0, b = 0]: readonly number[]): number => [r, g, b].map(c => c / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0);
const contrast = (a: readonly number[], b: readonly number[]): number => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

describe('the game’s own pictures', () => {
    const names = Object.values(ICON_TEXTURES);

    it('SUNSHINE-14: builds each the pack draws, every one its own, and the title', () => {
        const all = built(names);
        for (const o of all) expect(isValidAssetOutput(o)).toBe(true);
        expect(all.map(o => o.id).sort()).toEqual([...Object.keys(ICON_TEXTURES), ...PLATED.map(plateOf), LOGO, SCREEN].sort());
        expect(new Set(all.filter(o => o.id !== SCREEN).map(o => pixel(o, o.width / 2, o.height / 2).join())).size).toBe(names.length + 1);
        const drawn = [...(catalogue.pinRules ?? []), ...catalogue.items, ...catalogue.counters].flatMap(d => d.icon ?? []);
        expect(drawn.filter(id => !all.some(o => o.id === id))).toEqual([YOSHI_ITEM]);
    });

    it('SUNSHINE-14: refuses a disc without one of them', () => {
        expect(() => built(names.slice(1))).toThrow(new RegExp(names[0] ?? ''));
    });

    it('SUNSHINE-15: a pin’s picture lies on a round plate that shows on dark water and on the page, with a rim for pale sand', () => {
        const navy = [18, 40, 110, 255];
        const token = onPlate({ width: 8, height: 2, pixels: Uint8Array.from({ length: 64 }, (_, i) => navy[i % 4] ?? 0) });
        const middle = token.width / 2;
        expect(pixel(token, 0, 0)[3]).toBe(0);
        expect(pixel(token, middle, middle)).toEqual(navy);
        const plate = pixel(token, middle, 14);
        for (const dark of [navy, [7, 28, 44], [20, 60, 120]]) expect(contrast(plate, dark)).toBeGreaterThan(4.5);
        expect(contrast(pixel(token, middle, 2), [235, 220, 180])).toBeGreaterThan(4.5);
    });
});
