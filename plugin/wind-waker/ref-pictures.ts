/*! Derived from zeldaret/tww (CC0-1.0): the model of a figurine that Link's picture is drawn from (assets/GZLE01/res/Object/Figure2b.h) */
import { figurineModel, type FigurineModel } from './figurine-models.js';
import type { StillView } from './tools/still.js';

/*
 * Ref's pictures of the characters and the enemies (TWW-62): each entry's own figurine from the
 * Nintendo Gallery, posed as the gallery stands it, from the side and cut to the part that show who
 * it is (chosen by eye on contact sheets, 2026-12-24).
 */

export interface RefPicture extends FigurineModel {
    readonly view: StillView;
    /** materials of the model left undrawn, by name: what else shares a figurine's stand */
    readonly leave?: readonly string[];
}

type Cut = NonNullable<StillView['cut']>;
const TURN = -24;
const ABOVE = 10;

const figurine = (no: number, { turn = TURN, above = ABOVE, ...cut }: Partial<Omit<StillView, 'cut'>> & Cut = {}): RefPicture => ({
    ...figurineModel(no),
    view: { turn, above, cut },
});

/** By the id of the character in guide/manual-text.ts. */
export const TWW_PEOPLE_PICTURES: Readonly<Record<string, RefPicture>> = {
    /* figurine 0x40 with Link aboard, in one still model (the gallery shows an animated pair): the
     * boat, its sail and the sea are left out by the names the pinned disc's model gives them, so he
     * stands alone */
    link: {
        arc: figurineModel(0x40).arc,
        model: 'vf_064.bdl',
        leave: ['sea1', 'test_fn_head1', 'test_m_fn_body', 'test_m_fn_eye', 'test_new_ho1'],
        view: { turn: 35, above: 5 },
    },
    grandma: figurine(0x01, { bottom: 0.62 }),
    aryll: figurine(0x00, { bottom: 0.62 }),
    tetra: figurine(0x29, { bottom: 0.62 }),
    /* Gonzo, the first of the crew the entry names */
    pirates: figurine(0x2a, { bottom: 0.62 }),
    orca: figurine(0x04, { turn: -60 }),
    tingle: figurine(0x30, { bottom: 0.7 }),
    /* the boat, without Link and most of its sail */
    'king-of-red-lions': figurine(0x40, { turn: -40, top: 0.42 }),
    medli: figurine(0x41, { bottom: 0.66 }),
    komali: figurine(0x42, { bottom: 0.7 }),
    valoo: figurine(0x50),
    /* the face at the foot of its trunk */
    'great-deku-tree': figurine(0x5d, { turn: 0, top: 0.78 }),
    /* without his staff, which stands far over his head */
    makar: figurine(0x53, { left: 0.22, top: 0.55 }),
    jabun: figurine(0x0a),
    ganondorf: figurine(0x85, { turn: -12, above: 0, bottom: 0.62 }),
    'princess-zelda': figurine(0x3e, { bottom: 0.5 }),
    'king-of-hyrule': figurine(0x3f, { bottom: 0.6 }),
    laruto: figurine(0x52, { bottom: 0.72 }),
    fado: figurine(0x60),
};

/** By the id of the enemy in guide/manual-text.ts. */
export const TWW_ENEMIES_PICTURES: Readonly<Record<string, RefPicture>> = {
    bokoblin: figurine(0x61),
    moblin: figurine(0x74),
    magtail: figurine(0x66, { turn: -50 }),
    chuchu: figurine(0x63),
    'boko-baba': figurine(0x69),
    octorok: figurine(0x71),
    gohma: figurine(0x7e, { turn: -45 }),
    'kalle-demos': figurine(0x7f),
    gohdan: figurine(0x80),
    'phantom-ganon': figurine(0x79, { turn: 20, right: 0.75 }),
    'helmaroc-king': figurine(0x81, { turn: 10 }),
    jalhalla: figurine(0x82),
    molgera: figurine(0x83),
    /* the puppet at the foot of its strings */
    'puppet-ganon': figurine(0x84, { top: 0.76 }),
};

/** The picture of a Ref entry, by the entry's id. */
export const refPictureId = (entryId: string): string => `ref-${entryId.replace('_', '-')}`;
