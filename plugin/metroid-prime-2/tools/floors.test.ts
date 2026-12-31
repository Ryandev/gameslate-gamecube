import { describe, expect, it } from 'vitest';
import { roomCell } from '../../metroid/cells.js';
import { slabs, type Slab } from '../../metroid/fixtures/slabs.js';
import type { RealRoom } from '../../metroid/rooms/real-rooms.js';
import { stacksOf } from '../../metroid/rooms/stacks.js';
import { withMetroidModule } from '../../testing/wasm.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { buildWorldMap, type PlacedRoom } from './area-map.js';

withMetroidModule();

describe('ECHOES-19: rooms one over another', () => {
    const placed = (index: number, of: Partial<PlacedRoom> = {}): PlacedRoom => ({ index, name: `Room ${index}`, dark: false, shownByStation: false, surfaces: [], objects: [], pickups: new Map(), ...of });
    const real = (index: number, slab: Slab, of?: Partial<PlacedRoom>): RealRoom<PlacedRoom> => ({ room: placed(index, of), open: () => expect.unreachable('its file isn’t read again'), ground: slabs(slab), pieces: [] });
    const frame = { scale: 1, tx: 100, ty: 500 };

    it('are drawn with the rest of the floor round them, and each picks its own floor', () => {
        const [world] = PRIME2_WORLDS;
        if (!world) throw new Error('no world');
        const flat = (x: number): PlacedRoom['surfaces'] => [{ normal: [0, 1, 0], triangles: [[[x, 0, 0], [x + 40, 0, 0], [x, 0, 40]]], outlines: [] }];
        const rooms = [0, 1, 2].map(i => placed(i, { surfaces: flat(i * 10) }));
        const { levels } = buildWorldMap(world, rooms, { depthOf: r => (r.index === 1 ? 1 : 0), isUnder: () => false });
        expect(levels.map(l => [l.layer.name, l.layer.rooms])).toEqual([
            ['Aether 1', [0, 2]],
            ['Aether 2', [1]],
        ]);
        for (const { layer } of levels) expect(rooms.filter(r => !Object.hasOwn(layer.exploredWhen ?? {}, roomCell(world.id, r.index)))).toEqual([]);
    });

    it('mark a lower room’s lift on the first floor too, where nothing lies over the lift', () => {
        const lift = (x: number): PlacedRoom['objects'] => [{ kind: 'lift', at: [x, 0, -10] }];
        const [world] = PRIME2_WORLDS;
        if (!world) throw new Error('no world');
        const high = real(0, { x: 0, y: 0, size: 40, z: 30 });
        const under = (x: number) => {
            const surfaces: PlacedRoom['surfaces'] = [{ normal: [0, 1, 0], triangles: [[[0, 0, 0], [40, 0, 0], [0, 0, 40]]], outlines: [] }];
            const rooms = [{ ...high, room: placed(0, { surfaces }) }, real(9, { x: 20, y: 0, size: 40, z: 0 }, { objects: lift(x), surfaces })];
            const [first, second] = buildWorldMap(world, rooms.map(r => r.room), stacksOf(rooms, frame)).levels;
            return [first, second].map(l => l?.layer.landmarks.filter(p => p.category === 'elevators').length);
        };
        expect([under(50), under(30)]).toEqual([[1, 1], [0, 1]]);
    });
});
