/*! Derived from projectPiki/pikmin2 (CC0-1.0): how an area's ground is kept (GridDivider::read, TriangleTable, VertexTable), what each triangle is (MapCode::Code) and its water (SeaMgr::read) */
import { guard, guardNotNull } from '@mabelguide/sdk';
import type { Vec3 } from '../../wind-waker/tools/dzb.js';
import { FileReader } from '../../pikmin/tools/reader.js';

export interface CollisionTriangle {
    readonly a: Vec3;
    readonly b: Vec3;
    readonly c: Vec3;
    /** how much its face looks up, 1 for flat ground */
    readonly up: number;
    /** nobody walks up it: a cliff's side, or its top */
    readonly slips: boolean;
}

const POINT_BYTES = 12;
/* three corners, its own plane, and a plane for each edge */
const TRIANGLE_BYTES = 12 + 16 * 4;

/* SlipCode_Steep, which nobody walks up; the gradual one only carries down whoever stands still */
const STEEP = 2;
const slipOf = (code: number): number => (code >> 4) & 3;

/** An area's ground from its grid.bin, and its mapcode.bin with a byte for each triangle. The squares it is sorted in, after the triangles, are the game's to search by. */
export function readGrid(file: Uint8Array, codes: Uint8Array): CollisionTriangle[] {
    const r = new FileReader(file);
    const points: Vec3[] = Array.from({ length: r.u32() }, () => ({ x: r.f32(), y: r.f32(), z: r.f32() }));
    const corner = (): Vec3 => {
        const p = points[r.u32()];
        guardNotNull(p, 'a triangle of the ground names a corner it has not');
        return p;
    };
    const count = r.u32();
    const own = new FileReader(codes);
    guard(own.u32() === count, 'each triangle of the ground has a code');
    return Array.from({ length: count }, () => {
        const [a, b, c] = [corner(), corner(), corner()];
        r.skip(4);
        const up = r.f32();
        r.skip(TRIANGLE_BYTES - POINT_BYTES - 8);
        return { a, b, c, up, slips: slipOf(own.u8()) >= STEEP };
    });
}

export interface Water {
    readonly min: Vec3;
    readonly max: Vec3;
}

const COMMENT = /#.*$/gm;

/** The water of an area: boxes, each as high as its surface. */
export function readWater(text: string): Water[] {
    const words = text.replace(COMMENT, '').split(/[\s{}]+/).filter(w => w !== '').map(Number);
    guard(words.every(Number.isFinite), 'the water is told in numbers');
    const [, count = 0, ...rest] = words;
    const each = 6;
    guard(rest.length === count * each, () => `${count} waters take ${count * each} numbers, not ${rest.length}`);
    return Array.from({ length: count }, (_, i) => {
        const [x0 = 0, y0 = 0, z0 = 0, x1 = 0, y1 = 0, z1 = 0] = rest.slice(i * each, (i + 1) * each);
        return { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } };
    });
}
