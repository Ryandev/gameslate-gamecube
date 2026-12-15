/*! Derived from zeldaret/tww (CC0-1.0): which object archive and body model each actor loads (each d/actor/d_a_*.cpp's createHeap: its dComIfG_getObjectRes or getObjectIDRes call, and the archive name it passes) */
import { TWW_ACTORS } from '../actors.js';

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
 * Phantom Ganon, Morth).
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

/** Each token: its slug, the label it's for, and its model: a label none of whose processes the
 * table names has none, and one only some of whose processes it names is refused. */
export function tokenSpecs(
    actors: ReadonlyMap<number, { readonly label: string }> = TWW_ACTORS,
    models: ReadonlyMap<number, TokenModel> = TWW_TOKEN_MODELS,
): Array<{ slug: string; label: string; model: TokenModel }> {
    const byLabel = new Map<string, number[]>();
    for (const [proc, a] of actors) byLabel.set(a.label, [...(byLabel.get(a.label) ?? []), proc]);
    const out: Array<{ slug: string; label: string; model: TokenModel }> = [];
    for (const [label, procs] of byLabel) {
        const drawn = procs.map(p => models.get(p));
        const first = drawn.find(m => m !== undefined);
        if (!first) continue;
        /* one picture per label: a process without the model, or with another, would show someone
         * else, so the table is wrong, not the label left out */
        if (drawn.some(m => m?.arc !== first.arc || m.model !== first.model)) throw new Error(`wind-waker: ${label}'s processes draw different tokens`);
        out.push({ slug: actorSlug(label), label, model: first });
    }
    return out;
}
