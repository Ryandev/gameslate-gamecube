import { describe, expect, it } from 'vitest';
import { buildJ3d, type FakeMaterial, type FakeModel } from '../../gamecube/fixtures/fake-j3d.js';
import { GX_TF } from '../../gamecube/bti.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import type { BgLight } from './dzx.js';
import { inBand, joinScenery, placeVertex, roomScenery, shownNormal, type SceneTriangle } from './scenery.js';

/* GXTevColorArg and GXTevAlphaArg numbers */
const C = { CPREV: 0, C0: 2, C2: 6, TEXC: 8, RASC: 10, KONST: 14, ZERO: 15 } as const;
const A = { APREV: 0, TEXA: 4, RASA: 5, KONST: 6, ZERO: 7 } as const;
const GX_TG_TEX0 = 4;

const v = (x: number, y: number, z: number, extra: Partial<ModelVertex> = {}): ModelVertex => ({ x, y, z, u: 0, v: 0, r: 255, g: 255, b: 255, a: 255, ...extra });
const tri = (a: ModelVertex, b: ModelVertex, c: ModelVertex, cull = 2): SceneTriangle => ({ v: [a, b, c], texture: undefined, transparency: 'opaque', cull });

/* The game's room floors: C2 = lerp(C0, K0, ras); the texture times C2 */
const floor: FakeMaterial = {
    name: 'floor',
    maps: [0],
    texGens: [GX_TG_TEX0],
    stages: [
        { colorIn: [C.C0, C.KONST, C.RASC, C.ZERO], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.KONST], reg: 3 },
        { texMap: 0, texCoord: 0, colorIn: [C.TEXC, C.ZERO, C.ZERO, C.ZERO], alphaIn: [A.TEXA, A.ZERO, A.ZERO, A.ZERO] },
        { colorIn: [C.ZERO, C.CPREV, C.C2, C.ZERO], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.APREV] },
    ],
};
const backdrop: FakeMaterial = { name: 'backdrop', stages: [{ colorIn: [C.ZERO, C.ZERO, C.ZERO, C.RASC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.RASA] }] };

/* a 10 × 10 square, up-facing as GX winds a front face ((c − a) × (b − a) up) */
const room = (material: number, y = 0): Pick<FakeModel, 'positions' | 'shapes' | 'colours' | 'uvs'> => ({
    positions: [[0, y, 0], [10, y, 0], [0, y, 10], [10, y, 10]],
    colours: [[51, 51, 51, 255], [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255]],
    uvs: [[0, 0], [1, 0], [0, 1], [1, 1]],
    shapes: [{ material, corners: [0, 1, 2, 2, 1, 3] }],
});
const white = { format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => 255) };
const light: BgLight[] = [0, 1, 2, 3].map(i => ({ c0: [0, 0, 0], k0: [200, 100 + i, 50] }));

describe('placeVertex', () => {
    it('turns a vertex about the vertical by the room’s angle, then moves it', () => {
        const p = placeVertex(v(10, 5, 0), { x: 100, z: 200, angle: 0x4000 });
        expect(p.x).toBeCloseTo(100);
        expect(p.y).toBe(5);
        expect(p.z).toBeCloseTo(190);
        expect(placeVertex(v(1, 2, 3), undefined)).toEqual(v(1, 2, 3));
    });
});

describe('shownNormal and inBand', () => {
    it('faces up for a front face wound as GX winds it, down when it culls its front, and up for both sides', () => {
        const up = [v(0, 0, 0), v(10, 0, 0), v(0, 0, 10)] as const;
        expect(shownNormal(tri(...up))?.y).toBeCloseTo(1);
        expect(shownNormal(tri(...up, 1))?.y).toBeCloseTo(-1);
        expect(shownNormal(tri(up[0], up[2], up[1], 0))?.y).toBeCloseTo(1);
        expect(shownNormal(tri(v(0, 0, 0), v(1, 0, 0), v(2, 0, 0)))).toBeUndefined();
    });

    it('takes a triangle reaching into the band, from its bottom up to under its top', () => {
        const t = tri(v(0, 100, 0), v(1, 200, 0), v(0, 150, 1));
        expect(inBand(t, [200, 300])).toBe(true);
        expect(inBand(t, [201, 300])).toBe(false);
        expect(inBand(t, [0, 100])).toBe(false);
        expect(inBand(t, undefined)).toBe(true);
    });
});

describe('roomScenery', () => {
    const files = (models: Record<string, FakeModel>) => new Map(Object.entries(models).map(([k, m]) => [k, buildJ3d(m)]));

    it("TWW-28: lights each surface with the room's palette: the texture baked at full light, each corner the share its colour lets through", () => {
        const scenery = roomScenery('st.0', files({ 'bdl/model.bdl': { ...room(0), materials: [floor], textures: [white] } }), undefined, light);
        expect(scenery.triangles).toHaveLength(2);
        const t = scenery.triangles[0];
        expect(t?.texture).toBe('st.0/model/0');
        /* K0 of the first model's palette */
        const baked = scenery.textures.get('st.0/model/0')?.();
        expect([...(baked?.image.pixels.subarray(0, 4) ?? [])]).toEqual([200, 100, 50, 255]);
        expect(t?.v.map(c => c.r)).toEqual([51, 255, 255]);
    });

    it('lights model2 with the third palette, places the room, and gives an untextured surface its colour', () => {
        const scenery = roomScenery('st.1', files({ 'bdl/model2.bdl': { ...room(0), materials: [{ ...floor, maps: [], texGens: [] }] } }), { x: 1000, z: 0, angle: 0 }, light);
        const t = scenery.triangles[0];
        expect(t?.texture).toBeUndefined();
        expect(t?.v[1].g).toBe(102);
        expect(t?.v[0].x).toBe(1000);
    });

    it("leaves out model3's effects, model1's untextured solids, culled-away faces and see-through faces with no alpha", () => {
        const scenery = roomScenery(
            'st.2',
            files({
                'bdl/model1.bdl': { ...room(0), materials: [backdrop] },
                'bdl/model3.bdl': { ...room(0), materials: [floor], textures: [white] },
                'bmd/model.bmd': { ...room(0), colours: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], materials: [{ ...backdrop, translucent: true }] },
                'bdl/model2.bdl': { ...room(0), materials: [{ ...floor, cull: 3 }], textures: [white] },
            }),
            undefined,
            light,
        );
        expect(scenery.triangles).toEqual([]);
    });

    it("takes a model's .bmd over its .bdl, and joins rooms' scenery", () => {
        const a = roomScenery('a', files({ 'bmd/model.bmd': { ...room(0, 5), materials: [floor], textures: [white] }, 'bdl/model.bdl': { ...room(0), materials: [floor], textures: [white] } }), undefined, light);
        expect(a.triangles.every(t => t.v.every(c => c.y === 5))).toBe(true);
        const b = roomScenery('b', files({ 'bdl/model.bdl': { ...room(0), materials: [floor], textures: [white] } }), undefined, light);
        const joined = joinScenery([a, b]);
        expect(joined.triangles).toHaveLength(4);
        expect([...joined.textures.keys()]).toEqual(['a/model/0', 'b/model/0']);
    });

    it('refuses a model with no palette for it', () => {
        expect(() => roomScenery('st', files({ 'bdl/model.bdl': { ...room(0), materials: [floor], textures: [white] } }), undefined, [])).toThrow(/no light palette for its model/);
    });
});
