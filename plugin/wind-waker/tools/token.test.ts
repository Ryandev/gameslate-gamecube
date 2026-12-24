import { describe, expect, it } from 'vitest';
import { GX_TF } from '../../gamecube/bti.js';
import { buildJ3d, type FakeMaterial, type FakeModel } from '../../gamecube/fixtures/fake-j3d.js';
import { readJ3d } from '../../gamecube/j3d.js';
import type { Rgba } from '../../gamecube/tev.js';
import { meanTexel } from './scenery.js';
import { actorModel, cornerShades, litEnd, projector, renderToken, TOKEN_SIDE, tokenFrame, withoutPointLight } from './token.js';

/* GXTevColorArg and GXTevAlphaArg numbers, and GXTevKColorSel's K0 and K1 */
const C = { CPREV: 0, C0: 2, TEXC: 8, KONST: 14, ZERO: 15 } as const;
const A = { APREV: 0, TEXA: 4, ZERO: 7 } as const;
const K0 = 12;
const K1 = 13;
const GX_TG_TEX0 = 4;
const GX_TG_COLOR0 = 19;
const GX_CULL_ALL = 3;

/* TEV colour 3 as a model file has it: its alpha is no stage count, which the game writes as it loads one (setToonTex) */
const FILE_COLOURS: Rgba[] = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];

/*
 * An actor's toon material as The Wind Waker's actors have it: the ramp (map 1, looked up at a
 * coordinate made from the lit colour) mixes C0 (shade) and K0 (light); the main texture (map 0)
 * times that; then K1 through the ramp again, the point light's stage, always the last.
 */
const toonStages: FakeMaterial['stages'] = [
    { texMap: 1, texCoord: 1, colorIn: [C.C0, C.KONST, C.TEXC, C.ZERO], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.ZERO], kColorSel: K0 },
    { texMap: 0, texCoord: 0, colorIn: [C.ZERO, C.TEXC, C.CPREV, C.ZERO], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.TEXA] },
    { texMap: 1, texCoord: 1, colorIn: [C.ZERO, C.KONST, C.TEXC, C.CPREV], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.APREV], kColorSel: K1 },
];
const toon: FakeMaterial = {
    name: 'body',
    maps: [0, 1],
    texGens: [GX_TG_TEX0, GX_TG_COLOR0],
    konst: [[255, 255, 255, 255], [0, 200, 0, 255]],
    tevColours: FILE_COLOURS,
    stages: toonStages,
};
const grey = (v: number) => ({ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => v) });
/* a ramp dark but for one texel at half light, its lit end: read anywhere else, or as white, it shows */
const ramp = { format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, (_, i) => (i === 7 ? 128 : 0)) };

/* a square facing the viewer, w wide and h tall, its foot at y 0, z towards the viewer */
const square = (w: number, h: number, z = 0): FakeModel['positions'] => [[-w / 2, 0, z], [w / 2, 0, z], [-w / 2, h, z], [w / 2, h, z]];
const figure = (w: number, h: number, material: FakeMaterial = toon): FakeModel => ({
    positions: square(w, h),
    uvs: [[0, 0], [1, 0], [0, 1], [1, 1]],
    shapes: [{ material: 0, corners: [0, 1, 2, 2, 1, 3] }],
    materials: [material],
    textures: [grey(255), ramp],
});
const project = projector();
const light = { c0: [0, 0, 0] as const, k0: [200, 100, 50] as const };
const EMPTY = { pixels: new Uint8Array() };
const pixel = (img: { pixels: Uint8Array } | undefined, x: number, y: number) => [...(img ?? EMPTY).pixels.subarray((y * TOKEN_SIDE + x) * 4, (y * TOKEN_SIDE + x) * 4 + 4)];
const token = (m: FakeModel) => renderToken(actorModel(readJ3d(buildJ3d(m)), light));
const stagesLeft = (m: Partial<FakeMaterial>) => {
    const mat = readJ3d(buildJ3d(figure(10, 10, { ...toon, ...m }))).materials[0];
    if (!mat) throw new Error('no material');
    return withoutPointLight(mat.tev).stages.length;
};
/* the face shade's bounds (the OoT tokens'): what a lit colour may come out as */
const SHADE = [0.72, 1.12] as const;

describe('the actor tokens', () => {
    it("TWW-31: draws the model lit as the game lights an actor: its texture times the palette's K0 through the ramp's lit end, the point light's stage cut", () => {
        const [r = 0, g = 0, b = 0, a] = pixel(token(figure(100, 100)), TOKEN_SIDE / 2, TOKEN_SIDE / 2);
        expect(a).toBe(255);
        /* K0's 200:100:50, no green from K1 */
        expect(r / g).toBeCloseTo(2, 1);
        expect(g / b).toBeCloseTo(2, 1);
        /* at the ramp's lit end, half: about 100 (200 if read as white, 0 if read anywhere else) */
        expect(r).toBeGreaterThanOrEqual(Math.floor(100 * SHADE[0]));
        expect(r).toBeLessThanOrEqual(Math.ceil(101 * SHADE[1]));
    });

    it.each([
        ["the last stage, taking K1, whatever the file's TEV colour 3 says", {}, 2],
        ['nothing when the last stage takes no K1, though one before it does', { stages: [...toonStages, ...toonStages.slice(1, 2)] }, 4],
    ] as const)('TWW-31: cuts %s', (_, m, left) => {
        expect(stagesLeft(m)).toBe(left);
    });

    it("reads a ramp's lit end, its brightest texel", () => {
        const img = { width: 3, height: 1, pixels: new Uint8Array([10, 10, 10, 255, 90, 80, 70, 200, 20, 20, 20, 255]) };
        expect([...litEnd(img).pixels]).toEqual([90, 80, 70, 200]);
    });

    it('TWW-31: reads a sheen, looked up by which way the surface faces, as its mean texel and not as a picture on it', () => {
        expect([...meanTexel({ width: 2, height: 1, pixels: new Uint8Array([10, 20, 30, 255, 30, 40, 50, 255]) }).pixels]).toEqual([20, 30, 40, 255]);
        /* map 1 here a sheen, white in its left half and black in its right, at a coordinate made from the normal */
        const half = { format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, (_, i) => (i % 8 < 4 ? 255 : 0)) };
        const GX_TG_NRM = 1;
        const sheen: FakeMaterial = {
            name: 'shiny',
            maps: [0, 1],
            texGens: [GX_TG_TEX0, GX_TG_NRM],
            stages: [
                { texMap: 0, texCoord: 0, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.TEXA] },
                { texMap: 1, texCoord: 1, colorIn: [C.CPREV, C.ZERO, C.ZERO, C.TEXC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.APREV] },
            ],
        };
        const sides = (m: FakeMaterial) => {
            const img = token({ ...figure(100, 100, m), textures: [grey(20), half] });
            const [left, right] = [pixel(img, 30, TOKEN_SIDE / 2), pixel(img, 98, TOKEN_SIDE / 2)];
            expect(left[3]).toBe(255);
            expect(left).toEqual(right);
            return left[0] ?? 0;
        };
        const over = sides(sheen);
        const [base, shine] = sheen.stages;
        if (!base || !shine) throw new Error('no stages');
        /* the sheen's stage before the texture's: the same surface, still textured */
        const under = sides({ ...sheen, stages: [{ ...shine, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.ZERO] }, { ...base, colorIn: [C.CPREV, C.ZERO, C.ZERO, C.TEXC] }] });
        expect(under).toBe(over);
        /* the sheen alone: its mean, 128 of 255, not white */
        const alone = sides({ ...sheen, stages: [{ ...shine, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.TEXA] }] });
        expect(alone).toBeGreaterThanOrEqual(Math.floor(127 * SHADE[0]));
        expect(alone).toBeLessThanOrEqual(Math.ceil(128 * SHADE[1]));
    });

    it('TWW-31: shades a corner by the faces that curve through it, and keeps an edge sharp', () => {
        /* two faces sharing the edge at x 0, the second leaning back by this much */
        const fold = (back: number) => cornerShades([[[-10, 0, 0], [0, 0, 0], [0, 10, 0]], [[0, 0, 0], [10, 0, -back], [0, 10, 0]]]);
        const [flat, bent] = fold(10);
        expect(flat?.[1]).toBeCloseTo(bent?.[0] ?? 0);
        expect(flat?.[1]).toBeLessThan(flat?.[0] ?? 0);
        expect(bent?.[0]).toBeGreaterThan(bent?.[1] ?? 0);
        const [front, side] = fold(100);
        expect(front?.[1]).toBe(front?.[0]);
        expect(side?.[0]).toBe(side?.[1]);
        expect(side?.[0]).toBeLessThan(front?.[0] ?? 0);
    });

    it('frames the model to its bounds, a tall figure from the shoulders up, and refuses one flat on the view', () => {
        const wide = tokenFrame([project({ x: -50, y: 0, z: 0 }), project({ x: 50, y: 40, z: 0 })]);
        expect(wide.scale * 100 * Math.cos((24 * Math.PI) / 180)).toBeCloseTo(TOKEN_SIDE - 16, 0);
        const tall = tokenFrame([[-10, 0, 0], [10, 100, 0]]);
        /* 20 across, so the top 25 of its 100 */
        expect(tall.midY).toBeCloseTo(100 - 12.5);
        expect(tall.scale).toBeCloseTo((TOKEN_SIDE - 16) / 25);
        expect(() => tokenFrame([[0, 0, 0], [0, 10, 0]])).toThrow(/spans 0 by 10/);
    });

    it('draws a tall figure with its head in the square and its feet cut off', () => {
        const img = token(figure(20, 200));
        expect(pixel(img, TOKEN_SIDE / 2, 0)[3]).toBe(0);
        expect(pixel(img, TOKEN_SIDE / 2, TOKEN_SIDE - 1)[3]).toBe(255);
    });

    it('draws a tall figure framed whole head to foot, inside the square', () => {
        const img = renderToken(actorModel(readJ3d(buildJ3d(figure(20, 200))), light), 'whole');
        const rows = Array.from({ length: TOKEN_SIDE }, (_, y) => pixel(img, TOKEN_SIDE / 2, y)[3]);
        /* its top and foot both drawn, the 8 pixels' padding clear above and below (a pixel drawn
         * when its centre is inside) */
        expect(rows.slice(0, 8)).not.toContain(255);
        expect(rows.slice(TOKEN_SIDE - 8)).not.toContain(255);
        expect(rows.indexOf(255)).toBeLessThanOrEqual(9);
        expect(rows.lastIndexOf(255)).toBeGreaterThanOrEqual(TOKEN_SIDE - 10);
        expect(tokenFrame([[-10, 0, 0], [10, 100, 0]], 'whole').midY).toBeCloseTo(50);
    });

    it('draws the nearer of two surfaces over the further, whichever comes first', () => {
        const plain = (map: number): FakeMaterial => ({ name: `m${map}`, maps: [map], texGens: [GX_TG_TEX0], stages: [{ texMap: 0, texCoord: 0, colorIn: [C.ZERO, C.ZERO, C.ZERO, C.TEXC], alphaIn: [A.ZERO, A.ZERO, A.ZERO, A.TEXA] }] });
        /* a small dark square in front, drawn first, of a big light one */
        const img = token({
            positions: [...square(40, 40, 50), ...square(100, 100, 0)],
            uvs: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 0], [1, 0], [0, 1], [1, 1]],
            shapes: [
                { material: 0, corners: [0, 1, 2, 2, 1, 3] },
                { material: 1, corners: [4, 5, 6, 6, 5, 7] },
            ],
            materials: [plain(0), plain(1)],
            textures: [grey(60), grey(250)],
        });
        const behind = pixel(img, TOKEN_SIDE / 2, 16);
        expect(behind[0]).toBeGreaterThanOrEqual(Math.floor(250 * SHADE[0]));
        /* the near square, 50 towards the viewer, lands left of the middle in this view */
        const inFront = pixel(img, TOKEN_SIDE / 2 - 22, Math.round(TOKEN_SIDE / 2 + 30));
        expect(inFront[0]).toBeLessThanOrEqual(Math.ceil(60 * SHADE[1]));
    });

    it('draws nothing of a surface the game never draws, or of one wholly see-through', () => {
        expect(token(figure(10, 10, { ...toon, cull: GX_CULL_ALL }))).toBeUndefined();
        expect(token({ ...figure(10, 10, { ...toon, translucent: true }), textures: [grey(0), ramp] })).toBeUndefined();
        expect(renderToken({ triangles: [], texture: () => { throw new Error('none'); } })).toBeUndefined();
    });
});
