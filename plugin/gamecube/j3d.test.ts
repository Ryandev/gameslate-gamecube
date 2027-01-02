import { describe, expect, it } from 'vitest';
import { buildJ3d, PRIMITIVE_STRIP, type FakeMaterial, type FakeModel } from './fixtures/fake-j3d.js';
import { GX_TF } from './bti.js';
import { jointMatrix, multiply, readJ3d } from './j3d.js';

/* GXTevColorArg numbers */
const TEXC = 8;
const RASC = 10;
const ZERO = 15;
const TEXA = 4;
const A_ZERO = 7;
const GX_TG_TEX0 = 4;
const GX_ALWAYS = 7;
const GX_TG_NRM = 1;
const GX_TG_COLOR0 = 19;

const textured: FakeMaterial = {
    name: 'floor',
    stages: [{ texMap: 0, texCoord: 0, colorIn: [ZERO, TEXC, RASC, ZERO], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA] }],
    maps: [0],
    texGens: [GX_TG_TEX0],
};

const triangle: FakeModel = {
    positions: [[0, 0, 0], [0, 0, 10], [10, 0, 0]],
    colours: [[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 128]],
    uvs: [[0, 0], [0, 1], [1, 0]],
    shapes: [{ material: 0, corners: [0, 1, 2] }],
    materials: [textured],
    textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, (_, i) => i * 8), wrapS: 0, wrapT: 2 }],
};

describe('readJ3d', () => {
    it('reads a shape as world-space triangles, each corner with its colour and coordinates', () => {
        const model = readJ3d(buildJ3d(triangle));
        expect(model.triangles).toHaveLength(1);
        const [a, b, c] = model.triangles[0]?.v ?? [];
        expect([a?.x, a?.z, b?.z, c?.x]).toEqual([0, 0, 10, 10]);
        expect([b?.r, b?.g, b?.b, b?.a]).toEqual([0, 255, 0, 255]);
        expect([c?.u, c?.v]).toEqual([1, 0]);
        expect(model.triangles[0]?.material).toBe(0);
    });

    it("moves a shape by its joint's matrix", () => {
        const model = readJ3d(buildJ3d({ ...triangle, joints: [{ trans: [100, 5, -50], rot: [0, 0x4000, 0] }] }));
        const [, b] = model.triangles[0]?.v ?? [];
        /* (0, 0, 10) turned a quarter about y, then moved */
        expect(b?.x).toBeCloseTo(110);
        expect(b?.y).toBeCloseTo(5);
        expect(b?.z).toBeCloseTo(-50);
    });

    it("moves a shape on a child joint by its own matrix, then its parent's", () => {
        const model = readJ3d(buildJ3d({ ...triangle, joints: [{ trans: [100, 0, 0] }, { rot: [0, 0x4000, 0] }], shapes: [{ material: 0, joint: 1, corners: [0, 1, 2] }] }));
        const [, b] = model.triangles[0]?.v ?? [];
        /* (0, 0, 10) turned by the child, then moved by the parent; the other order lands at (10, 0, -100) */
        expect([b?.x, b?.y, b?.z].map(n => Math.round(n ?? NaN))).toEqual([110, 0, 0]);
    });

    it('names its joints, and says which one each triangle hangs from', () => {
        const model = readJ3d(buildJ3d({ ...triangle, joints: [{}, { trans: [5, 0, 0] }], shapes: [{ material: 0, joint: 1, corners: [0, 1, 2] }] }));
        expect(model.joints).toEqual(['joint0', 'joint1']);
        expect(model.triangles.map(t => t.joint)).toEqual([1]);
    });

    it('splits a strip into triangles', () => {
        const model = readJ3d(buildJ3d({ ...triangle, positions: [...triangle.positions, [10, 0, 10]], colours: undefined, uvs: undefined, materials: [{ ...textured, maps: [], texGens: [] }], shapes: [{ material: 0, primitive: PRIMITIVE_STRIP, corners: [0, 1, 2, 3] }] }));
        expect(model.triangles.map(t => t.v.map(v => v.x + v.z))).toEqual([[0, 10, 10], [10, 10, 20]]);
    });

    it("takes a material's own colour over the vertex's when its channel says so", () => {
        const model = readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, matColour: [9, 8, 7, 6] }] }));
        expect(model.triangles[0]?.v.map(v => [v.r, v.g, v.b, v.a])).toEqual([[9, 8, 7, 6], [9, 8, 7, 6], [9, 8, 7, 6]]);
    });

    it('decodes a texture on first use, with its wrap modes', () => {
        const model = readJ3d(buildJ3d(triangle));
        const tex = model.texture(0);
        expect([tex.image.width, tex.image.height, tex.wrapS, tex.wrapT]).toEqual([8, 4, 0, 2]);
        expect([...tex.image.pixels.subarray(4, 8)]).toEqual([8, 8, 8, 8]);
        expect(model.texture(0)).toBe(tex);
        expect(() => model.texture(1)).toThrow(/no texture 1/);
    });

    it('wears a table of materials: those of its own names, and all its pictures', () => {
        const grey = (name: string, value: number, cull: number) => buildJ3d({ ...triangle, materials: [{ ...textured, name, cull }], textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => value) }] });
        const worn = (table: Uint8Array) => { const m = readJ3d(grey('floor', 255, 0), undefined, table); return [m.materials[0]?.cull, m.texture(0).image.pixels[0]]; };
        expect(worn(grey('floor', 90, 2))).toEqual([2, 90]);
        expect(worn(grey('wall', 90, 2))).toEqual([0, 90]);
    });

    it('wears a table that holds pictures alone, and counts a block more than it has', () => {
        const whole = buildJ3d({ ...triangle, textures: [{ format: GX_TF.I8, width: 8, height: 4, data: Array.from({ length: 32 }, () => 90) }] });
        const at = new TextDecoder('latin1').decode(whole).indexOf('TEX1');
        const size = new DataView(whole.buffer).getUint32(at + 4);
        const table = new Uint8Array([...whole.subarray(0, 32), ...whole.subarray(at, at + size)]);
        new DataView(table.buffer).setUint32(0xc, 2);
        expect(readJ3d(buildJ3d(triangle), undefined, table).texture(0).image.pixels[0]).toBe(90);
        /* a model that counts one more is still refused */
        expect(() => readJ3d(table)).toThrow(/runs off the end/);
    });

    it('refuses a file that is not a J3D model', () => {
        expect(() => readJ3d(new Uint8Array(64))).toThrow(/not a J3D model/);
    });
});

describe('materials', () => {
    const read = (m: Partial<FakeMaterial>) => readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, ...m }] })).materials[0];

    it("shows the texture of the first stage whose colour takes the texel, at that stage's vertex coordinates", () => {
        const mat = read({
            maps: [0, 0],
            texGens: [GX_TG_TEX0 + 1, GX_TG_TEX0],
            stages: [
                { texMap: 0, texCoord: 0, colorIn: [ZERO, ZERO, ZERO, ZERO], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA] },
                { texMap: 1, texCoord: 1, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, A_ZERO] },
            ],
        });
        expect(mat?.main).toEqual({ texture: 0, texCoord: 0 });
        expect(mat?.tev.stages.map(s => s.texMap)).toEqual([0, 1]);
    });

    it('shows no texture when its coordinates are generated, not the vertex’s', () => {
        expect(read({ texGens: [GX_TG_NRM] })?.main).toBeUndefined();
        expect(read({ maps: [], stages: [{ colorIn: [ZERO, ZERO, ZERO, RASC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, A_ZERO] }] })?.main).toBeUndefined();
    });

    it("passes over an actor's toon ramp for the next stage, and names the ramp", () => {
        /* stage 0 reads map 1 by the lit colour (an actor's toon ramp), stage 1 map 0 at the vertex's
         * coordinate, stage 2 map 2 by the normal (an environment map) */
        const mat = read({
            maps: [0, 0, 0],
            texGens: [GX_TG_TEX0, GX_TG_COLOR0, GX_TG_NRM],
            stages: [
                { texMap: 1, texCoord: 1, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, A_ZERO] },
                { texMap: 0, texCoord: 0, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, TEXA] },
                { texMap: 2, texCoord: 2, colorIn: [ZERO, ZERO, ZERO, TEXC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, A_ZERO] },
            ],
        });
        expect(mat?.main).toEqual({ texture: 0, texCoord: 0 });
        expect(mat?.toonMaps).toEqual(new Set([1]));
        expect(mat?.sheenMaps).toEqual(new Set([2]));
    });

    it('tells opaque, alpha-tested and blended materials apart, and reads the culling', () => {
        expect(read({})?.transparency).toBe('opaque');
        expect(read({ cutout: true })?.transparency).toBe('cutout');
        expect(read({ cutout: GX_ALWAYS })?.transparency).toBe('opaque');
        /* GX_GREATER or GX_ALWAYS passes every texel; GX_GREATER and GX_ALWAYS doesn't */
        expect(read({ cutout: 4, alphaOp: 1, alphaComp1: GX_ALWAYS })?.transparency).toBe('opaque');
        expect(read({ cutout: 4, alphaOp: 0, alphaComp1: GX_ALWAYS })?.transparency).toBe('cutout');
        expect(read({ translucent: true })?.transparency).toBe('translucent');
        expect(read({ translucent: 'mode' })?.transparency).toBe('translucent');
        expect(read({ translucent: 'blend' })?.transparency).toBe('translucent');
        expect(read({ cull: 0 })?.cull).toBe(0);
        expect(read({})?.name).toBe('floor');
    });

    it('reads each half of a stage from its own bytes', () => {
        const stage = textured.stages[0];
        if (!stage) throw new Error('no stage');
        const [s] = read({ stages: [{ ...stage, op: 1, reg: 2, alphaOp: 0, alphaReg: 3, bias: 1, scale: 2 }] })?.tev.stages ?? [];
        expect(s && [s.colorOp, s.colorReg, s.colorBias, s.colorScale, s.alphaOp, s.alphaReg, s.alphaBias, s.alphaScale]).toEqual([1, 2, 1, 2, 0, 3, 1, 2]);
    });

    it('takes J3D’s defaults for registers and constants the material leaves unset', () => {
        const [mat] = readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, unsetColours: true }] })).materials;
        expect(mat?.tev.registers[1]).toEqual([0, 0, 0, 0]);
        expect(mat?.tev.konst[1]).toEqual([255, 255, 255, 255]);
    });

    it("takes J3D's material colour, white, for a material with no channel or colour entry", () => {
        const model = readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, unsetChannels: true }] }));
        expect(model.materials[0]?.colour).toEqual([255, 255, 255, 255]);
        expect(model.materials[0]?.alpha).toBe(255);
        expect(model.triangles[0]?.v[0].r).toBe(255);
    });

    it("takes alpha from its own channel: the vertex's colour with the register's alpha, and the reverse", () => {
        const regAlpha = readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, alphaChannel: 'register', matColour: undefined }] }));
        expect(regAlpha.materials[0]?.colour).toBe('vertex');
        expect(regAlpha.materials[0]?.alpha).toBe(255);
        const regColour = readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, alphaChannel: 'vertex', matColour: [10, 20, 30, 40] }] }));
        expect(regColour.materials[0]?.colour).toEqual([10, 20, 30, 40]);
        expect(regColour.materials[0]?.alpha).toBe('vertex');
    });

    it('tells a stage that takes the highlight: the second channel, where lights fall on it', () => {
        const stage = { colorIn: [ZERO, ZERO, ZERO, RASC], alphaIn: [A_ZERO, A_ZERO, A_ZERO, A_ZERO] } as const;
        const told = (m: Partial<FakeMaterial>) => read({ stages: [stage, { ...stage, channel: 5 }], ...m })?.tev.stages.map(s => s.isHighlight);
        expect(told({ second: 'lit' })).toEqual([undefined, true]);
        expect(told({ second: 'unlit' })).toEqual([undefined, undefined]);
        expect(told({})).toEqual([undefined, undefined]);
    });

    it('reads the TEV registers and constants the material loads', () => {
        const mat = read({ tevColours: [[1, 2, 3, 4], [-5, 6, 7, 8]], konst: [[9, 10, 11, 12]] });
        expect(mat?.tev.registers.slice(0, 2)).toEqual([[1, 2, 3, 4], [-5, 6, 7, 8]]);
        expect(mat?.tev.konst[0]).toEqual([9, 10, 11, 12]);
    });
});

describe('what the reader refuses', () => {
    it('refuses a TEV stage it cannot evaluate: a compare operation, a compare bias, a register past PREV', () => {
        const stage = textured.stages[0];
        if (!stage) throw new Error('no stage');
        for (const odd of [{ op: 5 }, { reg: 4 }]) {
            expect(() => readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, stages: [{ ...stage, ...odd }] }] }))).toThrow(/TEV stage 0: (operation 5|register 4)/);
        }
        expect(() => readJ3d(buildJ3d({ ...triangle, materials: [{ ...textured, stages: [{ ...stage, colorIn: [16, 15, 15, 15] }] }] }))).toThrow(/colour input 16/);
    });

    it('refuses a material showing texture coordinates its shape does not send', () => {
        expect(() => readJ3d(buildJ3d({ ...triangle, uvs: undefined }))).toThrow(/texture coordinates 0, which the shape doesn't send/);
    });
});

describe('jointMatrix', () => {
    it('scales, then turns, then moves', () => {
        const m = jointMatrix([2, 1, 1], [0, 0, 0x4000], [1, 2, 3]);
        /* (1, 0, 0) scaled to (2, 0, 0), a quarter about z to (0, 2, 0), then moved */
        const p = multiply(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
        expect((p[0] ?? NaN) + (p[3] ?? NaN)).toBeCloseTo(1);
        expect((p[4] ?? NaN) + (p[7] ?? NaN)).toBeCloseTo(4);
    });
});
