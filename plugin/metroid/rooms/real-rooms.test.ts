import { meshVertexList } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { VIEW_W, VIEW_H } from '../draw.js';
import { withMetroidModule } from '../../testing/wasm.js';
import type { Collision } from './collision.js';
import { edgesOf, groundOf } from './ground.js';
import { areasOf, meshOf, withoutClutter, type MapRoom, type RealRoom } from './real-rooms.js';
import { stacksOf } from './stacks.js';
import type { RoomModel } from './room-model.js';
import { shapes, slabs, type Slab } from '../fixtures/slabs.js';
import { drawRoom, groundHeights, NOWHERE, type Window } from './top-view.js';
import { put, read, scratch } from './wasm.js';

withMetroidModule();

const triangles = (g: Collision) => g.corners.length / 3;

describe('the ground she can stand on', () => {
    const floor: Slab = { x: 0, y: 0, size: 20, z: 0 };
    it.each([
        ['a ledge a jump up', { x: 20, y: 0, size: 10, z: 7 }, 4],
        ['the top of a wall nobody jumps to', { x: 20, y: 0, size: 10, z: 30 }, 2],
        ['the bottom far under a drop, which only catches her', { x: 20, y: 0, size: 10, z: -40 }, 2],
        ['a place across a gap too wide', { x: 60, y: 0, size: 10, z: 0 }, 2],
    ])('from its door: %s', (_, other, kept) => {
        expect(triangles(groundOf(slabs(floor, other), [[10, 10, 1]]))).toBe(kept);
    });

    it('is by a doorway’s sill too, where nothing lies right under it', () => {
        const far: Slab = { x: 60, y: 0, size: 10, z: 0 };
        expect(triangles(groundOf(slabs(floor, far), [[10, 10, 1]]))).toBe(2);
        expect(triangles(groundOf(slabs(floor, far), [[10, 10, 1], [55, 5, 1]]))).toBe(4);
    });

    it('ends in one line round it, and a hole’s line runs the other way', () => {
        /* eight squares round an empty one */
        const ring = [0, 1, 2].flatMap(x => [0, 1, 2].filter(y => x !== 1 || y !== 1).map((y): Slab => ({ x: x * 4, y: y * 4, size: 4, z: 0 })));
        const separate = slabs(...ring);
        /* neighbours share their points, as a room's do */
        const index = new Map<string, number>();
        const corners = Uint16Array.from(separate.corners, c => {
            const key = `${separate.points[c * 3]} ${separate.points[c * 3 + 1]}`;
            if (!index.has(key)) index.set(key, c);
            return index.get(key) ?? 0;
        });
        const turns = edgesOf({ points: separate.points, corners }).map(line => {
            const at = (i: number) => [separate.points[(line[i % line.length] ?? 0) * 3] ?? 0, separate.points[(line[i % line.length] ?? 0) * 3 + 1] ?? 0] as const;
            return line.reduce((sum, _, i) => sum + at(i)[0] * at(i + 1)[1] - at(i + 1)[0] * at(i)[1], 0) / 2;
        });
        expect(turns.sort((a, b) => a - b)).toEqual([-16, 144]);
    });
});

const none = () => expect.unreachable('a room with no textures');
const w: Window = { left: 0, top: 0, width: 20, height: 20, scale: 1, tx: 0, ty: 20 };

describe('ECHOES-18: a room from straight above', () => {
    const shown = (model: RoomModel, ground: Collision, ranks: { before?: number; rank: number }) =>
        scratch(() => {
            const canvas = { pixels: put(new Uint8Array(400 * 4)), owner: put(new Uint8Array(400).fill(ranks.before ?? 0)), width: 20 };
            drawRoom(w, { model, ground, shared: none, own: none }, [{ canvas, rank: ranks.rank }]);
            return { owner: read(canvas.owner, 400), pixels: read(canvas.pixels, 1600) };
        });
    const ground = slabs({ x: 0, y: 0, size: 10, z: 0 });

    it('shows its floor and what stands on it, and leaves its roof and what lies past its ground out', () => {
        const at = ({ owner }: { owner: Uint8Array }, x: number, y: number) => owner[(19 - y) * 20 + x];
        const crate = shown(shapes({ x: 2, y: 2, size: 4, z: 2 }), ground, { rank: 1 });
        expect([at(crate, 3, 3), at(crate, 8, 8)]).toEqual([1, 0]);
        const roof = shown(shapes({ x: 0, y: 0, size: 10, z: 6 }), ground, { rank: 1 });
        expect(roof.owner.every(o => o === 0)).toBe(true);
        const view = shown(shapes({ x: 0, y: 0, size: 20, z: 0 }), ground, { rank: 1 });
        expect([at(view, 5, 5), at(view, 11, 5), at(view, 15, 5)]).toEqual([1, 1, 0]);
    });

    it('lies over a room of a lower rank and under one of a higher', () => {
        const model = shapes({ x: 0, y: 0, size: 10, z: 0 });
        expect(new Set(shown(model, ground, { before: 1, rank: 2 }).owner)).toEqual(new Set([1, 2]));
        expect(new Set(shown(model, ground, { before: 3, rank: 2 }).owner)).toEqual(new Set([3]));
    });

    it('has the highest ground’s height at each place, and none where there is none', () => {
        const heights = groundHeights(w, slabs({ x: 0, y: 0, size: 10, z: 1 }, { x: 5, y: 0, size: 5, z: 3 }));
        const at = (x: number, y: number) => heights[(19 - y) * 20 + x];
        expect([at(2, 2), at(7, 2), at(7, 8), at(15, 2)]).toEqual([1, 3, 1, NOWHERE]);
    });
});

describe('ECHOES-19: rooms one over another', () => {
    const real = (index: number, slab: Slab, dark = false): RealRoom<MapRoom> => ({ room: { index, dark, surfaces: [], objects: [], pickups: new Map() }, open: () => expect.unreachable('its file isn’t read again'), ground: slabs(slab), pieces: [] });
    const frame = { scale: 1, tx: 100, ty: 500 };
    const depths = (rooms: readonly RealRoom<MapRoom>[]) => rooms.map(r => stacksOf(rooms, frame).depthOf(r.room));

    it('are a floor each from the top, and rooms that only touch are on one', () => {
        const high = real(0, { x: 0, y: 0, size: 40, z: 30 });
        expect(depths([high, real(1, { x: 10, y: 10, size: 20, z: 0 }), real(2, { x: 15, y: 15, size: 10, z: -20 })])).toEqual([0, 1, 2]);
        expect(depths([high, real(1, { x: 38, y: 0, size: 40, z: 0 })])).toEqual([0, 0]);
    });

    it('don’t count when one is in Dark Aether', () => {
        expect(depths([real(0, { x: 0, y: 0, size: 40, z: 30 }), real(1, { x: 0, y: 0, size: 40, z: 0 }, true)])).toEqual([0, 0]);
    });
});

describe('the lines of the outline', () => {
    const square = (x: number, y: number, size: number, hole = false) => {
        const loop = [[x, y], [x + size, y], [x + size, y + size], [x, y + size]] as const;
        return hole ? [...loop].reverse() : loop;
    };
    const room = square(0, 0, 40);

    it('leave out a crate’s top and the gap under it, and keep a pit and a ledge to jump to', () => {
        const [pit, ledge] = [square(20, 20, 10, true), square(50, 0, 3)];
        const loops = [room, square(5, 5, 2), square(5, 5, 2, true), pit, ledge];
        expect(withoutClutter(loops, 1)).toEqual([room, pit, ledge]);
        /* a ledge over a pit is one too, and a speck never is */
        expect(withoutClutter([room, pit, square(24, 24, 3), square(60, 0, 0.5)], 1)).toEqual([room, pit, square(24, 24, 3)]);
    });

    it('go by the game’s metres, whichever way they run', () => {
        const [big, small] = [square(0, 0, 80, true), square(10, 10, 6)];
        expect(withoutClutter([big, small], 4)).toEqual([big]);
        expect(withoutClutter([big, small], 1)).toEqual([big, small]);
    });
});

describe('the part of a floor’s picture each room is', () => {
    it('is the squares it owns, holes and touching corners and all', () => {
        const pixels = 1;
        const [width, height] = [VIEW_W, VIEW_H];
        const owner = new Uint8Array(width * height);
        const cells = 24;
        /* two rooms in a scatter of two-pixel squares */
        const ranks = Array.from({ length: cells * cells }, (_, i) => (Math.imul(i + 7, 2654435761 | 0) >>> 13) % 3);
        ranks.forEach((rank, i) => {
            const [x, y] = [(i % cells) * 2, Math.floor(i / cells) * 2];
            for (const p of [0, 1, width, width + 1]) owner[y * width + x + p] = rank;
        });
        const paths = scratch(() => areasOf([5, 9], { owner: put(owner), pixels: 0, width }, pixels));
        [5, 9].forEach((room, i) => {
            const loops = [...(paths.get(room) ?? '').matchAll(/M([^Z]*)Z/g)].map(m => (m[1] ?? '').split('L').map(p => p.split(',').map(Number)));
            /* a square is in when a line to its left crosses an odd number of upright sides */
            const isIn = (x: number, y: number) =>
                loops.flatMap(l => l.map((a, k) => [a, l[(k + 1) % l.length] ?? a] as const)).filter(([a, b]) => a[0] === b[0] && (a[0] ?? 0) < x && Math.min(a[1] ?? 0, b[1] ?? 0) < y && Math.max(a[1] ?? 0, b[1] ?? 0) > y).length % 2 === 1;
            expect(ranks.map((_, k) => isIn((k % cells) * 2 + 1, Math.floor(k / cells) * 2 + 1))).toEqual(ranks.map(r => r === i + 1));
        });
    });
});

describe('ECHOES-18: the map tilted', () => {
    it('takes its colours from the whole of the picture, whose size a corner gives in pixels', () => {
        const mesh = meshVertexList(meshOf([3], new Map([[3, slabs({ x: 0, y: 0, size: 10, z: 2 })]]), { worldId: 'great-temple', frame: { scale: 1, tx: 0, ty: 0 }, atlas: [640, 360] }));
        const v = new DataView(mesh.buffer, mesh.byteOffset);
        const corners = Array.from({ length: 6 }, (_, i) => [0, 2, 4, 6].map(n => v.getUint16(32 + i * 36 + 20 + n, true)));
        expect(corners).toEqual(Array.from({ length: 6 }, () => [0, 0, 640, 360]));
    });
});
