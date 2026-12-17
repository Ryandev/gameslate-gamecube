import { GX_TF } from '../../gamecube/bti.js';
import { buildRarc, writer, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../../gamecube/fixtures/fake-j3d.js';
import { TWW_SUBTITLE_MODEL, TWW_TITLE_LAYOUT, TWW_TITLE_PANE, TWW_TITLE_TEXTURE } from '../tools/logo.js';

/*
 * A hand-made title archive (tools/logo.ts): a BLO1 layout with a screen size and picture panes,
 * a title texture and a one-quad subtitle model, each one colour the test picks (no game data).
 */

/* GXTevColorArg and GXTevAlphaArg numbers, and GX_TG_TEX0 */
const TEXC = 8;
const ZERO = 15;
const TEXA = 4;
const A_ZERO = 7;
const GX_TG_TEX0 = 4;

export interface FakeRect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** A BLO1 layout: INF1 with the screen's size, then one PIC1 a pane, each its tag and rectangle. */
export function buildBlo(screen: { width: number; height: number }, panes: ReadonlyArray<{ tag: string; rect: FakeRect }>): Uint8Array {
    const w = writer().ascii('SCRNblo1').u32(0).u32(1 + panes.length).pad(0x20);
    w.ascii('INF1').u32(0x10).u16(screen.width).u16(screen.height).u32(0);
    for (const { tag, rect } of panes) {
        /* numParams, visible, padding, the tag, the rectangle, then the picture's own fields */
        w.ascii('PIC1').u32(0x20).u8(6).u8(1).u16(0).ascii(tag, 4);
        w.u16(rect.x).u16(rect.y).u16(rect.width).u16(rect.height).u32(0).u32(0);
    }
    w.ascii('END1').u32(8);
    return w.done();
}

/** A `.bti` of RGB5A3 texels, every one `colour` (the width a multiple of 4, as its blocks are). */
export function solidBti(width: number, height: number, colour: number): Uint8Array {
    const w = writer().u8(GX_TF.RGB5A3).u8(0).u16(width).u16(height).pad(0x1c).u32(0x20);
    for (let i = 0; i < width * height; i++) w.u16(colour);
    return w.done();
}

/* RGBA8's 4×4 block: its texels' alpha and red, then their green and blue */
const solidRgba8 = ([r, g, b, a]: readonly [number, number, number, number]) => ({
    format: GX_TF.RGBA8,
    width: 4,
    height: 4,
    data: [...Array.from({ length: 16 }, () => [a, r]), ...Array.from({ length: 16 }, () => [g, b])].flat(),
});

/** A one-quad model whose material shows its second texture; the first is `unused`'s colour. */
export function subtitleModel(shown: readonly [number, number, number, number], unused: readonly [number, number, number, number], half = 2): Uint8Array {
    return buildJ3d({
        positions: [[-half, -half, 0], [half, -half, 0], [-half, half, 0], [half, half, 0]],
        uvs: [[0, 1], [1, 1], [0, 0], [1, 0]],
        shapes: [{ material: 0, corners: [0, 1, 2, 2, 1, 3] }],
        materials: [{ name: 'subtitle', maps: [1], texGens: [GX_TG_TEX0], stages: [{ texMap: 0, texCoord: 0, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA] }] }],
        textures: [solidRgba8(unused), solidRgba8(shown)],
    });
}

export interface FakeTitle {
    readonly screen: { width: number; height: number };
    readonly pane: FakeRect;
    readonly titleColour: number;
    readonly subtitle: readonly [number, number, number, number];
    readonly unused: readonly [number, number, number, number];
    /** the title texture's size where it isn't the pane's */
    readonly textureSize?: { width: number; height: number };
    /** half the subtitle quad's side where it isn't its texture's (2) */
    readonly quadHalf?: number;
    /** leave this file out of the archive */
    readonly drop?: string;
}

/** The title archive, Yaz0 as the disc holds it. */
export function titleArchive(t: FakeTitle): Uint8Array {
    const files = new Map([
        [`scrn/${TWW_TITLE_LAYOUT}`, buildBlo(t.screen, [{ tag: 'nint', rect: { x: 0, y: 0, width: 8, height: 4 } }, { tag: TWW_TITLE_PANE, rect: t.pane }])],
        [`timg/${TWW_TITLE_TEXTURE}`, solidBti(t.textureSize?.width ?? t.pane.width, t.textureSize?.height ?? t.pane.height, t.titleColour)],
        [`bdlm/${TWW_SUBTITLE_MODEL}`, subtitleModel(t.subtitle, t.unused, t.quadHalf)],
    ]);
    if (t.drop) files.delete(t.drop);
    return yaz0Literal(buildRarc('tlogoe', files));
}

/** A title archive any test can put on its disc beside what it tests. */
export const PLAIN_TITLE: FakeTitle = {
    screen: { width: 64, height: 48 },
    pane: { x: 8, y: 8, width: 8, height: 4 },
    titleColour: 0xfc00,
    subtitle: [0, 0, 255, 255],
    unused: [0, 255, 0, 255],
};
