import { meshProblem } from '@mabelguide/sdk';
import { expect, it } from 'vitest';
import { floor, type Corner } from '../fixtures/fake-files.js';
import { toMap } from '../units.js';
import type { Part } from './map-file.js';
import type { Look } from './painter.js';
import { buildRoomMesh } from './room-mesh.js';

const [CUT_BACK, CUT_NOTHING] = [1, 3];
const corners = floor(0, 100, 20, 0, 80);
const partOf = (order: readonly number[]): Part => ({
    material: { name: 'm', colour: [255, 255, 255, 255], cornerColours: false, blend: 0, samplers: [], alpha: 255, combine: 0 },
    count: 1,
    places: Float32Array.from(order.flatMap(i => corners[i] ?? [0, 0, 0])),
    colours: new Uint8Array(12).fill(200),
    uvs: [],
});
const look = (cull: number): Look => ({ clearness: 'solid', cull, alpha: 1, skin: undefined });
const meshOf = (order: readonly number[], cull: number): Uint8Array | undefined => {
    const mesh = buildRoomMesh('nok_00', [[partOf(order), look(cull)]]).find(o => o.kind === 'mesh');
    return mesh?.kind === 'mesh' ? mesh.data : undefined;
};
const numbersIn = (data: Uint8Array): number[] => Array.from({ length: Math.floor(data.length / 4) }, (_, i) => new DataView(data.buffer, data.byteOffset).getFloat32(i * 4, true));

it('TTYD-58: a room’s shapes stand in the mesh where its pins are put', () => {
    const data = meshOf([0, 1, 2], CUT_NOTHING);
    expect(data && meshProblem(data)).toBeNull();
    const held = numbersIn(data ?? new Uint8Array());
    for (const at of [corners[0], corners[1], corners[2]] as Corner[]) {
        const wanted = toMap('nok_00', at).map(Math.fround);
        expect(held.some((_, i) => wanted.every((v, k) => held[i + k] === v))).toBe(true);
    }
});

it('TTYD-58: a side that can only be looked at from below is left out, and a room of none has no mesh', () => {
    const ways = [[0, 1, 2], [0, 2, 1]].map(order => meshOf(order, CUT_BACK) !== undefined);
    expect([...ways].sort()).toEqual([false, true]);
    expect(buildRoomMesh('nok_00', [])).toEqual([]);
});
