import { describe, expect, it } from 'vitest';
import { buildLooks, buildModel, buildScene, buildTextures, type FakeLook, type FakePiece, type FakePart } from '../fixtures/fake-room.js';
import type { Scenery, SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { drawnAs, square } from '../fixtures/fake-ground.js';
import { groundOf } from './ground.js';
import { drawnGround, withoutBackdrop, withoutBlack } from './look.js';
import { placer, readLooks, readScene } from './scene.js';

const RED = [200, 10, 10, 255] as const;
const CLEAR = [0, 0, 0, 0] as const;
/* facing up, as the game winds what it draws: front faces run clockwise */
const flat = (texture = 0, extra: Partial<FakePart> = {}): FakePart => ({ texture, corners: [{ at: [0, 0, 0] }, { at: [0, 0, 100] }, { at: [100, 0, 0] }], ...extra });

function scene(pieces: readonly FakePiece[], { looks = [], models = [buildModel([flat()])], shared }: { looks?: readonly FakeLook[]; models?: readonly Uint8Array[]; shared?: Uint8Array } = {}) {
    return readScene([buildScene({ pieces, models, textures: [buildTextures([RED, CLEAR])] })], shared, readLooks(buildLooks(looks)));
}

describe('REFOUR-02: a room’s pieces', () => {
    it('stand where the game puts them: sized, turned about x, y and z, then placed', () => {
        const place = placer({ size: [2, 1, 1], turn: [Math.PI / 2, 0, Math.PI / 2], at: [10, 20, 30] });
        /* (1, 0, 1) sized is (2, 0, 1); about x its z goes to -y: (2, -1, 0); about z: (1, 2, 0) */
        const [x, y, z] = place([1, 0, 1]);
        expect(x).toBeCloseTo(11);
        expect(y).toBeCloseTo(22);
        expect(z).toBeCloseTo(30);
        const [piece] = scene([{ at: [1000, 0, 0] }]).pieces;
        expect(piece?.triangles[0]?.v.map(c => [c.x, c.y, c.z])).toEqual([[100, 0, 0], [100, 0, 10], [110, 0, 0]]);
    });

    it('leave out a place in the list with no piece in it', () => {
        expect(scene([{ id: 0xff }, { id: 3 }]).pieces.map(p => p.id)).toEqual([3]);
    });

    it('take their colour and sides from their looks, and a colour of nothing is none', () => {
        const looks = [{ id: 1, colour: [40, 50, 60] as const, sides: 2 }, { id: 2 }];
        const [a, b] = scene([{ id: 1 }, { id: 2 }], { looks }).pieces;
        expect(a?.triangles[0]).toMatchObject({ cull: 0, v: [{ r: 40, g: 50, b: 60 }, {}, {}] });
        expect(b?.triangles[0]).toMatchObject({ cull: 1, v: [{ r: 255, g: 255, b: 255 }, {}, {}] });
    });

    it('that only add light aren’t drawn', () => {
        expect(scene([{ id: 1 }], { looks: [{ id: 1, blend: 1 }] }).pieces[0]?.triangles).toEqual([]);
    });

    it('are cut out by the texture their clearness comes from, and see-through by their corners', () => {
        const models = [buildModel([flat(0, { alphaTexture: 1 })]), buildModel([flat(0, { corners: [{ at: [0, 0, 0], alpha: 255 }, { at: [0, 0, 9], alpha: 20 }, { at: [9, 0, 0], alpha: 255 }] })])];
        const { pieces, textures } = scene([{ model: 0 }, { model: 1 }], { models });
        const cut = pieces[0]?.triangles[0];
        expect(cut?.transparency).toBe('cutout');
        expect([...(textures.get(cut?.texture ?? '')?.().image.pixels.subarray(0, 4) ?? [])]).toEqual([200, 10, 10, 0]);
        expect(pieces[1]?.triangles[0]?.transparency).toBe('translucent');
    });

    it('take a shared model with the shared textures', () => {
        const shared = buildScene({ pieces: [], models: [buildModel([flat()])], textures: [buildTextures([[9, 8, 7, 255]])] });
        const { pieces, textures } = scene([{ shared: true }, {}], { shared });
        const colours = pieces.map(p => textures.get(p.triangles[0]?.texture ?? '')?.().image.pixels[0]);
        expect(colours).toEqual([9, 200]);
        expect(() => scene([{ shared: true }])).toThrow(/shares none/);
    });
});

describe('how a room is seen', () => {
    const { pieces, textures } = readScene([buildScene({ pieces: [{}, { textures: 1 }], models: [buildModel([flat()])], textures: [buildTextures([RED]), buildTextures([[1, 1, 1, 255]])] })], undefined, new Map());
    const room: Scenery = { triangles: pieces.flatMap(p => p.triangles), textures };

    it('drops the black sheets, and finds its ground', () => {
        expect(room.triangles).toHaveLength(2);
        expect(withoutBlack(room).triangles).toHaveLength(1);
        expect(drawnGround(room)).toHaveLength(2);
    });
});

describe('REFOUR-02: a far backdrop', () => {
    /* ground 10 m by 10 m; a picture of 8 by 8 points laid on a sheet 60 m wide, `times` over */
    const hall = square(0, 0, 10_000, 10_000);
    const walked = groundOf(hall, drawnAs(hall), { stood: [[1000, 0, 1000]], items: [] });
    const pixels = new Uint8Array(8 * 8 * 4).fill(255);
    const textures: Scenery['textures'] = new Map(['hills', 'floor'].map(name => [name, () => ({ image: { width: 8, height: 8, pixels }, wrapS: 1, wrapT: 1 })]));
    const sheet = (y: number, times: number, extra: Partial<SceneTriangle> = {}): SceneTriangle => {
        const c = (x: number, z: number) => ({ x, y, z, u: (x / 6000) * times, v: (z / 6000) * times, r: 255, g: 255, b: 255, a: 255 });
        return { v: [c(-1000, -1000), c(-1000, 5000), c(5000, -1000)], texture: 'hills', transparency: 'opaque', cull: 1, ...extra };
    };
    const left = (...triangles: SceneTriangle[]): number => withoutBackdrop({ triangles, textures }, walked).triangles.length;

    it.each([
        ['is left out where a point of its picture fills over a metre', [sheet(-3000, 1)], 0],
        ['is left out where a point fills 42 cm', [sheet(-3000, 18)], 0],
        ['is left out standing upright too', [{ ...sheet(0, 1), v: [{ ...sheet(0, 1).v[0], z: 0 }, { ...sheet(0, 1).v[1], y: 6000, z: 0 }, { ...sheet(0, 1).v[2], z: 0 }] }], 0],
        ['isn’t one with a finer picture, 38 cm a point', [sheet(-3000, 20)], 1],
        ['isn’t one that is a single colour', [sheet(-3000, 0)], 1],
        ['is left out where it is see-through', [sheet(-3000, 1, { transparency: 'translucent' })], 0],
        ['isn’t the shadow at his feet', [sheet(10, 1, { transparency: 'translucent' })], 1],
        ['isn’t one with no picture', [sheet(-3000, 1, { texture: undefined })], 1],
        ['isn’t one he walks on, nor the rest of that floor', [sheet(0, 1), sheet(-3000, 1)], 2],
        ['is left out over a floor of another picture', [sheet(0, 1, { texture: 'floor' }), sheet(-3000, 1)], 1],
    ] as const)('%s', (_, triangles, count) => {
        expect(left(...triangles)).toBe(count);
    });
});
