import { levelProblems } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { inWorld } from '../../metroid/cursor.js';
import { frameOf, ORANGE } from '../../metroid/draw.js';
import { areJoined, doorsOffPicture, nearest, SILL, squaresOf } from '../../metroid/fixtures/walk.js';
import { drawFloor, readGround } from '../../metroid/rooms/real-rooms.js';
import { stacksOf } from '../../metroid/rooms/stacks.js';
import { withMetroidModule } from '../../testing/wasm.js';
import { BUILD_TIMEOUT_MS, DISC, openDisc } from '../fixtures/disc.js';
import { PRIME_WORLDS, type PrimeWorldId } from '../worlds.js';
import { buildWorldMap, levelsNamed, readRooms, roomsToRead } from './area-map.js';
import { openPrimePak, parseMlvl } from './pak.js';

withMetroidModule();

/* the rooms themselves, on the player's own disc: what stands where, never the disc's numbers */

/** The rooms one of whose doorways has no ground near it, by their number: she falls through a hole there. */
const SHAFTS: Readonly<Record<PrimeWorldId, readonly number[]>> = {
    'space-pirate-frigate': [],
    'chozo-ruins': [],
    'phendrana-drifts': [],
    'tallon-overworld': [],
    'phazon-mines': [],
    'magmoor-caverns': [],
    'impact-crater': [7, 10],
};
/* the rooms part of which lies under another of their own level, where the levels are the game's own */
const PARTLY_UNDER: Readonly<Partial<Record<PrimeWorldId, readonly number[]>>> = { 'phazon-mines': [4, 12, 20], 'impact-crater': [8, 9] };

describe.runIf(DISC)("the real rooms on the player's disc", () => {
    it.each(PRIME_WORLDS)(
        'PRIME-20: $name: a room has ground at each of its doorways but at a shaft, and they are joined',
        world => {
            const pak = openPrimePak(openDisc().open(world.pak));
            const file = parseMlvl(pak.read('MLVL', world.mlvl)).rooms;
            const shafts: number[] = [];
            const apart: string[] = [];
            let doorways = 0;
            for (const { room, ground } of readGround(pak, readRooms(pak, world), roomsToRead(pak, world))) {
                const raw = file[room.index];
                if (!raw) throw new Error(`no room ${room.index}`);
                const squares = squaresOf(ground);
                const sills = raw.docks.map(d => {
                    const [x, y] = inWorld(raw.transform, d.at);
                    return nearest(squares, x, y);
                });
                doorways += sills.length;
                if (sills.some(s => s.off > SILL)) shafts.push(room.index);
                if (!areJoined(squares, sills)) apart.push(`${room.name} (${room.index})`);
            }
            expect(doorways).toBeGreaterThan(file.length);
            expect({ apart, shafts }).toEqual({ apart: [], shafts: SHAFTS[world.id] });
        },
        BUILD_TIMEOUT_MS,
    );

    it.each(PRIME_WORLDS)(
        'PRIME-04, PRIME-18, PRIME-19: $name: its floors make pictures the core takes, no room under another on one, and every door on what is drawn',
        world => {
            const pak = openPrimePak(openDisc().open(world.pak));
            const rooms = readRooms(pak, world);
            const real = readGround(pak, rooms, roomsToRead(pak, world));
            const frame = frameOf(rooms);
            const { location, levels } = buildWorldMap(world, rooms, stacksOf(real, frame));
            expect(levelProblems({ [world.id]: location })).toEqual([]);
            expect(levels.map(l => l.layer.id)).toEqual(levelsNamed(world).map(f => f.id));
            expect(levels.flatMap(l => l.floor.rooms.map(r => r.index)).sort((a, b) => a - b)).toEqual(rooms.map(r => r.index));
            const under = levels.flatMap(({ floor }) => {
                const { depthOf } = stacksOf(real.filter(r => floor.rooms.includes(r.room)), frame);
                return floor.rooms.filter(r => depthOf(r) > 0).map(r => r.index);
            });
            expect(under).toEqual(PARTLY_UNDER[world.id] ?? []);
            expect(levels.flatMap(({ layer, floor }) => doorsOffPicture(layer, floor.rooms, drawFloor(pak, real, { id: layer.id, worldId: world.id, floor, palette: ORANGE, frame })))).toEqual([]);
        },
        BUILD_TIMEOUT_MS,
    );
});
