/*! Derived from zeldaret/tww (CC0-1.0): which archive and model each Nintendo Gallery figurine draws (d_a_obj_figure.cpp's l_arcname_tbl, l_figure_dat_tbl and getFigureBmd; the resource ids in assets/GZLE01/res/Object/Figure*.h) */
import { TWW_FIGURINE_COUNT } from './figurines.js';

/*
 * The model each figurine stands as in the gallery, as daObjFigure_c::createHeap loads it on the
 * US disc: an archive in res/Object (its hall's, from l_CharaData's figRoom, or the one
 * l_figure_dat_tbl's room overrides it with) and, by resource id, a model in it. Figurine n's
 * model is the archive's vf_<n>.bdl (n in three decimal digits) but for the three below.
 */

export interface FigurineModel {
    /** the archive in res/Object, as the code names it (the disc's own case may differ) */
    readonly arc: string;
    /** the model file in it */
    readonly model: string;
}

/* the archive of each run of figurines, from its first */
const ARCHIVES: readonly (readonly [first: number, arc: string])[] = [
    [0x00, 'Figure0'],
    [0x0e, 'Figure1'],
    [0x29, 'Figure2a'],
    [0x3d, 'Figure2b'],
    [0x41, 'Figure3'],
    [0x53, 'Figure4'],
    [0x61, 'Figure5'],
    [0x74, 'Figure6a'],
    [0x7c, 'Figure6b'],
    [0x81, 'Figure6c'],
];

/* models named otherwise: Mila's and Maggie's fathers as they stand until their fortunes turn
 * (getFigureBmd's other model, once event bit 2D01 is set, is the B), and the King of Red Lions'
 * stand, whose Link is a second, animated model */
const OTHER_MODELS: ReadonlyMap<number, string> = new Map([
    [0x10, 'vf_016a.bdl'],
    [0x12, 'vf_018a.bdl'],
    [0x40, 'vf_064s.bdl'],
]);

/** Figurine n's archive and model. */
export function figurineModel(no: number): FigurineModel {
    if (!Number.isInteger(no) || no < 0 || no >= TWW_FIGURINE_COUNT) throw new Error(`wind-waker: no figurine ${no}`);
    const arc = ARCHIVES.filter(([first]) => first <= no).pop()?.[1];
    if (arc === undefined) throw new Error(`wind-waker: no archive for figurine ${no}`);
    return { arc, model: OTHER_MODELS.get(no) ?? `vf_${String(no).padStart(3, '0')}.bdl` };
}

/**
 * Figurines whose prop stands over their head, drawn whole: framed from the shoulders up, as a tall
 * figure is, each showed only the prop (the PC's contact sheets, 2026-12-15 and 12-16).
 */
export const TWW_FIGURINES_FRAMED_WHOLE: ReadonlyMap<number, string> = new Map<number, string>([
    [0x02, 'her pot, carried on her head'],
    [0x03, 'the top of his staff'],
    [0x53, 'the top of his staff'],
]);

/** How figurine n's picture is framed (tools/token.ts): whole when its prop stands over its head. */
export const figurineFraming = (no: number): 'whole' | 'shoulders' => (TWW_FIGURINES_FRAMED_WHOLE.has(no) ? 'whole' : 'shoulders');

/**
 * Figurines given no picture, and why: their model alone, drawn as a token is, didn't read as the
 * figurine in the PC's contact sheets of all 134 (2026-12-15, 12-16; README, Limitations).
 */
export const TWW_FIGURINES_NOT_DRAWN: ReadonlyMap<number, string> = new Map<number, string>([
    [0x3d, 'pale: its colour comes from an animation (createHeap loads a BRK for it alone)'],
    [0x40, 'its Link is a second model, posed by an animation: the stand alone is the boat without him'],
    [0x84, 'only its strings: framed from the shoulders up they fill the square, and whole the puppet is a speck under them'],
]);
