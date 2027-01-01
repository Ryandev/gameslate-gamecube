import { describe, expect, it } from 'vitest';
import type { Affine3 } from '../../metroid/cursor.js';
import { findMapStation, readPickups, readStanding } from './script.js';

/* a room written by hand: a header, one section, its script */
const u32 = (...list: number[]): number[] => list.flatMap(n => [n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
const f32 = (...list: number[]): number[] => [...new Uint8Array(Float32Array.from(list).buffer)].map((_, i, all) => all[(i & ~3) + 3 - (i & 3)] ?? 0);
const zeros = (n: number): number[] => Array.from({ length: n }, () => 0);

const roomOf = (...layers: number[][][]) => {
    const made = layers.map(objects => [0, ...u32(objects.length), ...objects.flat()]);
    const script = [...u32(0x53434c59, 1, layers.length, ...made.map(l => l.length)), ...made.flat()];
    const bytes = Uint8Array.from([...u32(0xdeadbeef, 0), ...zeros(48), ...u32(0, 2, 0, 1, 0, 0, 0, 0, 0, 0), ...u32(0, script.length), ...zeros(24), ...script]);
    return { size: bytes.length, read: (at: number, n: number) => bytes.slice(at, at + n) };
};

const ACTOR = 0;
const PLATFORM = 8;
const RELAY = 0x15;
const objectOf = (kind: number, id: number, properties: readonly number[], links: ReadonlyArray<readonly [message: number, target: number]> = []): number[] => {
    const body = [...u32(id, links.length, ...links.flatMap(([message, target]) => [0, message, target]), 1), 0, ...properties];
    return [kind, ...u32(body.length), ...body];
};

/* how it is lit and seen: its lights, a scan, three visors' models and which visors show it */
const LOOKS = [...u32(14, 14), ...zeros(67), ...u32(1, 9), ...zeros(4 * 4 + 1 + 8), ...u32(3), 0, ...u32(0), 0, ...zeros(3 + 4)];
const body = (extent: readonly [number, number, number]) => f32(10, 20, 30, 0, 0, 90, 1, 1, 1, ...extent, 0, 0, 1);
const platform = ({ active = 1, file = 0xffffffff, model = 7, extent = [2, 4, 6] }: { active?: number; file?: number; model?: number; extent?: readonly [number, number, number] } = {}) => [...body(extent), ...u32(model), ...zeros(12), ...LOOKS, ...f32(5), active, ...u32(file)];
const actor = ({ solid = 1, active = 1 } = {}) => [...body([2, 4, 6]), ...zeros(8 + 12), ...u32(18), ...zeros(28 * 4), ...u32(7), ...zeros(12), ...LOOKS, 0, 0, solid, 1, active];

/* a room turned a quarter: east is north */
const TURNED: Affine3 = [[0, -1, 0, 100], [1, 0, 0, 200], [0, 0, 1, 0]];
const standing = (room: ReturnType<typeof roomOf>, on: readonly number[] = [0]) => readStanding(room, TURNED, l => on.includes(l));

describe('PRIME-20: what a room’s script places for good', () => {
    it('is where it stands, with its own shape to stop her or a box turned as the room is', () => {
        expect(standing(roomOf([objectOf(PLATFORM, 1, platform({ file: 8 }))]))).toEqual([{ model: 7, collision: { file: 8 }, at: [10, 20, 30], turn: [0, 0, 90], size: [1, 1, 1] }]);
        for (const made of [objectOf(PLATFORM, 1, platform()), objectOf(ACTOR, 1, actor())]) {
            expect(standing(roomOf([made]))[0]?.collision).toEqual({ from: [8, 19, 28], to: [12, 21, 34] });
        }
    });

    it('stops her by what is seen of it where it has no box, and not at all where it isn’t solid', () => {
        expect(standing(roomOf([objectOf(PLATFORM, 1, platform({ extent: [0, 0, 0] }))]))[0]?.collision).toBe('bounds');
        expect(standing(roomOf([objectOf(ACTOR, 1, actor({ solid: 0 }))]))).toMatchObject([{ collision: undefined }]);
    });

    it('leaves out one that isn’t there yet, one with nothing to see and one on a layer that is off', () => {
        expect(standing(roomOf([objectOf(PLATFORM, 1, platform({ active: 0 })), objectOf(ACTOR, 2, actor({ active: 0 })), objectOf(PLATFORM, 3, platform({ model: 0xffffffff }))]))).toEqual([]);
        const second = roomOf([], [objectOf(PLATFORM, (1 << 26) | 4, platform())]);
        expect([standing(second), standing(second, [0, 1])].map(s => s.length)).toEqual([0, 1]);
    });

    it.each([
        ['switched off', 4, 0],
        ['switched on or off by turns', 17, 0],
        ['only told to go', 21, 1],
    ])('leaves out one that is %s by the room', (_, message, left) => {
        expect(standing(roomOf([objectOf(PLATFORM, 1, platform()), objectOf(RELAY, 2, [], [[message, 1]])]))).toHaveLength(left);
    });
});

describe('PRIME-23: a pickup in its room', () => {
    it('has its place, its item and the model it is drawn with', () => {
        const pickup = [...f32(1, 2, 3), ...zeros(4 * 12), ...u32(21, 5), ...zeros(4 * 4), ...u32(0xabc)];
        expect(readPickups(roomOf([objectOf(0x11, 9, pickup)]))).toEqual([{ id: 9, at: [1, 2, 3], item: 21, capacity: 5, model: 0xabc }]);
    });
});

describe('PRIME-25: a room’s Map Station', () => {
    const special = (does: number, at: readonly [number, number, number]) => objectOf(0x3a, 1, [...f32(...at), ...zeros(12), ...u32(does)]);

    it('is where the script has what gives the map, and nowhere in a room without', () => {
        expect(findMapStation(roomOf([special(5, [9, 9, 9]), special(6, [1, 2, 3])]))).toEqual([1, 2, 3]);
        expect(findMapStation(roomOf([special(5, [9, 9, 9])]))).toBeUndefined();
    });
});
