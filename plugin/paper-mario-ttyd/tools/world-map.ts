/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the table of the journal's map, and where its marks lie on the picture (src/window/win_log.c) */
import { guard, type AssetOutput, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readTpl } from '../../resident-evil-4/tools/tpl.js';
import { affineMatrix, calibration } from '../../wind-waker/tools/drawing.js';
import { past } from '../guide/story.js';
import { PAINTED_LATER, WORLD_MAP, WORLD_PLACES, worldIcon, worldPin } from '../guide/world.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import type { DiscText } from './names.js';
import { trimmed } from './screen.js';

/*
 * The painted map of the game's journal as an extra page of the Map, with a mark for each place once the story has
 * come to it, and none before: a question mark on the sky would tell of a journey there. The journal paints one sight more after each chapter; here the first picture stays, which gives
 * nothing away, and each later sight is the mark of its own place.
 */

/* tubuDt: two places of two bytes, big or small, a flag's number, the step that shows it, and the place's word */
const TABLE = 0x80377918;
const ROWS = 93;
const ROW_BYTES = 12;
const PICTURE = 'w/us/map';
const ENCODING = { format: 'webp', quality: 92 } as const;
/* two pictures differ where a colour does by more than the packing's own noise */
const NOISE = 40;
/* what was painted is looked for in squares this wide */
const CELL = 8;
const FRAME = '#6b4a24';
const PAPER = '#d9c79a';
/* a name is under its mark */
const NAME_BELOW = 14;

interface Mark {
    readonly x: number;
    readonly y: number;
    readonly from: number;
}

const signed = (half: number): number => (half << 16) >> 16;

/** Each place's own mark, from the middle of the picture, and the step that shows it. */
export function readMarks({ u32, text }: DiscText['program']): ReadonlyMap<string, Mark> {
    const out = new Map<string, Mark>();
    for (let row = 0; row < ROWS; row++) {
        const at = TABLE + row * ROW_BYTES;
        const [place, kind] = [u32(at), u32(at + 4)];
        const area = text(u32(at + 8));
        if (kind >>> 24 !== 0 && !out.has(area)) out.set(area, { x: place >> 16, y: signed(place), from: kind & 0xffff });
    }
    return out;
}

const pictureOf = (disc: GcDisc, no: number): RgbaImage => {
    const picture = readTpl(disc.read(`${PICTURE}${no}.tpl`))[0];
    guard(picture !== undefined, () => `the disc's map ${no} is empty`);
    return picture();
};

/** The cells that hang together with most in them: the packing leaves specks far from what was painted. */
function biggestPatch(full: ReadonlyMap<number, number>, across: number): ReadonlySet<number> {
    const left = new Set(full.keys());
    let best: { cells: ReadonlySet<number>; sum: number } = { cells: new Set(), sum: 0 };
    for (const start of full.keys()) {
        if (!left.delete(start)) continue;
        const cells = new Set([start]);
        let sum = 0;
        /* a set goes on over what is put in it meanwhile */
        for (const cell of cells) {
            sum += full.get(cell) ?? 0;
            const beside = [cell - across, cell + across, ...(cell % across > 0 ? [cell - 1] : []), ...(cell % across < across - 1 ? [cell + 1] : [])];
            for (const next of beside) if (left.delete(next)) cells.add(next);
        }
        if (sum > best.sum) best = { cells, sum };
    }
    return best.cells;
}

/** What one picture has that the one before it hasn't, on nothing. */
export function addedBy(before: RgbaImage, after: RgbaImage): RgbaImage {
    const { width, height } = after;
    const pixels = Uint8Array.from(after.pixels);
    const across = Math.ceil(width / CELL);
    const cellOf = (at: number): number => Math.floor(at / 4 / width / CELL) * across + Math.floor(((at / 4) % width) / CELL);
    const changed = new Map<number, number>();
    for (let at = 0; at < pixels.length; at += 4) {
        const apart = [0, 1, 2].reduce((sum, c) => sum + Math.abs((before.pixels[at + c] ?? 0) - (after.pixels[at + c] ?? 0)), 0);
        pixels[at + 3] = apart > NOISE ? 255 : 0;
        if (apart > NOISE) changed.set(cellOf(at), (changed.get(cellOf(at)) ?? 0) + 1);
    }
    const kept = biggestPatch(changed, across);
    for (let at = 0; at < pixels.length; at += 4) if (!kept.has(cellOf(at))) pixels[at + 3] = 0;
    return trimmed({ width, height, pixels });
}

/** The page: a mark and a name for each place, at its spot on a picture of this size. */
export function worldLayer(marks: ReadonlyMap<string, Mark>, { width, height }: { readonly width: number; readonly height: number }): MapLayer {
    const affine = { scale: 1, tx: 0, ty: 0 };
    const placed = WORLD_PLACES.map(p => {
        const mark = marks.get(p.area);
        guard(mark !== undefined, () => `the journal's map has no mark for ${p.area}`);
        /* the journal counts up from the middle */
        return { ...p, x: width / 2 + mark.x, z: height / 2 - mark.y, from: mark.from };
    });
    const pins = placed.map(({ area, label, opens, rooms, x, z, from }): MapLandmark => ({
        id: worldPin(area), kind: 'poi', label, category: PIN_CATEGORIES.places, world: [x, 0, z], opensPlace: opens, spoilerFree: true, hiddenWhen: { not: past(from) }, ...(rooms.length > 0 ? { standsFor: [...rooms] } : {}),
    }));
    return {
        id: WORLD_MAP,
        name: 'World',
        priority: 0,
        rooms: [],
        svg: `maps/${WORLD_MAP}.svg`,
        affine: affineMatrix(affine),
        headingOffsetDeg: 0,
        headingSign: 1,
        viewBox: [width, height],
        landmarks: [...calibration(affine, 0), ...pins],
        placeNames: placed.map(({ label, opens, x, z }) => ({ label, world: [x, 0, z + NAME_BELOW], area: opens })),
    };
}

export function buildWorldMap(disc: GcDisc, { program }: DiscText): AssetOutput[] {
    const first = pictureOf(disc, 0);
    const { width, height } = first;
    const layer = worldLayer(readMarks(program), first);
    const pictures = PAINTED_LATER.map(([area, no]): AssetOutput => ({ kind: 'image', id: worldIcon(area), purpose: 'icon', encoding: { format: 'webp', lossless: true }, ...addedBy(pictureOf(disc, no - 1), pictureOf(disc, no)) }));
    return [
        { kind: 'image', id: WORLD_MAP, purpose: 'map', encoding: ENCODING, width, height, pixels: first.pixels },
        { kind: 'floorplan', id: WORLD_MAP, drawing: { width, height, layers: [{ fill: PAPER, stroke: FRAME, strokeWidth: 4, paths: [`M4,4L${width - 4},4L${width - 4},${height - 4}L4,${height - 4}Z`] }] } },
        { kind: 'sharedLayers', id: WORLD_MAP, layers: [layer] },
        ...pictures,
    ];
}
