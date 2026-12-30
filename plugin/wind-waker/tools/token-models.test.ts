import { isValidAssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { GX_TF } from '../../gamecube/bti.js';
import { buildDisc, buildRarc, inputFile, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../../gamecube/fixtures/fake-j3d.js';
import { TWW_ACTORS } from '../actors.js';
import { buildDzr, lightChunks, paleEntry } from '../fixtures/fake-stage.js';
import { twwExtractor } from './assets.js';
import { figurineModel, TWW_FIGURINES_FRAMED_WHOLE, TWW_FIGURINES_NOT_DRAWN } from '../figurine-models.js';
import { TWW_FIGURINES } from '../figurines.js';
import { actorSlug, tokenSpecs, TWW_TOKEN_FIGURINES, TWW_TOKEN_MODELS, TWW_TOKENS_NOT_DRAWN } from './token-models.js';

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

    it('TWW-32: draws only actors the pack names, one picture a label, each from every process of its label or from its figurine', () => {
        for (const proc of TWW_TOKEN_MODELS.keys()) expect(TWW_ACTORS.has(proc), proc.toString(16)).toBe(true);
        const specs = tokenSpecs();
        expect(new Set(specs.map(s => s.slug)).size).toBe(specs.length);
        for (const { label } of specs) {
            const figurine = TWW_TOKEN_FIGURINES.get(label);
            const procs = [...TWW_ACTORS].filter(([, a]) => a.label === label).map(([p]) => p);
            for (const p of procs) expect(TWW_TOKEN_MODELS.has(p), `${label} ${p.toString(16)}`).toBe(figurine === undefined);
            /* a label naming two people draws neither, but from a figurine of both together */
            const name = TWW_FIGURINES.find(f => f.no === figurine)?.name ?? '';
            if (/ or /.test(label)) expect(name, label).toMatch(/ & /);
        }
    });

    it('TWW-32: draws every label the pack names or leaves it out by name, never both', () => {
        const labels = new Set([...TWW_ACTORS.values()].map(a => a.label));
        const drawn = new Set(tokenSpecs().map(s => s.label));
        for (const label of labels) expect(drawn.has(label) !== TWW_TOKENS_NOT_DRAWN.has(label), label).toBe(true);
        for (const label of TWW_TOKENS_NOT_DRAWN.keys()) expect(labels.has(label), label).toBe(true);
    });

    it('TWW-32: draws a figurine token from its figurine, framed as the figurine’s own picture is', () => {
        const specs = new Map(tokenSpecs().map(s => [s.label, s]));
        for (const [label, no] of TWW_TOKEN_FIGURINES) {
            expect(specs.get(label)?.model, label).toEqual(figurineModel(no));
            expect(specs.get(label)?.framing, label).toBe(TWW_FIGURINES_FRAMED_WHOLE.has(no) ? 'whole' : 'shoulders');
        }
        expect(specs.get('Sturgeon')?.framing).toBe('whole');
        expect(specs.get('Bokoblin')?.framing).toBe('shoulders');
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
        if (expected instanceof RegExp) expect(() => tokenSpecs(actors, models, new Map())).toThrow(expected);
        else expect(tokenSpecs(actors, models, new Map()).map(t => t.label)).toEqual(expected);
    });

    const leftOut = [...TWW_FIGURINES_NOT_DRAWN.keys()][0] ?? -1;
    it.each([
        ['draws a label with no model from its figurine', new Map([[3, bk]]), new Map([['Two Kinds', 0x61]]), ['Two Kinds', 'One Kind']],
        ['refuses a label with its own model and a figurine', new Map([[3, bk]]), new Map([['One Kind', 0x61]]), /One Kind has its own model and a figurine/],
        ['refuses a figurine left out of the gallery’s pictures', new Map(), new Map([['One Kind', leftOut]]), /One Kind's figurine is one left out/],
        ['refuses a figurine for a label no actor has', new Map(), new Map([['Nobody', 0x61]]), /figurine tokens for Nobody/],
    ] as const)('TWW-32: %s', (_, models, figurines, expected) => {
        if (expected instanceof RegExp) expect(() => tokenSpecs(actors, models, figurines)).toThrow(expected);
        else expect(tokenSpecs(actors, models, figurines).map(t => t.label)).toEqual(expected);
    });
});

/* a stage file whose room 0 takes the second palette, its actor K0 200:100:50; the first palette's
 * actor colours and every background colour are others, so reading the wrong one shows */
const bgOnly = [0, 1, 2, 3].map(() => ({ c0: [0, 0, 0], k0: [10, 250, 10] }));
const seaDzs = buildDzr([], [], 2, {}, 0, lightChunks([paleEntry(bgOnly, { c0: [0, 0, 0], k0: [20, 40, 240] }), paleEntry(bgOnly, { c0: [0, 0, 0], k0: [200, 100, 50] })], [1, 0]));
const KONST = 14;
const K0_SEL = 12;
const bodyOf = (height: number) => buildJ3d({
    positions: [[-50, 0, 0], [50, 0, 0], [-50, height, 0], [50, height, 0]],
    uvs: [[0, 0], [1, 0], [0, 1], [1, 1]],
    shapes: [{ material: 0, corners: [0, 1, 2, 2, 1, 3] }],
    /* the texel times K0, the light the palette gives an actor */
    materials: [{ name: 'body', maps: [0], texGens: [GX_TG_TEX0], stages: [{ texMap: 0, texCoord: 0, colorIn: [ZERO, TEXC, KONST, ZERO], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA], kColorSel: K0_SEL }] }],
    textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => 255) }],
});
const body = bodyOf(100);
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

    it('TWW-32: builds a figurine token from the figurine’s own model in its gallery archive', () => {
        const { arc, model } = figurineModel(TWW_TOKEN_FIGURINES.get('Floormaster') ?? -1);
        const input = discWith({ [arc]: new Map([[`bdl/${model}`, body]]) });
        expect(twwExtractor().listAssets([input], 'folder').assets.map(a => a.id)).toContain('actor.floormaster');
        const [out] = twwExtractor().buildAsset('actor.floormaster', [input]);
        expect(out && isValidAssetOutput(out)).toBe(true);
        expect(out).toMatchObject({ kind: 'image', id: 'floormaster', purpose: 'actor' });
    });

    it('TWW-32: frames a figurine token whole where its figurine is, a tall creature else from the shoulders up', () => {
        const tall = bodyOf(400);
        const sturgeon = figurineModel(TWW_TOKEN_FIGURINES.get('Sturgeon') ?? -1);
        const input = discWith({ [sturgeon.arc]: new Map([[`bdl/${sturgeon.model}`, tall]]), Bk: new Map([['bdlm/bk.bdl', tall]]) });
        const footAlpha = (id: string) => {
            const [out] = twwExtractor().buildAsset(id, [input]);
            if (out?.kind !== 'image') throw new Error(`no picture ${id}`);
            return out.pixels[(127 * 128 + 64) * 4 + 3];
        };
        expect(footAlpha('actor.sturgeon')).toBe(0);
        expect(footAlpha('actor.bokoblin')).toBe(255);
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
