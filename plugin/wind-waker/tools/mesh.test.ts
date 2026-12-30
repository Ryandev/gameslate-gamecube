import { meshProblem } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import { buildMesh, shrink } from './mesh.js';
import type { LayerFrame } from './render.js';
import type { SceneTriangle, Scenery } from './scenery.js';

const frame: LayerFrame = { affine: [1, 0, 0, 0, 1, 0], viewBox: [1000, 950] };
const VERTEX_BYTES = 36;
const HEADER_BYTES = 32;

const corner = (x: number, y: number, z: number, a = 255): ModelVertex => ({ x, y, z, u: x / 10, v: z / 10, r: 255, g: 128, b: 0, a });
const tri = (y: number, extra: Partial<SceneTriangle> = {}, a = 255): SceneTriangle => ({
    v: [corner(0, y, 0, a), corner(10, y, 0, a), corner(0, y, 10, a)],
    texture: undefined,
    transparency: 'opaque',
    cull: 2,
    ...extra,
});
const red: TimgTexture = { image: { width: 4, height: 4, pixels: new Uint8Array(64).fill(200) }, wrapS: 0, wrapT: 2 };
const scene = (triangles: SceneTriangle[]): Scenery => ({ triangles, textures: new Map([['red', () => red]]) });

/** A vertex's fields as GS3D lays them out. */
function vertex(mesh: Uint8Array, i: number) {
    const view = new DataView(mesh.buffer, mesh.byteOffset);
    const at = HEADER_BYTES + i * VERTEX_BYTES;
    return {
        pos: [0, 1, 2].map(k => view.getFloat32(at + k * 4, true)),
        st: [3, 4].map(k => view.getFloat32(at + k * 4, true)),
        rect: [0, 1, 2, 3].map(k => view.getUint16(at + 20 + k * 2, true)),
        rgba: [...mesh.subarray(at + 28, at + 32)],
        wrap: [...mesh.subarray(at + 32, at + 34)],
    };
}

describe('buildMesh', () => {
    it('TWW-29: writes a GS3D mesh the core accepts, opaque vertices first, and an atlas holding each texture once', () => {
        const built = buildMesh(scene([tri(0, { texture: 'red' }), tri(5, { texture: 'red', transparency: 'translucent' }, 20), tri(1)]), frame, () => red);
        if (!built) throw new Error('no mesh');
        expect(meshProblem(built.mesh)).toBeNull();
        const view = new DataView(built.mesh.buffer);
        expect([view.getUint32(8, true), view.getUint32(12, true)]).toEqual([6, 3]);
        const first = vertex(built.mesh, 0);
        expect(first.pos).toEqual([0, 0, 0]);
        /* GX clamp and mirror to the shader's clamp (2) and mirror (1) */
        expect(first.wrap).toEqual([2, 1]);
        expect(first.rect[2]).toBe(4);
        expect(vertex(built.mesh, 6).rgba[3]).toBe(48);
        expect(vertex(built.mesh, 6).rect).toEqual(first.rect);
        /* the untextured face samples the white corner */
        expect(vertex(built.mesh, 3).rect).toEqual([1, 1, 2, 2]);
        expect(vertex(built.mesh, 3).st).toEqual([0.5, 0.5]);
        const [x0, y0] = first.rect;
        const texel = ((y0 ?? 0) * built.atlas.width + (x0 ?? 0)) * 4;
        expect(built.atlas.pixels[texel]).toBe(200);
        /* the 1 px border copies the edge */
        expect(built.atlas.pixels[texel - 4]).toBe(200);
    });

    it('cuts a cutout texture at the render\'s alpha, fills an opaque one, and keeps a see-through one\'s', () => {
        const half: TimgTexture = { image: { width: 2, height: 1, pixels: Uint8Array.from([9, 9, 9, 100, 9, 9, 9, 200]) }, wrapS: 0, wrapT: 0 };
        const alphas = (transparency: SceneTriangle['transparency']): number[] => {
            const built = buildMesh({ triangles: [tri(0, { texture: 'half', transparency })], textures: new Map([['half', () => half]]) }, frame, () => half);
            if (!built) throw new Error('no mesh');
            const [x0, y0] = vertex(built.mesh, 0).rect;
            const at = ((y0 ?? 0) * built.atlas.width + (x0 ?? 0)) * 4;
            return [built.atlas.pixels[at + 3] ?? -1, built.atlas.pixels[at + 7] ?? -1];
        };
        expect(alphas('cutout')).toEqual([0, 255]);
        expect(alphas('opaque')).toEqual([255, 255]);
        expect(alphas('translucent')).toEqual([100, 200]);
    });

    it("TWW-29, TWW-30: leaves out faces outside the floor's band or far past the frame, and ceilings facing down", () => {
        expect(buildMesh(scene([tri(0)]), { ...frame, band: [100, 200] }, () => red)).toBeUndefined();
        const far: SceneTriangle = { ...tri(0), v: [corner(5000, 0, 0), corner(5010, 0, 0), corner(5000, 0, 10)] };
        expect(buildMesh(scene([far]), frame, () => red)).toBeUndefined();
        const down: SceneTriangle = { ...tri(0), cull: 1 };
        expect(buildMesh(scene([down]), frame, () => red)).toBeUndefined();
        expect(buildMesh(scene([{ ...down, cull: 0 }]), frame, () => red)).toBeDefined();
    });
});

describe('shrink', () => {
    it('halves a texture until it fits, each texel the mean of its block', () => {
        const img = { width: 4, height: 2, pixels: Uint8Array.from([0, 0, 0, 0, 100, 100, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) };
        const small = shrink(img, 2);
        expect([small.width, small.height]).toEqual([2, 1]);
        expect(small.pixels[0]).toBe(25);
        expect(shrink(img, 4)).toBe(img);
    });
});
