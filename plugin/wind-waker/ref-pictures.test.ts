import { isValidAssetOutput } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { GX_TF } from '../gamecube/bti.js';
import { buildDisc, buildRarc, inputFile, yaz0Literal } from '../gamecube/fixtures/fake-disc.js';
import { buildJ3d } from '../gamecube/fixtures/fake-j3d.js';
import { buildDzr, lightChunks, paleEntry } from './fixtures/fake-stage.js';
import { TWW_FOES } from './guide/foes.js';
import { TWW_PEOPLE } from './guide/manual-text.js';
import { TWW_FIGURINES } from './figurines.js';
import { figurineModel } from './figurine-models.js';
import { manualSections } from './guide/manual.js';
import { enemyPictureId, refPictureId, TWW_ENEMIES_PICTURES, TWW_PEOPLE_PICTURES, type RefPicture } from './ref-pictures.js';
import { REF_PICTURE_ASSETS, twwExtractor } from './tools/assets.js';
import { STILL_HEIGHT, STILL_WIDTH } from './tools/still.js';

/* GXTevColorArg and GXTevAlphaArg numbers */
const [TEXC, ZERO, TEXA, A_ZERO, GX_TG_TEX0] = [8, 15, 4, 7, 4];
/* drawing every picture is a slow synchronous test, not a budget: room for a loaded machine */
const BUILD_ALL_TIMEOUT_MS = 60_000;

const pictures = [...Object.values(TWW_PEOPLE_PICTURES), ...Object.values(TWW_ENEMIES_PICTURES)];
const fileOf = (p: RefPicture) => `${p.arc}/${p.model}`;
const files = [...new Set(pictures.map(fileOf))];
/* a model's own red and green beside a constant blue, which the shade is read from, so a picture
 * tells which file it came from; a part left out has neither */
const BLUE = 200;
type Texel = readonly [red: number, green: number];
const texelOf = (file: string): Texel => [100 + (files.indexOf(file) % 8) * 12, 100 + Math.floor(files.indexOf(file) / 8) * 20];
const LEFT_OUT: Texel = [0, 0];
/* how far a shaded channel may land from its texel: rounding, not the 12 between two files' */
const SHADE_SLACK = 3;

/* a panel of the file's colour; and behind it, twice as wide, a bright one for each material a picture leaves out */
function statuette(file: string): Uint8Array {
    const leave = pictures.find(p => fileOf(p) === file)?.leave ?? [];
    const square = (w: number, z: number) => [[-w, 0, z], [w, 0, z], [-w, 100, z], [w, 100, z]] as const;
    const stage = { texMap: 0, texCoord: 0, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA] } as const;
    const names = ['body', ...leave];
    return buildJ3d({
        positions: names.flatMap((_, i) => square(i ? 100 : 50, i ? -10 : 0).map(p => [...p] as [number, number, number])),
        uvs: names.flatMap(() => [[0, 0], [1, 0], [0, 1], [1, 1]] as [number, number][]),
        shapes: names.map((_, i) => ({ material: i, corners: [0, 1, 2, 2, 1, 3].map(c => c + i * 4) })),
        materials: names.map((name, i) => ({ name, maps: [i ? 1 : 0], texGens: [GX_TG_TEX0], stages: [stage] })),
        /* RGBA8's 4×4 block: its texels' alpha and red, then their green and blue */
        textures: [texelOf(file), LEFT_OUT].map(([r, g]) => ({ format: GX_TF.RGBA8, width: 4, height: 4, data: [...Array.from({ length: 16 }, () => [255, r]), ...Array.from({ length: 16 }, () => [g, BLUE])].flat() })),
    });
}

const bgOnly = [0, 1, 2, 3].map(() => ({ c0: [0, 0, 0], k0: [10, 250, 10] }));
const seaDzs = buildDzr([], [], 2, {}, 0, lightChunks([paleEntry(bgOnly, { c0: [0, 0, 0], k0: [255, 255, 255] })], [0]));
function galleryDisc(change: (file: string, data: Uint8Array) => Uint8Array | undefined = (_, d) => d): ReturnType<typeof inputFile> {
    const archives = new Map<string, Map<string, Uint8Array>>();
    for (const file of files) {
        const [arc = '', model = ''] = file.split('/');
        const inArc = archives.get(arc) ?? new Map<string, Uint8Array>();
        archives.set(arc, inArc);
        const data = change(file, statuette(file));
        if (data) inArc.set(`bdl/${model}`, data);
    }
    const stage: [string, Uint8Array] = ['res/Stage/sea/Stage.arc', yaz0Literal(buildRarc('stage', new Map([['dzs/stage.dzs', seaDzs]])))];
    return inputFile('ww.iso', buildDisc('GZLE01.00', new Map([stage, ...[...archives].map(([arc, f]): [string, Uint8Array] => [`res/Object/${arc}.arc`, yaz0Literal(buildRarc(arc.toLowerCase(), f))])])));
}

const section = (id: string) => manualSections().find(s => s.id === id)?.entries ?? [];
const people = section('people');
const enemies = Object.keys(TWW_ENEMIES_PICTURES);
const drawnIds = [...people.map(e => e.icon), ...enemies.map(enemyPictureId)];

describe('Ref’s pictures of the characters and enemies', () => {
    it('TWW-62: gives every character, every boss and the enemies whose Map token is none or small a picture of its own', () => {
        expect(Object.keys(TWW_PEOPLE_PICTURES).sort()).toEqual(TWW_PEOPLE.map(p => p.id).sort());
        for (const name of enemies) expect(Object.keys(TWW_FOES), name).toContain(name);
        /* Ganondorf's still is among the characters, and his token serves here */
        for (const [name, f] of Object.entries(TWW_FOES)) if (f.boss && name !== 'Ganondorf') expect(enemies, name).toContain(name);
        expect(new Set(pictures.map(fileOf)).size).toBe(pictures.length);
        for (const e of people) expect(e.icon, e.id).toBe(refPictureId(e.id));
    });

    it('TWW-62: draws each entry from the figurine named for them', () => {
        /* Link's model is the still one of figurine 0x40; the pirates are shown by Gonzo, whom the entry names */
        const otherwise: Readonly<Record<string, string>> = { link: '', pirates: 'Gonzo' };
        const all = { ...TWW_PEOPLE_PICTURES, ...TWW_ENEMIES_PICTURES };
        for (const p of [...TWW_PEOPLE, ...enemies.map(name => ({ id: name, title: name }))]) {
            const picture = all[p.id];
            const figurine = TWW_FIGURINES.find(f => picture && fileOf({ ...figurineModel(f.no), view: picture.view }) === fileOf(picture));
            const expected = otherwise[p.id];
            const name = figurine?.name ?? '';
            if (expected !== undefined) expect(name, p.id).toBe(expected);
            else {
                expect(name, p.id).not.toBe('');
                /* "Prince Komali" for Komali; "The King of Red Lions" for "Link & the King of Red Lions" */
                const [title, called] = [p.title.toLowerCase(), name.toLowerCase()];
                expect(title.includes(called) || called.endsWith(title), `${p.title}: ${name}`).toBe(true);
            }
        }
    });

    it(
        'TWW-62: builds exactly the pictures Ref draws, each from its own model, at a size an opened entry shows sharp',
        () => {
            const disc = galleryDisc();
            const outputs = REF_PICTURE_ASSETS.flatMap(a => twwExtractor().buildAsset(a.id, [disc]));
            expect(outputs.map(o => o.id).sort()).toEqual([...drawnIds].sort());
            const purposes = REF_PICTURE_ASSETS.flatMap(a => Object.keys(a.pictures).map(() => a.purpose));
            expect([...new Set(purposes)]).toEqual(['icon', 'actor']);
            outputs.forEach((o, i) => {
                expect(isValidAssetOutput(o), o.id).toBe(true);
                if (o.kind !== 'image') throw new Error(`${o.id} is no image`);
                expect(o, o.id).toMatchObject({ purpose: purposes[i], encoding: { format: 'webp', lossless: true } });
                expect(o.width === STILL_WIDTH || o.height === STILL_HEIGHT, o.id).toBe(true);
                const picture = pictures[i];
                const [red, green] = texelOf(picture ? fileOf(picture) : '');
                let solid = 0;
                let strange = 0;
                for (let at = 0; at + 3 < o.pixels.length; at += 4) {
                    const [r = 0, g = 0, b = 1, alpha = 0] = o.pixels.subarray(at, at + 4);
                    if (alpha < 255) continue;
                    solid++;
                    if (Math.abs((r * BLUE) / b - red) > SHADE_SLACK || Math.abs((g * BLUE) / b - green) > SHADE_SLACK) strange++;
                }
                expect(solid, o.id).toBeGreaterThan(0);
                expect(strange, o.id).toBe(0);
            });
        },
        BUILD_ALL_TIMEOUT_MS,
    );

    /* their place after the maps is held by assets.test.ts, on a disc with maps */
    it('TWW-63: lists the pictures under labels that name no one', () => {
        const { assets } = twwExtractor().listAssets([galleryDisc()], 'files');
        const listed = assets.filter(a => a.id.startsWith('pictures.'));
        expect(listed).toEqual(REF_PICTURE_ASSETS.map(({ id, label }) => ({ id, label })));
        for (const { label } of listed) for (const name of [...people.map(e => e.title), ...enemies]) expect(label.toLowerCase()).not.toContain(name.toLowerCase());
    });

    it('TWW-62: refuses the asset when a model is missing, or has no part the picture leaves out', () => {
        const lost = TWW_PEOPLE_PICTURES.medli;
        const link = TWW_PEOPLE_PICTURES.link;
        if (!lost || !link) throw new Error('no picture');
        expect(() => twwExtractor().buildAsset('pictures.characters', [galleryDisc((f, d) => (f === fileOf(lost) ? undefined : d))])).toThrow(`${lost.arc}.arc has no ${lost.model}`);
        const plain = statuette(fileOf(lost));
        expect(() => twwExtractor().buildAsset('pictures.characters', [galleryDisc((f, d) => (f === fileOf(link) ? plain : d))])).toThrow(/has no material/);
    });
});
