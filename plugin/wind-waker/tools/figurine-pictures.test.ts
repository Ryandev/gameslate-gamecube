import { isValidAssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { GX_TF } from '../../gamecube/bti.js';
import { buildDisc, buildRarc, inputFile, yaz0Literal } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../../gamecube/fixtures/fake-j3d.js';
import { figurineModel, TWW_FIGURINES_FRAMED_WHOLE, TWW_FIGURINES_NOT_DRAWN } from '../figurine-models.js';
import { figurineId, TWW_FIGURINES, TWW_GALLERY_HALLS, type TwwFigurine } from '../figurines.js';
import { buildDzr, lightChunks, paleEntry } from '../fixtures/fake-stage.js';
import { figurinesAssetId, twwExtractor } from './assets.js';

/* GXTevColorArg and GXTevAlphaArg numbers, GXTevKColorSel's K0 and GX_TG_TEX0 */
const TEXC = 8;
const KONST = 14;
const ZERO = 15;
const TEXA = 4;
const A_ZERO = 7;
const K0_SEL = 12;
const GX_TG_TEX0 = 4;
const SIDE = 128;
/* drawing every figurine is a slow synchronous test, not a budget: it passed alone and ran past
 * vitest's 5 s in a release check at a load average of 25 (2026-12-17); room for a loaded machine */
const BUILD_ALL_TIMEOUT_MS = 60_000;

/* the sea's room 0 lights an actor with K0 255:255:255, so a picture's colour is its texel's, shaded */
const bgOnly = [0, 1, 2, 3].map(() => ({ c0: [0, 0, 0], k0: [10, 250, 10] }));
const seaDzs = buildDzr([], [], 2, {}, 0, lightChunks([paleEntry(bgOnly, { c0: [0, 0, 0], k0: [255, 255, 255] })], [0]));

/* figurine n's texel: red and green spell its number, blue a constant the face's shade is read
 * from, so each picture tells which file it came from */
const BLUE = 200;
const texel = (no: number): readonly [number, number] => [100 + (no % 16) * 8, 100 + Math.floor(no / 16) * 16];
const statuette = (no: number, height = 100) =>
    buildJ3d({
        positions: [[-50, 0, 0], [50, 0, 0], [-50, height, 0], [50, height, 0]],
        uvs: [[0, 0], [1, 0], [0, 1], [1, 1]],
        shapes: [{ material: 0, corners: [0, 1, 2, 2, 1, 3] }],
        materials: [{ name: 'body', maps: [0], texGens: [GX_TG_TEX0], stages: [{ texMap: 0, texCoord: 0, colorIn: [ZERO, TEXC, KONST, ZERO], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA], kColorSel: K0_SEL }] }],
        /* RGBA8's 4×4 block: its texels' alpha and red, then their green and blue */
        textures: [{ format: GX_TF.RGBA8, width: 4, height: 4, data: [...Array.from({ length: 16 }, () => [255, texel(no)[0]]), ...Array.from({ length: 16 }, () => [texel(no)[1], BLUE])].flat() }],
    });

/* every figurine's model in its archive (the disc's own case differs from the code's), but those `leave` names */
function galleryDisc(leave: (no: number) => boolean = () => false, height = 100): ReturnType<typeof inputFile> {
    const archives = new Map<string, Map<string, Uint8Array>>();
    for (const { no } of TWW_FIGURINES) {
        if (leave(no)) continue;
        const { arc, model } = figurineModel(no);
        const files = archives.get(arc) ?? new Map<string, Uint8Array>();
        files.set(`bdl/${model}`, statuette(no, height));
        archives.set(arc, files);
    }
    return inputFile(
        'ww.iso',
        buildDisc(
            'GZLE01.00',
            new Map([
                ['res/Stage/sea/Stage.arc', yaz0Literal(buildRarc('stage', new Map([['dzs/stage.dzs', seaDzs]])))],
                ...[...archives].map(([arc, files]): [string, Uint8Array] => [`res/Object/${arc.toUpperCase()}.arc`, yaz0Literal(buildRarc(arc.toLowerCase(), files))]),
            ]),
        ),
    );
}

/* the middle pixel's red and green, unshaded by its blue */
function texelAtMiddle(pixels: Uint8Array): [number, number] {
    const at = ((SIDE / 2) * SIDE + SIDE / 2) * 4;
    const [r = 0, g = 0, b = 1] = pixels.subarray(at, at + 3);
    return [(r * BLUE) / b, (g * BLUE) / b];
}
/* how far a shaded channel may land from its texel: rounding, not the 8 between two numbers' */
const SHADE_SLACK = 2;

/* every hall's asset, built in the listing's order */
const buildAll = (disc: ReturnType<typeof galleryDisc>) => TWW_GALLERY_HALLS.flatMap(h => twwExtractor().buildAsset(figurinesAssetId(h.stage), [disc]));
const hallOf = (no: number): TwwFigurine['hall'] => {
    const f = TWW_FIGURINES.find(x => x.no === no);
    if (!f) throw new Error(`no figurine ${no}`);
    return f.hall;
};

describe('the figurines’ pictures', () => {
    it('TWW-39: lists an asset a gallery hall on a disc of the game', () => {
        const list = twwExtractor().listAssets([galleryDisc()], 'files');
        expect(list.assets.filter(a => a.id.startsWith('figurines.'))).toEqual(
            TWW_GALLERY_HALLS.map(h => ({ id: figurinesAssetId(h.stage), label: `Pictures: Nintendo Gallery figurines, ${h.name}` })),
        );
        expect(list.assets).toContainEqual({ id: 'figurines.windfall-island-hall', label: 'Pictures: Nintendo Gallery figurines, Windfall Island hall' });
    });

    it('TWW-39: builds an icon for each figurine from its own model, in its hall’s asset, none for those left out', () => {
        const outputs = buildAll(galleryDisc());
        const drawn = TWW_GALLERY_HALLS.flatMap(h => TWW_FIGURINES.filter(f => f.hall === h.stage && !TWW_FIGURINES_NOT_DRAWN.has(f.no)));
        expect(outputs.map(o => o.id)).toEqual(drawn.map(f => figurineId(f.no)));
        outputs.forEach((o, i) => {
            const no = drawn[i]?.no ?? -1;
            expect(isValidAssetOutput(o), o.id).toBe(true);
            expect(o, o.id).toMatchObject({ kind: 'image', purpose: 'icon', width: SIDE, height: SIDE, encoding: { format: 'webp', lossless: true } });
            if (o.kind !== 'image') throw new Error(`${o.id} is no image`);
            /* its own model's texel, lit white: another figurine's file shows another colour */
            const [r, g] = texelAtMiddle(o.pixels);
            expect(Math.abs(r - texel(no)[0]), o.id).toBeLessThanOrEqual(SHADE_SLACK);
            expect(Math.abs(g - texel(no)[1]), o.id).toBeLessThanOrEqual(SHADE_SLACK);
        });
    }, BUILD_ALL_TIMEOUT_MS);

    it('TWW-39: refuses the whole asset when a drawn figurine’s model or archive is missing', () => {
        const drawn = TWW_FIGURINES.find(f => !TWW_FIGURINES_NOT_DRAWN.has(f.no))?.no ?? -1;
        const { arc, model } = figurineModel(drawn);
        const asset = figurinesAssetId(hallOf(drawn));
        expect(() => twwExtractor().buildAsset(asset, [galleryDisc(no => no === drawn)])).toThrow(`${arc}.arc has no ${model}`);
        const sameArc = (no: number) => figurineModel(no).arc === arc;
        expect(() => twwExtractor().buildAsset(asset, [galleryDisc(sameArc)])).toThrow(`the disc has no res/object/${arc}.arc`);
        expect(() => twwExtractor().buildAsset('figurines.nowhere', [galleryDisc()])).toThrow('no asset figurines.nowhere');
    });

    it('TWW-39: draws whole a figurine whose prop stands over its head, and a tall one else from the shoulders up', () => {
        /* every statuette four times as tall as it's wide */
        const outputs = new Map(buildAll(galleryDisc(() => false, 400)).map(o => [o.id, o]));
        const footRow = (id: string) => {
            const o = outputs.get(id);
            if (o?.kind !== 'image') throw new Error(`no picture ${id}`);
            return o.pixels[((SIDE - 1) * SIDE + SIDE / 2) * 4 + 3];
        };
        expect(TWW_FIGURINES_FRAMED_WHOLE.size).toBeGreaterThan(0);
        for (const no of TWW_FIGURINES_FRAMED_WHOLE.keys()) expect(footRow(figurineId(no)), figurineId(no)).toBe(0);
        const shoulders = TWW_FIGURINES.find(f => !TWW_FIGURINES_FRAMED_WHOLE.has(f.no) && !TWW_FIGURINES_NOT_DRAWN.has(f.no))?.no ?? -1;
        expect(footRow(figurineId(shoulders))).toBe(255);
    });

    it('TWW-39: needs no model for a figurine left out', () => {
        const left = [...TWW_FIGURINES_NOT_DRAWN.keys()];
        expect(left.length).toBeGreaterThan(0);
        const outputs = buildAll(galleryDisc(no => left.includes(no)));
        expect(outputs).toHaveLength(TWW_FIGURINES.length - left.length);
    });
});
