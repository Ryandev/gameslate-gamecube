/*! Derived from zeldaret/tww (CC0-1.0): which object archive and body model each actor loads (each d/actor/d_a_*.cpp's createHeap: its dComIfG_getObjectRes or getObjectIDRes call, and the archive name it passes) */
import { TWW_ACTORS } from '../actors.js';
import { figurineFraming, figurineModel, TWW_FIGURINES_NOT_DRAWN } from '../figurine-models.js';
import type { TokenFraming } from './token.js';

/*
 * The model each named enemy and character draws its token from: an archive in res/Object and
 * the body model in it, by process id, as the actor's own heap code loads it. Only an actor
 * whose look is that one model: left out are actors whose file the decomp hasn't matched (no
 * load to read: the Koroks, most of Windfall), whose head, face, arms, tail, mask or armour is a
 * model of its own (the Rito, Makar, Medli, the Kargaroc, Darknut, the Helmaroc King), drawn in parts (Molgera, Puppet Ganon, Gohdan, whose head and hands are one kind),
 * a label standing for several people (the townsfolk, "Joel or Zill"), a label whose other
 * process the decomp doesn't show (the Blade Traps, Mila, the Pirates), and those whose model
 * alone didn't look like the actor in the PC's contact sheet (2026-12-15: the Floormaster, the
 * Stalfos, the ChuChu and Big Octo, whose colour comes from an animation, the Rat Hole, Gohma,
 * Phantom Ganon, Morth). Most of those draw their figurine instead (TWW_TOKEN_FIGURINES).
 */

export interface TokenModel {
    /** the archive in res/Object, as the code names it (the disc's own case may differ) */
    readonly arc: string;
    /** the model file in it */
    readonly model: string;
}

export const TWW_TOKEN_MODELS: ReadonlyMap<number, TokenModel> = new Map<number, TokenModel>([
    [0x0077, { arc: 'Npcnz', model: 'nz.bdl' }],
    [0x0078, { arc: 'So', model: 'so.bdl' }],
    [0x00ab, { arc: 'Mk', model: 'mk.bdl' }],
    [0x00b4, { arc: 'Oship', model: 'vbtsp.bdl' }],
    [0x00bd, { arc: 'Mo2', model: 'mo.bdl' }],
    [0x00be, { arc: 'Bk', model: 'bk.bdl' }],
    [0x00cb, { arc: 'AM', model: 'am.bdl' }],
    [0x00cc, { arc: 'AM2', model: 'am2.bdl' }],
    [0x00d4, { arc: 'BPW', model: 'bpw.bdl' }],
    [0x00d8, { arc: 'Ki', model: 'ki.bdl' }],
    [0x00dd, { arc: 'Kb', model: 'pg.bdl' }],
    [0x00df, { arc: 'Dr', model: 'dr1.bmd' }],
    [0x00e1, { arc: 'Rd', model: 'rd.bdl' }],
    [0x00fb, { arc: 'Mozo', model: 'moz.bdl' }],
    [0x00fe, { arc: 'Sss', model: 'sss_hand.bmd' }],
    [0x013c, { arc: 'Os', model: 'os.bdl' }],
    [0x0140, { arc: 'Ji', model: 'ji.bdl' }],
    [0x0143, { arc: 'Ls', model: 'ls.bdl' }],
    [0x0147, { arc: 'Tc', model: 'tc.bdl' }],
    [0x0151, { arc: 'Ba', model: 'ba.bdl' }],
    [0x015b, { arc: 'Bs', model: 'bs.bdl' }],
    [0x015f, { arc: 'Btsw', model: 'bn.bdl' }],
    [0x0162, { arc: 'Rsh', model: 'rs.bdl' }],
    [0x0168, { arc: 'Jb', model: 'jb.bdl' }],
    [0x016e, { arc: 'Tt', model: 'tt.bdl' }],
    [0x0170, { arc: 'Ho', model: 'ho.bdl' }],
    [0x0179, { arc: 'Po', model: 'po.bdl' }],
    [0x017b, { arc: 'Hi', model: 'hi.bdl' }],
    [0x017c, { arc: 'Sv', model: 'sv.bdl' }],
    [0x017d, { arc: 'Niten', model: 'mt.bdl' }],
    [0x017e, { arc: 'Mn', model: 'mn.bdl' }],
    [0x017f, { arc: 'Ah', model: 'ah.bdl' }],
    [0x01ad, { arc: 'Zl', model: 'zl.bdl' }],
]);

/**
 * The creatures drawn from their Nintendo Gallery figurine (figurine-models.ts), by label: the
 * game's own model of the creature, whole and posed in one file, for those the table above can't
 * draw. A label for one kind of creature takes one of its kind's figurines (the Koroks Olivio, the
 * Rito Quill); a label for two people takes a figurine of the two together (Zephos & Cyclos).
 * Each was read in the PC's contact sheet at full size and at 32 px (2026-12-16).
 */
export const TWW_TOKEN_FIGURINES: ReadonlyMap<string, number> = new Map<string, number>([
    ['Floormaster', 0x6c],
    ['Kargaroc', 0x67],
    ['Stalfos', 0x7a],
    ['Darknut', 0x76],
    ['Rat', 0x64],
    ['Mothula', 0x75],
    ['Morth', 0x6a],
    ['ChuChu', 0x63],
    ['Bubble', 0x6b],
    ['Peahat', 0x68],
    ['Princess Zelda', 0x3e],
    ['Poe', 0x6f],
    ['Boko Baba', 0x69],
    ['Molgera', 0x83],
    ['Big Octo', 0x7d],
    ['Gyorg', 0x73],
    ['Kalle Demos', 0x7f],
    ['Helmaroc King', 0x81],
    ['Gohdan', 0x80],
    ['Ganondorf', 0x85],
    ['Miniblin', 0x62],
    ['Sue-Belle', 0x02],
    ['Loot', 0x39],
    ['Rito', 0x44],
    ['Rose', 0x06],
    ['Sturgeon', 0x03],
    ['Mila', 0x0f],
    ['Makar', 0x53],
    ['Korok', 0x54],
    ['Bomb-Master Cannon', 0x13],
    ['Koboli', 0x4d],
    ['Doc Bandam', 0x14],
    ['Maggie', 0x11],
    ["Maggie's Father", 0x12],
    ["Mila's Father", 0x10],
    ['Salvatore', 0x38],
    ['Zephos or Cyclos', 0x51],
    ['Medli', 0x41],
    ['Great Fairy', 0x3c],
    ['Prince Komali', 0x42],
    ['Rito Chieftain', 0x43],
    ['Traveling Merchant', 0x35],
]);

/**
 * The labels given no picture, and why (README, Limitations): no figurine of them, several people
 * with no figurine of them together, or a figurine that didn't read as the creature in the PC's
 * contact sheet (2026-12-16).
 */
export const TWW_TOKENS_NOT_DRAWN: ReadonlyMap<string, string> = new Map<string, string>([
    ['Blade Trap', 'no figurine, and one of its two processes has no model the decomp shows'],
    ['Rat Hole', 'no figurine: a hole in the wall'],
    ['Molgera Larva', 'no figurine'],
    ['Beamos', 'no figurine, and its own model is drawn in parts'],
    ['Mesa or Abe', 'two people, with no figurine of them together'],
    ['Joel or Zill', 'two people, with no figurine of them together'],
    ['Willi or Obli', 'two people, with no figurine of them together'],
    ['Jin, Jan or Jun-Roberto', 'three people, with no figurine of them together'],
    ['Pirate', "six people, Tetra's crew, who don't look alike"],
    ['Townsperson', "Windfall's townsfolk, who don't look alike"],
    ['Auction bidder', "the auction's bidders, who don't look alike"],
    ['Deku Tree', 'its figurine is a thin trunk under a crown: at 32 px a stick, its face not seen'],
    ['Wizzrobe', 'its figurine, side-on in a dark cloak, is a dark smudge at 32 px'],
    ['Magtail', 'its figurine, dark coils, is a dark smudge at 32 px'],
    ['Octorok', 'its figurine is two small Octoroks apart, two specks at 32 px'],
    ['Gohma', 'its figurine shows its plates scattered, as its own model does'],
    ['Phantom Ganon', 'its figurine is a dark shape, its face not seen'],
    ['Puppet Ganon', 'its figurine shows only its strings (TWW_FIGURINES_NOT_DRAWN)'],
]);

/**
 * A pin label as the app turns it into a token's name (`actors/<slug>.webp`): a copy of the core's
 * `actorLabelToSlug` (packages/web/src/actorSlug.ts), which a plugin can't import;
 * `token-models.test.ts` holds it to the core's own test rows.
 */
export function actorSlug(label: string): string {
    return label
        .toLowerCase()
        .trim()
        .replace(/\([^)]*\)/g, '')
        .replace(/['’.]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

/** A token's model and how it's framed. */
export interface TokenSpec {
    readonly slug: string;
    readonly label: string;
    readonly model: TokenModel;
    readonly framing: TokenFraming;
}

/** Each token: its slug, the label it's for, and its model: a label none of whose processes the
 * table names has none, unless it draws its figurine, and one only some of whose processes it names is refused. */
export function tokenSpecs(
    actors: ReadonlyMap<number, { readonly label: string }> = TWW_ACTORS,
    models: ReadonlyMap<number, TokenModel> = TWW_TOKEN_MODELS,
    figurines: ReadonlyMap<string, number> = TWW_TOKEN_FIGURINES,
): TokenSpec[] {
    const byLabel = new Map<string, number[]>();
    for (const [proc, a] of actors) byLabel.set(a.label, [...(byLabel.get(a.label) ?? []), proc]);
    const out: TokenSpec[] = [];
    for (const [label, procs] of byLabel) {
        const drawn = procs.map(p => models.get(p));
        const first = drawn.find(m => m !== undefined);
        const figurine = figurines.get(label);
        if (figurine !== undefined) {
            if (first) throw new Error(`wind-waker: ${label} has its own model and a figurine`);
            if (TWW_FIGURINES_NOT_DRAWN.has(figurine)) throw new Error(`wind-waker: ${label}'s figurine is one left out`);
            out.push({ slug: actorSlug(label), label, model: figurineModel(figurine), framing: figurineFraming(figurine) });
            continue;
        }
        if (!first) continue;
        /* one picture per label: a process without the model, or with another, would show someone
         * else, so the table is wrong, not the label left out */
        if (drawn.some(m => m?.arc !== first.arc || m.model !== first.model)) throw new Error(`wind-waker: ${label}'s processes draw different tokens`);
        out.push({ slug: actorSlug(label), label, model: first, framing: 'shoulders' });
    }
    const unknown = [...figurines.keys()].filter(l => !byLabel.has(l));
    if (unknown.length) throw new Error(`wind-waker: figurine tokens for ${unknown.join(', ')}, which no actor is labelled`);
    return out;
}
