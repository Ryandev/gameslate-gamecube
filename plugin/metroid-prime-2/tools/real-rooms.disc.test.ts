import { levelProblems } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { inWorld } from '../../metroid/cursor.js';
import { frameOf } from '../../metroid/draw.js';
import { withMetroidModule } from '../../testing/wasm.js';
import { BUILD_TIMEOUT_MS, DISC, openDisc } from '../fixtures/disc.js';
import { PRIME2_WORLDS, type Prime2World } from '../worlds.js';
import { buildWorldMap, floorsNamed, readRooms, roomsToRead } from './area-map.js';
import { areJoined, doorsOffPicture, nearest, SILL, squaresOf } from '../../metroid/fixtures/walk.js';
import { drawFloor, readGround } from '../../metroid/rooms/real-rooms.js';
import { stacksOf } from '../../metroid/rooms/stacks.js';
import { openPrime2Pak, parseMlvl } from './world-files.js';

withMetroidModule();

/* the rooms themselves, on the player's own disc: what stands where, never the disc's numbers */

/**
 * The rooms whose own doorways are apart on the Map, by their number: she crosses a pit there in the air, by a
 * grapple, a ball cannon or the Screw Attack, and nothing stands in it for good.
 */
const PITS: Readonly<Record<string, readonly number[]>> = {
    'temple-grounds': [22, 29],
    'great-temple': [],
    'agon-wastes': [35],
    'torvus-bog': [],
    'sanctuary-fortress': [23, 24, 28, 30, 33, 34, 35],
};
/** The rooms one of whose doorways has no ground near it: a shaft goes up or down from there. */
const SHAFTS: Readonly<Record<string, readonly number[]>> = {
    'temple-grounds': [2],
    'great-temple': [],
    'agon-wastes': [],
    'torvus-bog': [38],
    'sanctuary-fortress': [65],
};

describe.runIf(DISC)("the real rooms on the player's disc", () => {
    const open = (world: Prime2World) => openPrime2Pak(openDisc().open(world.pak));

    it.each(PRIME2_WORLDS)(
        'ECHOES-20: $name: two rooms with a doorway between them both have ground at it but at a shaft, and a room’s own doorways are joined but over a pit',
        world => {
            const pak = open(world);
            const file = parseMlvl(pak.read('MLVL', world.mlvl)).rooms;
            const rooms = readRooms(pak, world);
            const half = new Map(rooms.map(r => [r.index, r.dark]));
            const shafts: number[] = [];
            const pits: number[] = [];
            let doorways = 0;
            for (const { room, ground } of readGround(pak, rooms, roomsToRead(pak, world))) {
                const raw = file[room.index];
                if (!raw) throw new Error(`no room ${room.index}`);
                const squares = squaresOf(ground);
                /* a portal joins a room to its copy in the other half, which is another map */
                const ways = raw.docks.filter(d => d.to.some(t => half.get(t.room) === room.dark));
                const sills = ways.map(d => {
                    const [x, y] = inWorld(raw.transform, d.at);
                    return nearest(squares, x, y);
                });
                doorways += sills.length;
                if (sills.some(s => s.off > SILL)) shafts.push(room.index);
                if (!areJoined(squares, sills)) pits.push(room.index);
            }
            expect(doorways).toBeGreaterThan(rooms.length);
            expect(shafts.sort((a, b) => a - b)).toEqual(SHAFTS[world.id]);
            expect(pits.sort((a, b) => a - b)).toEqual(PITS[world.id]);
        },
        BUILD_TIMEOUT_MS,
    );

    it.each(PRIME2_WORLDS)(
        'ECHOES-03, ECHOES-18: $name: its floors make pictures the core takes, and every door stands on what is drawn',
        world => {
            const pak = open(world);
            const rooms = readRooms(pak, world);
            const real = readGround(pak, rooms, roomsToRead(pak, world));
            const { location, levels } = buildWorldMap(world, rooms, stacksOf(real, frameOf(rooms)));
            expect(levelProblems({ [world.id]: location })).toEqual([]);
            expect(levels.map(l => l.layer.id)).toEqual(floorsNamed(world).map(f => f.id));
            expect(levels.flatMap(l => l.layer.rooms).sort((a, b) => a - b)).toEqual(rooms.map(r => r.index).sort((a, b) => a - b));
            const off = levels.flatMap(({ layer, floor, palette }) => doorsOffPicture(layer, floor.rooms, drawFloor(pak, real, { id: layer.id, worldId: world.id, floor, palette, frame: frameOf(rooms) })));
            expect(off).toEqual([]);
        },
        BUILD_TIMEOUT_MS,
    );
});
