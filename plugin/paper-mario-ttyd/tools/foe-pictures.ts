/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): how the Tattle Log takes a foe's picture (src/window/win_log.c), and what Smorg's body is hung on (g_moamoa_chain_tbl) */
import { actorLabelToSlug, type AssetOutput } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { FOE_TITLES } from '../guide/foe-names.js';
import { CAST, personIcon, personId, type Person } from '../guide/people.js';
import type { Matrix } from './map-file.js';
import type { DiscText } from './names.js';
import { newCanvas, paintPart, type Clearness } from './painter.js';
import { readPaperModel, type PaperModel, type Sheet } from './paper-model.js';

/*
 * A foe's picture, as the game's own Tattle Log takes it: the character of the disc in the pose the log
 * names, seen from the front by the log's own camera.
 */

const PICTURE = 160;
/* each point of the picture is this many across, for soft edges */
const FINER = 3;
const EDGE = 2;
/* no corner of a sheet may fall on the middle of a point: two sheets that meet there would both draw it */
const NUDGE = 0.0137;
const HALF_VIEW = Math.tan((12.5 * Math.PI) / 180);
const ACROSS_BY_DOWN = 608 / 480;
const NEAREST = 0.05;
/* solid first, what is seen through last */
const ORDER: readonly Clearness[] = ['solid', 'cut', 'clear'];

interface Box { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }

function boxOf(sheets: readonly Sheet[]): Box {
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { part: { places } } of sheets) {
        for (let i = 0; i < places.length; i += 3) {
            const [x, y] = [places[i] ?? 0, places[i + 1] ?? 0];
            [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
        }
    }
    return { x0, x1, y0, y1 };
}

/** The sheets as the log's camera sees them: what is nearer is larger, and its depth a larger number. */
function seen(sheets: readonly Sheet[]): Sheet[] {
    const { x0, x1, y0, y1 } = boxOf(sheets);
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const far = Math.max((x1 - x0) / 2, ((y1 - y0) / 2) * ACROSS_BY_DOWN) / HALF_VIEW;
    return sheets.map(sheet => {
        const places = sheet.part.places.slice();
        for (let i = 0; i < places.length; i += 3) {
            const near = far / Math.max(far * NEAREST, far - (places[i + 2] ?? 0));
            places[i] = ((places[i] ?? 0) - x) * near;
            places[i + 1] = ((places[i + 1] ?? 0) - y) * near;
            places[i + 2] = near;
        }
        return { ...sheet, part: { ...sheet.part, places } };
    });
}

/** Each point the middle of the finer ones it is made of. */
function softened(pixels: Uint8Array, size: number): Uint8Array {
    const out = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
        const sum = [0, 0, 0, 0];
        for (let k = 0; k < FINER * FINER; k++) {
            const at = ((Math.floor(i / size) * FINER + Math.floor(k / FINER)) * size * FINER + (i % size) * FINER + (k % FINER)) * 4;
            const alpha = pixels[at + 3] ?? 0;
            for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (pixels[at + c] ?? 0) * alpha;
            sum[3] = (sum[3] ?? 0) + alpha;
        }
        const all = sum[3] ?? 0;
        if (all === 0) continue;
        for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round((sum[c] ?? 0) / all);
        out[i * 4 + 3] = Math.round(all / (FINER * FINER));
    }
    return out;
}

/** The character seen from the front, as large as the picture takes. */
export function drawCharacter({ sheets }: PaperModel, size = PICTURE): RgbaImage {
    const flat = seen(sheets);
    const { x0, x1, y0, y1 } = boxOf(flat);
    const fine = size * FINER;
    const scale = (fine - 2 * EDGE * FINER) / Math.max(x1 - x0, y1 - y0);
    const camera: Matrix = [scale, 0, 0, fine / 2 - (scale * (x0 + x1)) / 2 + NUDGE, 0, -scale, 0, fine / 2 + (scale * (y0 + y1)) / 2 + NUDGE * 2, 0, 0, 1, 0];
    const canvas = newCanvas(fine, fine);
    for (const clearness of ORDER) for (const { part, look } of flat) if (look.clearness === clearness) paintPart(canvas, part, look, camera);
    return { width: size, height: size, pixels: softened(canvas.pixels, size) };
}

/* Smorg: the log hangs 500 of one small one on the joints of a body that isn't drawn */
const SMORG_BODY = 'c_g_moamoa';
const SMORG_ONE = { model: 'c_n_moa_a', pose: 'S_1' } as const;
const SMORGS = 500;
const CHAINS = { at: 0x80306500, count: 47, bytes: 8 } as const;
/* the game strews them by chance, this far at most; here always the same way */
const STRAY = 5;
const stray = (i: number, axis: number): number => STRAY - ((i * 7 + axis * 3 + (i % 11)) % (2 * STRAY));

function smorg(disc: GcDisc, { program }: DiscText, body: PaperModel): PaperModel {
    const one = readPaperModel(disc, SMORG_ONE.model, SMORG_ONE.pose);
    const place = (at: number): readonly number[] => body.joints.get(program.text(program.u32(at))) ?? [0, 0, 0];
    const chains = Array.from({ length: CHAINS.count }, (_, i) => [place(CHAINS.at + i * CHAINS.bytes), place(CHAINS.at + i * CHAINS.bytes + 4)] as const);
    const onChain = Math.ceil(SMORGS / CHAINS.count);
    const sheets = Array.from({ length: SMORGS }, (_, i) => {
        const [from, to] = chains[i % CHAINS.count] ?? [[], []];
        const share = Math.floor(i / CHAINS.count) / onChain;
        const at = [0, 1, 2].map(axis => (from[axis] ?? 0) * share + (to[axis] ?? 0) * (1 - share) + stray(i, axis));
        return one.sheets.map((sheet): Sheet => ({ ...sheet, part: { ...sheet.part, places: sheet.part.places.map((v, k) => v + (at[k % 3] ?? 0)) } }));
    });
    return { sheets: sheets.flat(), joints: body.joints };
}

export interface Pictured {
    readonly title: string;
    readonly model: string;
    readonly pose: string;
}

export function drawFoe(disc: GcDisc, text: DiscText, { model, pose }: Pictured): RgbaImage {
    const body = readPaperModel(disc, model, pose);
    return drawCharacter(model === SMORG_BODY ? smorg(disc, text, body) : body);
}

/** Each foe's picture, by the key the app makes from its name. */
export const buildFoePictures = (disc: GcDisc, text: DiscText, foes: readonly Pictured[]): AssetOutput[] => foes.map((foe): AssetOutput => {
    const { width, height, pixels } = drawFoe(disc, text, foe);
    return { kind: 'image', id: actorLabelToSlug(foe.title), width, height, pixels, purpose: 'actor', encoding: { format: 'webp', lossless: true } };
});

/* the table of what a character can be: each row's name, its model and its pose */
const KINDS = { at: 0x803316d0, bytes: 84, model: 4, pose: 8 } as const;

/** Each named person's picture, for the page and for the Map. Who can be fought too has the Map's from the foes. */
export function buildPeoplePictures(disc: GcDisc, text: DiscText, people: readonly Person[]): AssetOutput[] {
    const { program } = text;
    const foes = new Set([...FOE_TITLES.values()].map(actorLabelToSlug));
    return people.flatMap(({ name, rows: [row] }): AssetOutput[] => {
        if (row === undefined) return [];
        const at = KINDS.at + row * KINDS.bytes;
        const image = drawFoe(disc, text, { title: name, model: program.text(program.u32(at + KINDS.model)), pose: program.text(program.u32(at + KINDS.pose)) });
        const picture = (id: string, purpose: 'icon' | 'actor'): AssetOutput => ({ kind: 'image', id, width: image.width, height: image.height, pixels: image.pixels, purpose, encoding: { format: 'webp', lossless: true } });
        return [...(CAST.some(p => p.name === name) ? [picture(personIcon(name), 'icon')] : []), ...(foes.has(personId(name)) ? [] : [picture(personId(name), 'actor')])];
    });
}
