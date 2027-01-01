import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withMetroidModule } from '../../testing/wasm.js';
import type { Pak } from '../pak.js';
import type { RoomFormat } from '../rooms/room-file.js';
import { put } from '../rooms/wasm.js';
import { modelPicture } from './model-picture.js';

/* A thing made by hand: one square of one plain red texture, standing up and seen from the front. */

withMetroidModule();

const FORMAT: RoomFormat = { groupBytes: 4, afterModel: 0, collision: { materialBytes: 4, hasExtraList: false, holds: () => true, isFlipped: () => false } };
const LINE = 32;
const padded = (bytes: Uint8Array): Uint8Array => {
    const out = new Uint8Array(Math.ceil(bytes.length / LINE) * LINE);
    out.set(bytes);
    return out;
};
const words = (...list: number[]): Uint8Array => {
    const v = new DataView(new ArrayBuffer(list.length * 4));
    list.forEach((n, i) => v.setUint32(i * 4, n));
    return new Uint8Array(v.buffer);
};
const floats = (...list: number[]): Uint8Array => {
    const v = new DataView(new ArrayBuffer(list.length * 4));
    list.forEach((n, i) => v.setFloat32(i * 4, n));
    return new Uint8Array(v.buffer);
};

const ADDS = 0x00010001;
const STAGE_ALONE = 15 | (12 << 5) | (8 << 10) | (15 << 15);
const PLACE_AND_COORDINATES = 3 | (3 << 8);
const SEE_THROUGH = 0x10;
const material = (blend: number, flags = 0) => [flags, 1, 0, PLACE_AND_COORDINATES, 0, blend, 0, 1, STAGE_ALONE, 0, 0, 0, 0, 0, 1, 4 << 4];

/** A model (CMDL) of triangles, a surface for each list of them. */
function modelWith(corners: readonly number[], lists: readonly { readonly order: readonly number[]; readonly blend: number; readonly flags?: number }[]): Bytes {
    const surfaces = lists.map(({ order }, material) => {
        const list = [0x90, 0, order.length, ...order.flatMap(c => [0, c, 0, c])];
        const surface = new Uint8Array(64 + list.length);
        const v = new DataView(surface.buffer);
        v.setUint32(12, material);
        v.setUint32(16, list.length);
        surface.set(list, 64);
        return surface;
    });
    const none = words(0);
    const made = lists.map(({ blend, flags }) => material(blend, flags));
    const ends = (sizes: readonly number[]) => sizes.map((_, i) => sizes.slice(0, i + 1).reduce((a, b) => a + b, 0));
    const places = floats(...corners);
    const sections = [words(1, 1, made.length, ...ends(made.map(m => m.length * 4)), ...made.flat()), places, none, none, floats(...corners.flatMap((_, i) => (i % 3 === 0 ? [0, 0] : []))), words(surfaces.length, ...ends(surfaces.map(f => f.length))), ...surfaces].map(padded);
    const head = padded(new Uint8Array([...words(0xdeadbabe, 2, 0), ...new Uint8Array(24), ...words(sections.length, 1, ...sections.map(s => s.length))]));
    return new Bytes(new Uint8Array([...head, ...sections.flatMap(s => [...s])]));
}
const modelOf = (corners: readonly number[], order: readonly number[], blend = 0): Bytes => modelWith(corners, [{ order, blend }]);

/* wide as it is high, facing the eye, which looks from low y */
const square = (blend = 0): Bytes => modelOf([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], [0, 1, 2, 0, 2, 3], blend);

/* a texture of red alone, 4 x 4 in two bytes a dot */
const redOf = (n: number) => new Uint8Array([...words(7, 0x00040004, 1), ...Array.from({ length: 16 }, () => [n << 3, 0]).flat()]);
const pakOf = (n: number): Pak => ({
    ids: () => [1],
    named: () => expect.unreachable('a texture goes by its number'),
    inModule: () => ({ at: put(redOf(n)), size: redOf(n).length }),
    read: () => expect.unreachable('a texture is unpacked in the module'),
    open: () => expect.unreachable('a texture is read whole'),
});
const pak = pakOf(31);
const dot = ({ width, pixels }: { readonly width: number; readonly pixels: Uint8Array }, x: number, y: number) => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];

describe('PRIME-23, ECHOES-23: a thing’s model as a picture', () => {
    it.each([
        ['a solid thing', 0, 255],
        /* as clear as it is dark, but no fainter than a dark thing may be: a red of 12 in 31 is put in more light */
        ['one made of light alone', ADDS, 190],
    ])('%s fills its square and is clear round it', (_, blend, alpha) => {
        const made = modelPicture(pakOf(12), [{ file: square(blend) }], { format: FORMAT, view: { round: 0, up: 0 } });
        expect([made.width, made.height]).toEqual([256, 256]);
        const [r = 0, g, b, a = 0] = dot(made, 128, 128);
        expect([r > 60, g, b]).toEqual([true, 0, 0]);
        expect(Math.abs(a - alpha)).toBeLessThan(20);
        for (const [x, y] of [[8, 128], [247, 128], [128, 8], [128, 247]] as const) expect(dot(made, x, y)[3], `${x}, ${y}`).toBe(a);
        for (const [x, y] of [[1, 128], [254, 128], [128, 1], [128, 254]] as const) expect(dot(made, x, y)[3], `${x}, ${y}`).toBe(0);
    });

    it('is turned by the view: from one side it is narrower than it is high', () => {
        const made = modelPicture(pak, [{ file: square() }], { format: FORMAT, view: { round: 60, up: 0 } });
        expect([dot(made, 128, 10)[3], dot(made, 10, 128)[3]]).toEqual([255, 0]);
    });

    it('is as large as what shows of it: a part turned away takes no room', () => {
        const seen = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]];
        /* a second square far above, facing the other way */
        const away = [[1, 0, 7], [-1, 0, 7], [-1, 0, 9], [1, 0, 9]];
        const made = modelPicture(pak, [{ file: modelOf([...seen, ...away].flat(), [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]) }], { format: FORMAT, view: { round: 0, up: 0 } });
        for (const [x, y] of [[10, 10], [245, 245]] as const) expect(dot(made, x, y)[3], `${x}, ${y}`).toBe(255);
    });

    it('puts a dark thing in more light, and leaves a bright one', () => {
        const red = (n: number) => dot(modelPicture(pakOf(n), [{ file: square() }], { format: FORMAT, view: { round: 0, up: 0 } }), 128, 128)[0] ?? 0;
        /* 31 steps of red: a quarter, and all of it */
        expect(red(8) / red(4)).toBeGreaterThan(1.2);
        expect(red(16) / red(8)).toBeLessThan(2.1);
        expect(red(16)).toBeGreaterThan(180);
        expect(red(31)).toBeLessThanOrEqual(255);
    });

    it('draws a thing by its light where nothing else of it shows', () => {
        const facing = [0, 1, 2, 0, 2, 3];
        const away = [...facing].reverse();
        const made = modelPicture(pak, [{ file: modelWith([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], [{ order: away, blend: 0 }, { order: facing, blend: ADDS }]) }], { format: FORMAT, view: { round: 0, up: 0 } });
        const [r = 0, , , a = 0] = dot(made, 128, 128);
        expect([r > 60, a > 0]).toEqual([true, true]);
    });

    it('draws the light over the rest only where it is asked to', () => {
        const [low, high] = [[0, 1, 2, 0, 2, 3], [4, 5, 6, 4, 6, 7]];
        const both = modelWith([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 0, 1, 1, 0, 1, 1, 0, 3, -1, 0, 3], [{ order: low, blend: 0 }, { order: high, blend: ADDS }]);
        const shown = (lit: boolean) => {
            const made = modelPicture(pakOf(12), [{ file: both }], { format: FORMAT, view: { round: 0, up: 0 }, lit });
            return [dot(made, 128, 60)[3], dot(made, 128, 200)[3]];
        };
        expect(shown(false)).toEqual([255, 255]);
        const [light = 0, solid] = shown(true);
        expect([light > 70 && light < 130, solid]).toEqual([true, 255]);
    });

    it('draws a thing of several models as they stand, and only so much of a tall one', () => {
        const up = (by: number) => ({ file: square(), place: (points: Float32Array) => points.forEach((n, i) => (points[i] = i % 3 === 2 ? n + by : n)) });
        const made = modelPicture(pak, [up(0), up(6)], { format: FORMAT, view: { round: 0, up: 0 } });
        /* two high, a gap of four, and two high again */
        expect([20, 128, 236].map(y => dot(made, 128, y)[3])).toEqual([255, 0, 255]);
        expect([dot(made, 128, 20)[3], dot(made, 20, 236)[3]]).toEqual([255, 0]);
        const foot = modelPicture(pak, [up(0), up(6)], { format: FORMAT, view: { round: 0, up: 0 }, height: 3 });
        expect([dot(foot, 128, 20)[3], dot(foot, 20, 236)[3]]).toEqual([255, 255]);
    });

    it('draws a thing of panes, with nothing behind them to show through', () => {
        const pane = modelWith([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], [{ order: [0, 1, 2, 0, 2, 3], blend: 0, flags: SEE_THROUGH }]);
        expect(dot(modelPicture(pak, [{ file: pane }], { format: FORMAT, view: { round: 0, up: 0 } }), 128, 128)[3]).toBe(255);
    });

    it('refuses a model seen from behind, with nothing to draw', () => {
        expect(() => modelPicture(pak, [{ file: square() }], { format: FORMAT, view: { round: 180, up: 0 } })).toThrow(/nothing to see/);
    });
});
