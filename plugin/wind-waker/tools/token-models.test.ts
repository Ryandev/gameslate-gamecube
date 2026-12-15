import { isValidAssetOutput } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { GX_TF } from '../../gamecube/bti.js';
import { buildDisc, buildRarc, inputFile, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../../gamecube/fixtures/fake-j3d.js';
import { TWW_ACTORS } from '../actors.js';
import { buildDzr, lightChunks, paleEntry } from '../fixtures/fake-stage.js';
import { twwExtractor } from './assets.js';
import { actorSlug, tokenSpecs, TWW_TOKEN_MODELS } from './token-models.js';

/* GXTevColorArg and GXTevAlphaArg numbers */
const TEXC = 8;
const RASC = 10;
const ZERO = 15;
const TEXA = 4;
const A_ZERO = 7;
const GX_TG_TEX0 = 4;

describe('which actors get a token', () => {
    /* the core's own rows (packages/web/src/actorSlug.test.ts), but its chests, which are no actor */
    it.each([
        ['Deku Guard', 'deku_guard'],
        ['Anju', 'anju'],
        ["Smith's Helper (night)", 'smiths_helper'],
        ["Link's Grandma", 'links_grandma'],
        ['Salvage Corp. member', 'salvage_corp_member'],
    ])('names %s as the app does: %s', (label, slug) => expect(actorSlug(label)).toBe(slug));

    it('TWW-32: draws only actors the pack names, one picture a label, each from every process of its label', () => {
        for (const proc of TWW_TOKEN_MODELS.keys()) expect(TWW_ACTORS.has(proc), proc.toString(16)).toBe(true);
        const specs = tokenSpecs();
        expect(new Set(specs.map(s => s.slug)).size).toBe(specs.length);
        for (const { label } of specs) {
            const procs = [...TWW_ACTORS].filter(([, a]) => a.label === label).map(([p]) => p);
            for (const p of procs) expect(TWW_TOKEN_MODELS.has(p), `${label} ${p.toString(16)}`).toBe(true);
            /* a label naming two people draws neither */
            expect(label).not.toMatch(/ or /);
        }
    });

    const bk = { arc: 'Bk', model: 'bk.bdl' };
    const am = { arc: 'AM', model: 'am.bdl' };
    const actors = new Map([
        [1, { label: 'Two Kinds' }],
        [2, { label: 'Two Kinds' }],
        [3, { label: 'One Kind' }],
    ]);
    it.each([
        ['draws a label every process of which has the one model', new Map([[1, bk], [2, bk], [3, am]]), ['Two Kinds', 'One Kind']],
        ['leaves out a label none of whose processes has one', new Map([[1, bk], [2, bk]]), ['Two Kinds']],
        ['refuses a label only one of whose processes has one', new Map([[1, bk]]), /Two Kinds's processes draw different tokens/],
        ['refuses a label whose processes have two', new Map([[1, bk], [2, am]]), /Two Kinds's processes draw different tokens/],
    ] as const)('TWW-32: %s', (_, models, expected) => {
        if (expected instanceof RegExp) expect(() => tokenSpecs(actors, models)).toThrow(expected);
        else expect(tokenSpecs(actors, models).map(t => t.label)).toEqual(expected);
    });
});

/* a stage file whose room 0 takes the second palette, its actor K0 200:100:50; the first palette's
 * actor colours and every background colour are others, so reading the wrong one shows */
const bgOnly = [0, 1, 2, 3].map(() => ({ c0: [0, 0, 0], k0: [10, 250, 10] }));
const seaDzs = buildDzr([], [], 2, {}, 0, lightChunks([paleEntry(bgOnly, { c0: [0, 0, 0], k0: [20, 40, 240] }), paleEntry(bgOnly, { c0: [0, 0, 0], k0: [200, 100, 50] })], [1, 0]));
const KONST = 14;
const K0_SEL = 12;
const body = buildJ3d({
    positions: [[-50, 0, 0], [50, 0, 0], [-50, 100, 0], [50, 100, 0]],
    uvs: [[0, 0], [1, 0], [0, 1], [1, 1]],
    shapes: [{ material: 0, corners: [0, 1, 2, 2, 1, 3] }],
    /* the texel times K0, the light the palette gives an actor */
    materials: [{ name: 'body', maps: [0], texGens: [GX_TG_TEX0], stages: [{ texMap: 0, texCoord: 0, colorIn: [ZERO, TEXC, KONST, ZERO], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA], kColorSel: K0_SEL }] }],
    textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => 255) }],
});
const discWith = (objects: Record<string, Map<string, Uint8Array>>) =>
    inputFile(
        'ww.iso',
        buildDisc(
            'GZLE01.00',
            new Map([
                ['res/Stage/sea/Stage.arc', yaz0Literal(buildRarc('stage', new Map([['dzs/stage.dzs', seaDzs]])))],
                ...Object.entries(objects).map(([arc, files]): [string, Uint8Array] => [`res/Object/${arc}.arc`, yaz0Literal(buildRarc(arc.toLowerCase(), files))]),
            ]),
        ),
    );

describe('the token assets', () => {
    it('TWW-31: lists a token for each drawn label whose archive the disc has, and builds it from its archive on the disc (any case) into actors/<slug>', () => {
        const input = discWith({ Bk: new Map([['bdlm/bk.bdl', body]]), Am: new Map([['bdl/am.bdl', body]]) });
        const list = twwExtractor().listAssets([input], 'folder');
        expect(list.assets.filter(a => a.id.startsWith('actor.')).map(a => a.id)).toEqual(['actor.bokoblin', 'actor.armos_knight']);
        /* each other token's archive is missing from this disc, and the listing says so */
        expect(list.notes.filter(n => n.endsWith(', so no picture'))).toHaveLength(tokenSpecs().length - 2);
        expect(list.notes).toContain('Moblin: no Mo2.arc on the disc, so no picture');
        expect(list.assets.find(a => a.id === 'actor.bokoblin')?.label).toBe('Token: Bokoblin');
        for (const id of ['actor.bokoblin', 'actor.armos_knight']) {
            const [out, ...rest] = twwExtractor().buildAsset(id, [input]);
            expect(rest).toEqual([]);
            expect(out && isValidAssetOutput(out)).toBe(true);
            expect(out).toMatchObject({ kind: 'image', id: id.slice('actor.'.length), purpose: 'actor', width: 128, height: 128 });
            if (out?.kind !== 'image') throw new Error('no image');
            /* lit by the sea's room 0 actor K0, 200:100:50 */
            const at = (64 * 128 + 64) * 4;
            const [r = 0, g = 0, b = 0] = out.pixels.subarray(at, at + 3);
            expect(r / g, id).toBeCloseTo(2, 1);
            expect(g / b, id).toBeCloseTo(2, 1);
        }
    });

    it("refuses a token whose archive or model the disc hasn't, and one that draws nothing", () => {
        expect(() => twwExtractor().buildAsset('actor.bokoblin', [discWith({})])).toThrow(/no res\/object\/Bk\.arc/);
        expect(() => twwExtractor().buildAsset('actor.bokoblin', [discWith({ Bk: new Map([['bdlm/other.bdl', body]]) })])).toThrow(/Bk\.arc has no bk\.bdl/);
        expect(() => twwExtractor().buildAsset('actor.bokoblin', [discWith({ Bk: new Map([['bdlm/bk.bdl', body], ['bdl/bk.bdl', body]]) })])).toThrow(/bk\.bdl in 2 folders/);
        const flat = buildJ3d({
            positions: [[0, 0, 0], [1, 0, 0], [2, 0, 0]],
            shapes: [{ material: 0, corners: [0, 1, 2] }],
            materials: [{ name: 'flat', stages: [{ colorIn: [ZERO, ZERO, ZERO, RASC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, A_ZERO] }] }],
        });
        expect(() => twwExtractor().buildAsset('actor.bokoblin', [discWith({ Bk: new Map([['bdlm/bk.bdl', flat]]) })])).toThrow(/draws nothing/);
        expect(() => twwExtractor().buildAsset('actor.nobody', [discWith({})])).toThrow(/no asset actor\.nobody/);
    });
});
