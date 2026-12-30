/*! Derived from zeldaret/tww (CC0-1.0): the title screen's archive, layout, pane and model names and the subtitle's offset (d_a_title.cpp's ARCNAME, proc_init2D, proc_init3D, set_mtx and L_attr) */
import { extent, type AssetOutput } from '@mabelguide/sdk';
import { decodeBti, type RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readJ3d } from '../../gamecube/j3d.js';
import { readArchive, type RarcFiles } from '../../gamecube/rarc.js';
import { TWW_LOGO_ICON } from '../icons.js';

/*
 * The header's logo (theme.logo), from the player's own disc, as the title screen draws it: the
 * "Zelda" picture where the title layout puts its `zeld` pane, and "the Wind Waker" over it, the
 * texture of the subtitle model (a quad a texel to the unit) where set_mtx places it. The flashes,
 * the ship and the clouds the screen draws around them are left out. Nothing here is committed
 * (data-licensing.md).
 */

/* the US disc's (VERSION_SELECT's third: "TlogoE", "title_logo_e.blo") */
export const TWW_TITLE_ARCHIVE = 'res/Object/TlogoE.arc';
export const TWW_TITLE_LAYOUT = 'title_logo_e.blo';
export const TWW_TITLE_PANE = 'zeld';
export const TWW_TITLE_TEXTURE = 'logo_zelda_main.bti';
export const TWW_SUBTITLE_MODEL = 'subtitle_start_anim_e.bdl';
/* L_attr's field_0x10 and field_0x14 (the US value): the subtitle's place off the screen's
 * middle, in a view that mirrors x (the model is turned half round to face it) and runs y up */
export const SUBTITLE_OFFSET = { x: -57, y: -3 } as const;
/* the room round the letters: SoH's logo fills 120 of its 128 px, 4 each side */
const MARGIN_SHARE = 4 / 120;

const BLO_MAGIC = 'SCRNblo1';
const BLO_BLOCKS_AT = 0x20;
/* the header's count of blocks: what follows the last is padding */
const BLO_COUNT_AT = 0xc;
const INF1 = 'INF1';
const PIC1 = 'PIC1';
/* the panes' blocks (J2DPane and its kinds), each opening with the pane's own fields */
const PANE_KINDS: ReadonlySet<string> = new Set(['PAN1', PIC1, 'WIN1', 'TBX1']);
/* a group of the last pane's children opens and closes: their rectangles are from its corner */
const BGN1 = 'BGN1';
const END1 = 'END1';
/* a pane's field count: visible, tag and its rectangle's four; more set its angle and anchor,
 * which this doesn't apply */
const PANE_PARAMS_AT = 0x8;
const PLAIN_PANE_PARAMS = 6;
/* a pane's tag and rectangle (x, y, width, height, s16 each), from its block's start */
const PANE_TAG_AT = 0xc;
const PANE_RECT_AT = 0x10;
const PANE_END = PANE_RECT_AT + 8;
/* INF1's width and height (u16 each), from its block's start */
const INF1_END = 0xc;

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

function asciiAt(data: Uint8Array, at: number, length: number): string {
    let text = '';
    for (let i = at; i < at + length; i++) text += String.fromCharCode(data[i] ?? 0);
    return text;
}
const tagAt = (data: Uint8Array, at: number) => asciiAt(data, at, 4);
const view = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset, data.byteLength);

/** A BLO1 layout's screen size (INF1) and the rectangle, on the screen, of the picture pane
 * tagged `tag`: its own rectangle moved by every pane it's grouped under. */
export function readPane(data: Uint8Array, tag: string): { screen: { width: number; height: number }; pane: Rect } {
    if (data.length < BLO_BLOCKS_AT || asciiAt(data, 0, BLO_MAGIC.length) !== BLO_MAGIC) throw new Error('not a BLO1 layout');
    const v = view(data);
    const count = v.getUint32(BLO_COUNT_AT);
    let screen: { width: number; height: number } | undefined;
    let pane: Rect | undefined;
    /* the corner of each open group's pane on the screen, and the last pane's */
    const groups: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
    let last = { x: 0, y: 0 };
    let at = BLO_BLOCKS_AT;
    for (let n = 0; n < count; n++) {
        if (at + 8 > data.length) throw new Error(`a BLO block at ${at} runs off the end`);
        const size = v.getUint32(at + 4);
        if (size < 8 || at + size > data.length) throw new Error(`a BLO block at ${at} runs off the end`);
        const kind = tagAt(data, at);
        const short = (end: number) => {
            if (size < end) throw new Error(`the ${kind} block at ${at} is ${size} bytes, too short to hold its fields (${end})`);
        };
        const parent = groups[groups.length - 1] ?? { x: 0, y: 0 };
        if (kind === INF1) {
            short(INF1_END);
            screen = { width: v.getUint16(at + 8), height: v.getUint16(at + 10) };
        }
        if (kind === BGN1) groups.push(last);
        if (kind === END1) {
            if (groups.length < 2) throw new Error(`the END1 block at ${at} closes no group`);
            groups.pop();
        }
        if (PANE_KINDS.has(kind)) {
            short(PANE_END);
            const r = at + PANE_RECT_AT;
            last = { x: parent.x + v.getInt16(r), y: parent.y + v.getInt16(r + 2) };
        }
        if (kind === PIC1 && tagAt(data, at + PANE_TAG_AT) === tag) {
            if (pane) throw new Error(`the layout has two ${tag} panes`);
            const params = v.getUint8(at + PANE_PARAMS_AT);
            if (params !== PLAIN_PANE_PARAMS) throw new Error(`the ${tag} pane has ${params} fields: an angle or anchor this doesn't apply`);
            const r = at + PANE_RECT_AT;
            pane = { ...last, width: v.getInt16(r + 4), height: v.getInt16(r + 6) };
        }
        at += size;
    }
    if (!screen) throw new Error('the layout has no INF1 block');
    if (!pane) throw new Error(`the layout has no ${tag} picture`);
    return { screen, pane };
}

/** A file of the archive by its name alone, in whatever folder it sits; throws on none or two. */
function fileNamed(files: RarcFiles, name: string): Uint8Array {
    const found = [...files].filter(([path]) => path.slice(path.lastIndexOf('/') + 1) === name);
    const [hit, twin] = found;
    if (!hit) throw new Error(`${TWW_TITLE_ARCHIVE} has no ${name}`);
    if (twin) throw new Error(`${TWW_TITLE_ARCHIVE} has ${name} twice (${hit[0]}, ${twin[0]})`);
    return hit[1];
}

/** The texture the subtitle model's one material shows. */
function subtitleTexture(model: Uint8Array): RgbaImage {
    const m = readJ3d(model);
    const [material, other] = m.materials;
    if (!material || other) throw new Error(`${TWW_SUBTITLE_MODEL} has ${m.materials.length} materials, not one`);
    if (!material.main) throw new Error(`${TWW_SUBTITLE_MODEL}'s material samples no texture`);
    const image = m.texture(material.main.texture).image;
    /* drawn a texel to the unit: a quad of another size would need scaling this doesn't do */
    const corners = m.triangles.flatMap(t => t.v);
    const span = (of: (c: (typeof corners)[number]) => number, what: string) => {
        const { min, max } = extent(corners.map(of), what);
        return max - min;
    };
    const [w, h] = [Math.round(span(c => c.x, 'the quad’s x')), Math.round(span(c => c.y, 'the quad’s y'))];
    if (w !== image.width || h !== image.height) throw new Error(`${TWW_SUBTITLE_MODEL}'s quad is ${w}×${h} but its texture ${image.width}×${image.height}`);
    return image;
}

/** `top` laid over `canvas` at (x, y), each pixel blended by its alpha (source over). */
export function drawOver(canvas: RgbaImage, top: RgbaImage, x: number, y: number): void {
    if (x < 0 || y < 0 || x + top.width > canvas.width || y + top.height > canvas.height) {
        throw new Error(`a ${top.width}×${top.height} picture at (${x}, ${y}) runs off a ${canvas.width}×${canvas.height} canvas`);
    }
    for (let ty = 0; ty < top.height; ty++) {
        for (let tx = 0; tx < top.width; tx++) {
            const cx = x + tx;
            const cy = y + ty;
            const s = (ty * top.width + tx) * 4;
            const d = (cy * canvas.width + cx) * 4;
            const sa = (top.pixels[s + 3] ?? 0) / 255;
            const da = (canvas.pixels[d + 3] ?? 0) / 255;
            const a = sa + da * (1 - sa);
            for (let c = 0; c < 3; c++) {
                const blended = a === 0 ? 0 : ((top.pixels[s + c] ?? 0) * sa + (canvas.pixels[d + c] ?? 0) * da * (1 - sa)) / a;
                canvas.pixels[d + c] = Math.round(blended);
            }
            canvas.pixels[d + 3] = Math.round(a * 255);
        }
    }
}

/** The title screen's logo: the title picture and the subtitle over it, on a transparent margin. */
export function composeLogo(title: RgbaImage, pane: Rect, subtitle: RgbaImage, screen: { width: number; height: number }): RgbaImage {
    if (title.width !== pane.width || title.height !== pane.height) {
        throw new Error(`the ${TWW_TITLE_PANE} pane is ${pane.width}×${pane.height} but ${TWW_TITLE_TEXTURE} is ${title.width}×${title.height}`);
    }
    const sub = {
        x: Math.round(screen.width / 2 - SUBTITLE_OFFSET.x - subtitle.width / 2),
        y: Math.round(screen.height / 2 - SUBTITLE_OFFSET.y - subtitle.height / 2),
    };
    const left = Math.min(pane.x, sub.x);
    const top = Math.min(pane.y, sub.y);
    const right = Math.max(pane.x + pane.width, sub.x + subtitle.width);
    const bottom = Math.max(pane.y + pane.height, sub.y + subtitle.height);
    const margin = Math.round((bottom - top) * MARGIN_SHARE);
    const width = right - left + 2 * margin;
    const height = bottom - top + 2 * margin;
    const canvas: RgbaImage = { width, height, pixels: new Uint8Array(width * height * 4) };
    drawOver(canvas, title, pane.x - left + margin, pane.y - top + margin);
    drawOver(canvas, subtitle, sub.x - left + margin, sub.y - top + margin);
    return canvas;
}

/** The header's logo, as the image the core writes to `icons/<TWW_LOGO_ICON>.webp`. */
export function buildLogo(disc: GcDisc): AssetOutput {
    const files = readArchive(disc.read(TWW_TITLE_ARCHIVE));
    const { screen, pane } = readPane(fileNamed(files, TWW_TITLE_LAYOUT), TWW_TITLE_PANE);
    const logo = composeLogo(decodeBti(fileNamed(files, TWW_TITLE_TEXTURE)), pane, subtitleTexture(fileNamed(files, TWW_SUBTITLE_MODEL)), screen);
    return {
        kind: 'image',
        id: TWW_LOGO_ICON,
        width: logo.width,
        height: logo.height,
        pixels: logo.pixels,
        purpose: 'icon',
        encoding: { format: 'webp', lossless: true },
    };
}
