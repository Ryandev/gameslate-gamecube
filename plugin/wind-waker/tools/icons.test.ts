import { isValidAssetOutput, type AssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { GX_TF, rgb5a3 } from '../../gamecube/bti.js';
import { buildDisc, buildRarc, inputFile, writer, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';
import { TWW_BORROWED_ICONS, TWW_ICON_ARCHIVE, TWW_ICON_TEXTURES, TWW_LOGO_ICON } from '../icons.js';
import { PLAIN_TITLE, titleArchive } from '../fixtures/fake-title.js';
import { TWW_TITLE_ARCHIVE } from './logo.js';
import { ICONS_ASSET, TWW_DISC_BUILD, twwExtractor } from './assets.js';
import { fitIcon, ICON_PX } from './icons.js';

/* A hand-made 8×4 RGB5A3 texture, every texel one colour the test picks (no game data). */
function solidTexture(colour: number): Uint8Array {
    const w = writer().u8(GX_TF.RGB5A3).u8(0).u16(8).u16(4).pad(0x1c).u32(0x20);
    for (let i = 0; i < 32; i++) w.u16(colour);
    return w.done();
}

/* each texture a different colour, by its place in the table, so a picture read for the wrong
 * id fails */
const colourOf = (i: number) => 0x8000 | (i + 1);

function iconDisc(drop?: string, twin?: string): Uint8Array {
    const files = new Map(
        Object.values(TWW_ICON_TEXTURES)
            .filter((name, i, all) => all.indexOf(name) === i && name !== drop)
            .map((name, i) => [`timg/${name}`, solidTexture(colourOf(i))]),
    );
    if (twin) files.set(`other/${twin}`, solidTexture(0xffff));
    return buildDisc(
        TWW_DISC_BUILD,
        new Map([
            [TWW_ICON_ARCHIVE, yaz0Literal(buildRarc('itemicon', files))],
            [TWW_TITLE_ARCHIVE, titleArchive(PLAIN_TITLE)],
        ]),
    );
}

const images = (outputs: AssetOutput[]) => outputs.flatMap(o => (o.kind === 'image' ? [o] : []));

describe('TWW-24: the menus’ pictures from the disc', () => {
    it('lists the icons with the maps when the disc has the archive', () =>
        expect(twwExtractor().listAssets([inputFile('ww.iso', iconDisc())], 'folder').assets.map(a => a.id)).toContain(ICONS_ASSET));

    it('builds every icon the pack names, each its own texture, as the core takes them, and the header’s logo last', () => {
        const outputs = twwExtractor().buildAsset(ICONS_ASSET, [inputFile('ww.iso', iconDisc())]);
        for (const o of outputs) expect(isValidAssetOutput(o)).toBe(true);
        const [logo, ...built] = images(outputs).reverse();
        built.reverse();
        expect(logo?.id).toBe(TWW_LOGO_ICON);
        expect(built.map(o => o.id)).toEqual([...Object.keys(TWW_ICON_TEXTURES), ...Object.keys(TWW_BORROWED_ICONS)]);
        const names = [...new Set(Object.values(TWW_ICON_TEXTURES))];
        for (const o of built) {
            expect([o.width, o.height, o.purpose, o.encoding]).toEqual([ICON_PX, ICON_PX, 'icon', { format: 'webp', lossless: true }]);
            const texture = TWW_ICON_TEXTURES[o.id] ?? TWW_BORROWED_ICONS[o.id]?.texture ?? '';
            const [r, g, b, a] = rgb5a3(colourOf(names.indexOf(texture)));
            const want = TWW_BORROWED_ICONS[o.id]?.dimmed ? [r, g, b, a >> 1] : [r, g, b, a];
            /* the middle pixel is the texture's own colour */
            const mid = ((ICON_PX / 2) * ICON_PX + ICON_PX / 2) * 4;
            expect([...o.pixels.subarray(mid, mid + 4)], o.id).toEqual(want);
        }
    });

    it('throws building them from a disc without the archive', () =>
        expect(() => twwExtractor().buildAsset(ICONS_ASSET, [inputFile('ww.iso', buildDisc(TWW_DISC_BUILD, new Map()))])).toThrow(/itemicon\.arc/));

    it('throws on a texture the archive holds twice, in two folders', () =>
        expect(() => twwExtractor().buildAsset(ICONS_ASSET, [inputFile('ww.iso', iconDisc(undefined, 'baton.bti'))])).toThrow(/has baton\.bti twice/));

    it('throws naming a texture the archive lacks', () =>
        expect(() => twwExtractor().buildAsset(ICONS_ASSET, [inputFile('ww.iso', iconDisc('baton.bti'))])).toThrow(/has no baton\.bti/));
});

describe('fitIcon', () => {
    it('scales by whole pixels to fit, centred on the square', () => {
        const tex = { width: 48, height: 24, pixels: new Uint8Array(48 * 24 * 4).fill(255) };
        const icon = fitIcon(tex);
        const at = (x: number, y: number) => icon.pixels[(y * ICON_PX + x) * 4 + 3];
        /* 48 px fits twice into 120: 96 × 48, from (16, 40) */
        expect([at(16, 40), at(111, 87), at(15, 40), at(16, 39), at(112, 87), at(111, 88)]).toEqual([255, 255, 0, 0, 0, 0]);
    });

    it('throws on a texture bigger than the square', () =>
        expect(() => fitIcon({ width: 256, height: 8, pixels: new Uint8Array(256 * 8 * 4) })).toThrow(/bigger than 128/));
});
