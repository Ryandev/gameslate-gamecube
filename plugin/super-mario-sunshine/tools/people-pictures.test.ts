import fs from 'node:fs';
import { actorLabelToSlug, type InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { GX_TF } from '../../gamecube/bti.js';
import { openGcDisc } from '../../gamecube/disc.js';
import { buildJ3d, type FakeModel } from '../../gamecube/fixtures/fake-j3d.js';
import { PEOPLE } from '../guide/story.js';
import { personIcon } from '../icons.js';
import { buildPeoplePictures, PEOPLE_MODELS, personModel, type PersonModel } from './people-pictures.js';

const DISC = findLocalEnv('SUNSHINE_DISC');
/* not a budget: it reads several stages of the disc */
const TIMEOUT_MS = 120_000;

/* GXTevColorArg and GXTevAlphaArg: a stage that passes its texel through */
const TEXEL = { colorIn: [15, 15, 15, 8], alphaIn: [7, 7, 7, 4], texMap: 0, texCoord: 0 } as const;
/* one colour, RGB5A3 */
const plain = (colour: number) => ({ format: GX_TF.RGB5A3, width: 4, height: 4, data: Array.from({ length: 16 }, () => [colour >> 8, colour & 255]).flat() });
const [RED, GREEN] = [0xfc00, 0x83e0];
/** A triangle of 10 by 10 on the last of its joints, in one colour. */
const modelOf = (colour: number, joints: FakeModel['joints'] = [{}]): Uint8Array =>
    buildJ3d({
        joints,
        positions: [[0, 0, 0], [10, 0, 0], [0, 10, 0]],
        uvs: [[0, 0], [1, 0], [0, 1]],
        shapes: [{ material: 0, corners: [0, 1, 2] }],
        materials: [{ name: 'skin', stages: [TEXEL], maps: [0], texGens: [4] }],
        textures: [plain(colour)],
    });
const files = new Map([['body.bmd', modelOf(RED, [{}, { trans: [0, 50, 0] }])], ['cap.bmd', modelOf(GREEN)]]);
const person = (more: Partial<PersonModel> = {}) => personModel(files, { file: '', model: 'body', view: {}, ...more });
const cornerOf = (model: ReturnType<typeof person>, i: number): number[] => {
    const v = model.triangles[i]?.v[0];
    return v ? [v.x, v.y, v.z].map(Math.round) : [];
};
const colourOf = (model: ReturnType<typeof person>, i: number): number[] => {
    const key = model.triangles[i]?.texture;
    return key === undefined ? [] : [...model.texture(key).image.pixels.subarray(0, 3)];
};

describe('the pictures of the people', () => {
    it('SUNSHINE-55: a cap or the hair hangs from the joint the game hangs it from, in its own colours', () => {
        const capped = person({ parts: [{ model: 'cap', joint: 'joint1' }] });
        expect(capped.triangles).toHaveLength(2);
        expect([cornerOf(capped, 0), cornerOf(capped, 1)]).toEqual([[0, 0, 0], [0, 50, 0]]);
        const [body = [], cap = []] = [colourOf(capped, 0), colourOf(capped, 1)];
        expect((body[0] ?? 0) > (body[1] ?? 0)).toBe(true);
        expect((cap[1] ?? 0) > (cap[0] ?? 0)).toBe(true);
        /* his cap has the body's own picture on it */
        expect(colourOf(person({ parts: [{ model: 'cap', joint: 'joint1', borrows: [0] }] }), 1)).toEqual(body);
    });

    it('SUNSHINE-55: what the game holds upright stands', () => {
        const held = person({ held: [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0] });
        expect(held.triangles[0]?.v.map(c => [Math.round(c.x), Math.round(c.y)])).toEqual([[0, 0], [0, 10], [-10, 0]]);
    });

    it('SUNSHINE-55: refuses a joint the body hasn’t', () => {
        expect(() => person({ parts: [{ model: 'cap', joint: 'neck' }] })).toThrow(/no joint neck/);
    });

    it('SUNSHINE-55: every page of a person has a model to draw it from, and finds the picture', () => {
        expect(PEOPLE.entries.map(e => e.icon)).toEqual(PEOPLE.entries.map(e => e.id));
        expect(PEOPLE.entries.map(e => e.icon).sort()).toEqual(Object.keys(PEOPLE_MODELS).map(personIcon).sort());
    });
});

describe.skipIf(!DISC)('the player’s own disc', () => {
    it('SUNSHINE-55: gives each person’s picture, for the page and for a mark on the Map', { timeout: TIMEOUT_MS }, () => {
        const fd = fs.openSync(DISC ?? '', 'r');
        const image: InputFile = { name: 'mine.iso', size: fs.fstatSync(fd).size, read: (offset, length) => {
            const out = new Uint8Array(length);
            return out.subarray(0, fs.readSync(fd, out, 0, length, offset));
        } };
        const made = buildPeoplePictures(openGcDisc(image)).flatMap(o => (o.kind === 'image' ? [o] : []));
        expect(made.filter(o => o.purpose === 'icon').map(o => o.id).sort()).toEqual(Object.keys(PEOPLE_MODELS).map(personIcon).sort());
        const actors = new Set(made.filter(o => o.purpose === 'actor').map(o => o.id));
        for (const label of ['Peach', 'Toadsworth', 'Raccoon', 'Il Piantissimo']) expect(actors).toContain(actorLabelToSlug(label));
        for (const o of made) expect(o.pixels.filter((v, i) => i % 4 === 3 && v > 200).length / (o.width * o.height), o.id).toBeGreaterThan(0.1);
    });
});
