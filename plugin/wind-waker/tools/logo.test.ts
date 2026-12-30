import { isValidAssetOutput, type AssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { rgb5a3 } from '../../gamecube/bti.js';
import { buildDisc, inputFile } from '../../gamecube/fixtures/fake-disc.js';
import { buildBlo, PLAIN_TITLE, titleArchive, type FakeTitle } from '../fixtures/fake-title.js';
import { TWW_LOGO_ICON } from '../icons.js';
import { twwPack } from '../pack.js';
import { TWW_DISC_BUILD } from './assets.js';
import { buildLogo, drawOver, readPane, SUBTITLE_OFFSET, TWW_SUBTITLE_MODEL, TWW_TITLE_ARCHIVE, TWW_TITLE_LAYOUT, TWW_TITLE_TEXTURE } from './logo.js';
import { openGcDisc } from '../../gamecube/disc.js';

const titleDisc = (t: FakeTitle) => buildDisc(TWW_DISC_BUILD, new Map([[TWW_TITLE_ARCHIVE, titleArchive(t)]]));
const logoOf = (t: FakeTitle) => buildLogo(openGcDisc(inputFile('ww.iso', titleDisc(t))));
type Image = Extract<AssetOutput, { kind: 'image' }>;

function image(o: AssetOutput): Image {
    if (o.kind !== 'image') throw new Error(`${o.id} is a ${o.kind}`);
    return o;
}

/* the title pane at (40, 20) of a 100×60 screen; the subtitle's 4×4 texture centred at
 * (50 - x, 30 - y), (107, 33): from (105, 31), so the two lie apart */
const APART: FakeTitle = { ...PLAIN_TITLE, screen: { width: 100, height: 60 }, pane: { x: 40, y: 20, width: 8, height: 4 } };
/* the pane under the subtitle's left half: (103, 30) to (111, 34) */
const OVERLAPPING: FakeTitle = { ...APART, pane: { x: 103, y: 30, width: 8, height: 4 } };

describe('TWW-50: the header’s logo from the title screen', () => {
    it('is the pack’s theme logo', () => expect(twwPack.theme?.logo).toBe(TWW_LOGO_ICON));

    it('lays the title on its pane and the subtitle where the title screen puts it, on a clear margin', () => {
        const logo = image(logoOf(APART));
        expect(isValidAssetOutput(logo)).toBe(true);
        expect([logo.id, logo.purpose, logo.encoding]).toEqual([TWW_LOGO_ICON, 'icon', { format: 'webp', lossless: true }]);
        /* x 40 to 109, y 20 to 35: 69 × 15, a margin of round(15 × 4 / 120) = 1 round it */
        const sub = { x: 50 - SUBTITLE_OFFSET.x - 2, y: 30 - SUBTITLE_OFFSET.y - 2 };
        expect([sub.x, sub.y]).toEqual([105, 31]);
        expect([logo.width, logo.height]).toEqual([109 - 40 + 2, 35 - 20 + 2]);
        const at = (x: number, y: number) => [...logo.pixels.subarray((y * logo.width + x) * 4, (y * logo.width + x) * 4 + 4)];
        /* the canvas's (1, 1) is the screen's (40, 20) */
        const canvas = (x: number, y: number) => at(x - 40 + 1, y - 20 + 1);
        const title = rgb5a3(APART.titleColour);
        expect([canvas(40, 20), canvas(47, 23)]).toEqual([title, title]);
        expect([canvas(105, 31), canvas(108, 34)]).toEqual([APART.subtitle, APART.subtitle]);
        /* the margin, and the space between the two */
        expect([at(0, 0), canvas(39, 20), canvas(48, 23), canvas(104, 31), canvas(109, 34), canvas(105, 35)].map(p => p[3])).toEqual([0, 0, 0, 0, 0, 0]);
    });

    it('draws the subtitle over the title where they meet', () => {
        const logo = image(logoOf(OVERLAPPING));
        /* x 103 to 111, y 30 to 35: 5 rows, too few for a margin (round(5 × 4 / 120) = 0) */
        expect([logo.width, logo.height]).toEqual([8, 5]);
        const canvas = (x: number, y: number) => [...logo.pixels.subarray(((y - 30) * logo.width + x - 103) * 4, ((y - 30) * logo.width + x - 103) * 4 + 4)];
        /* the title alone, then the subtitle over it, then the title past it */
        expect([canvas(103, 31), canvas(106, 32), canvas(110, 33)]).toEqual([rgb5a3(OVERLAPPING.titleColour), OVERLAPPING.subtitle, rgb5a3(OVERLAPPING.titleColour)]);
    });

    it.each([TWW_TITLE_LAYOUT, TWW_TITLE_TEXTURE, TWW_SUBTITLE_MODEL])('throws naming %s when the archive lacks it', name => {
        const dir = { [TWW_TITLE_LAYOUT]: 'scrn', [TWW_TITLE_TEXTURE]: 'timg', [TWW_SUBTITLE_MODEL]: 'bdlm' }[name];
        expect(() => logoOf({ ...APART, drop: `${dir}/${name}` })).toThrow(`has no ${name}`);
    });

    it('throws when the pane isn’t the title texture’s size', () =>
        expect(() => logoOf({ ...APART, textureSize: { width: 12, height: 4 } })).toThrow(/pane is 8×4 but logo_zelda_main\.bti is 12×4/));

    it.each([
        ['two materials', { materials: 'two' }, /has 2 materials, not one/],
        ['an untextured material', { materials: 'untextured' }, /samples no texture/],
        ['the layout twice', { twin: `scrn/${TWW_TITLE_LAYOUT}` }, /has title_logo_e\.blo twice/],
        ['the title texture twice', { twin: `timg/${TWW_TITLE_TEXTURE}` }, /has logo_zelda_main\.bti twice/],
    ] as const)('throws on a subtitle model or archive with %s', (_, change, error) => expect(() => logoOf({ ...APART, ...change })).toThrow(error));

    it('throws when the subtitle’s quad isn’t its texture’s size', () =>
        expect(() => logoOf({ ...APART, quadHalf: 4 })).toThrow(/quad is 8×8 but its texture 4×4/));
});

describe('readPane', () => {
    const blo = buildBlo({ width: 640, height: 480 }, [
        { tag: 'nint', rect: { x: 1, y: 2, width: 3, height: 4 } },
        { tag: 'zeld', rect: { x: 150, y: -8, width: 336, height: 144 } },
    ]);

    it('reads the screen and the tagged pane, not another', () =>
        expect(readPane(blo, 'zeld')).toEqual({ screen: { width: 640, height: 480 }, pane: { x: 150, y: -8, width: 336, height: 144 } }));

    it('throws on a tag the layout lacks, or holds twice', () => {
        expect(() => readPane(blo, 'pres')).toThrow(/no pres picture/);
        const twice = buildBlo({ width: 640, height: 480 }, [
            { tag: 'zeld', rect: { x: 0, y: 0, width: 4, height: 4 } },
            { tag: 'zeld', rect: { x: 0, y: 0, width: 4, height: 4 } },
        ]);
        expect(() => readPane(twice, 'zeld')).toThrow(/two zeld panes/);
    });

    it('reads a pane grouped under another from that pane’s corner, and stops at the last block, past any padding', () => {
        const grouped = buildBlo(
            { width: 640, height: 480 },
            [
                { tag: 'ROOT', rect: { x: 10, y: 20, width: 640, height: 480 }, kind: 'PAN1' },
                'BGN1',
                { tag: 'nint', rect: { x: 100, y: 100, width: 8, height: 8 } },
                'BGN1',
                { tag: 'zeld', rect: { x: 1, y: 2, width: 336, height: 144 } },
                'END1',
                'END1',
                { tag: 'pres', rect: { x: 5, y: 6, width: 8, height: 8 } },
            ],
            16,
        );
        expect(readPane(grouped, 'zeld').pane).toEqual({ x: 111, y: 122, width: 336, height: 144 });
        /* after the groups close, a pane is the screen's again */
        expect(readPane(grouped, 'pres').pane).toEqual({ x: 5, y: 6, width: 8, height: 8 });
    });

    it('throws on a pane with an angle or anchor, and on a group closed twice', () => {
        expect(() => readPane(buildBlo({ width: 640, height: 480 }, [{ tag: 'zeld', rect: { x: 0, y: 0, width: 4, height: 4 }, params: 8 }]), 'zeld')).toThrow(/zeld pane has 8 fields/);
        expect(() => readPane(buildBlo({ width: 640, height: 480 }, ['END1', { tag: 'zeld', rect: { x: 0, y: 0, width: 4, height: 4 } }]), 'zeld')).toThrow(/END1 block at \d+ closes no group/);
    });

    it('throws on a block that runs past the file’s end, and on a layout with no INF1', () => {
        const cut = blo.slice(0, blo.length - 4);
        expect(() => readPane(cut, 'zeld')).toThrow(/block at \d+ runs off the end/);
        /* the INF1 tag renamed: its block read past as one the reader doesn't know */
        const noInf = blo.slice();
        noInf.set([0x58, 0x58, 0x58, 0x58], 0x20);
        expect(() => readPane(noInf, 'zeld')).toThrow(/no INF1 block/);
    });

    it('throws on a block too short for the fields it holds', () => {
        /* the zeld block's size made 0x10, its rectangle then cut off; the rest of it read as a
         * block that runs off the end, were the size not refused first */
        const short = blo.slice();
        const zeldAt = 0x20 + 0x10 + 0x20;
        new DataView(short.buffer).setUint32(zeldAt + 4, 0x10);
        expect(() => readPane(short, 'zeld')).toThrow(/PIC1 block at \d+ is 16 bytes, too short/);
        const shortInf = blo.slice();
        new DataView(shortInf.buffer).setUint32(0x20 + 4, 8);
        expect(() => readPane(shortInf, 'zeld')).toThrow(/INF1 block at 32 is 8 bytes, too short/);
    });

    it('throws on a file that isn’t a layout', () => expect(() => readPane(new Uint8Array(64), 'zeld')).toThrow(/not a BLO1/));
});

describe('drawOver', () => {
    const one = (r: number, g: number, b: number, a: number) => ({ width: 1, height: 1, pixels: Uint8Array.from([r, g, b, a]) });
    /* source over: a = sa + da(1 - sa), each colour (c·sa + c'·da(1 - sa)) / a */
    it.each([
        ['clear over opaque', one(255, 0, 0, 0), one(0, 0, 255, 255), [0, 0, 255, 255]],
        ['opaque over opaque', one(255, 0, 0, 255), one(0, 0, 255, 255), [255, 0, 0, 255]],
        ['half over clear', one(255, 0, 0, 128), one(0, 0, 255, 0), [255, 0, 0, 128]],
        ['half over opaque', one(255, 0, 0, 102), one(0, 0, 255, 255), [102, 0, 153, 255]],
        ['clear over clear', one(255, 0, 0, 0), one(0, 0, 255, 0), [0, 0, 0, 0]],
    ])('%s', (_, top, canvas, want) => {
        drawOver(canvas, top, 0, 0);
        expect([...canvas.pixels]).toEqual(want);
    });

    it('throws on a picture placed off the canvas', () => {
        const canvas = { width: 4, height: 4, pixels: new Uint8Array(64) };
        expect(() => drawOver(canvas, one(0, 0, 0, 255), 4, 0)).toThrow(/at \(4, 0\) runs off a 4×4 canvas/);
        expect(() => drawOver(canvas, one(0, 0, 0, 255), 0, -1)).toThrow(/runs off/);
    });
});
