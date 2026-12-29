import fs from 'node:fs';
import { cellViewFor, isValidAssetOutput, meshProblem, parseMesh, type GameState, type InputFile } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { openGcDisc } from '../../gamecube/disc.js';
import { mappedSet, PRIME_US_BUILD, stationFlag, visitedSet } from '../source.js';
import { PRIME_WORLDS } from '../worlds.js';
import { buildAreaMap, readRooms, roomCell } from './area-map.js';
import { firstString, openPak, parseMlvl } from './pak.js';

/*
 * The map code on the player's own disc image (PRIME_DISC): skipped unless it's set. It asserts
 * shapes and the game's own names for its worlds, never the disc's numbers.
 */
const DISC = findLocalEnv('PRIME_DISC');
/* a world unpacks in a second or two; the room is for a loaded machine */
const BUILD_TIMEOUT_MS = 120_000;
/* how far past its room's drawing a door may stand, in the game's units */
const EDGE = 5;
/* the bytes of the other areas, none visited: a bit past the last byte is not read, and shows */
const NOWHERE = Array.from({ length: 7 }, () => 0);

function openDisc() {
    const file = DISC ?? '';
    const fd = fs.openSync(file, 'r');
    const input: InputFile = {
        name: 'prime.iso',
        size: fs.statSync(file).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    };
    return openGcDisc(input);
}

describe.runIf(DISC)("the player's disc", () => {
    it('is the build the pack reads', () => expect(openDisc().buildId).toBe(PRIME_US_BUILD));

    it.each(PRIME_WORLDS)(
        '$name: its rooms make a map and a mesh the core takes',
        world => {
            const pak = openPak(openDisc().read(world.pak));
            expect(pak.ids('MLVL')).toEqual([world.mlvl]);
            const rooms = readRooms(pak, world);
            expect(rooms).toHaveLength(parseMlvl(pak.read('MLVL', world.mlvl)).rooms.length);
            expect(new Set(rooms.map(r => r.name)).size).toBeGreaterThan(rooms.length / 2);
            const { layer, flat, mesh } = buildAreaMap(world, rooms);
            expect(meshProblem(mesh)).toBeNull();
            const cells = new Set(parseMesh(mesh).triangleCells);
            expect(cells).toEqual(new Set(rooms.map(r => roomCell(r.index))));
            expect(isValidAssetOutput({ kind: 'mesh', id: world.id, data: mesh, atlas: world.id })).toBe(true);
            expect(isValidAssetOutput({ kind: 'floorplan', id: world.id, drawing: flat })).toBe(true);
            /* a door's cell is a room of the map, so a hidden room hides it */
            for (const pin of layer.landmarks) expect(cells.has(pin.cell), pin.id).toBe(true);
            /* each door and station stands in its own room's box, or at its edge */
            for (const room of rooms) {
                const points = room.surfaces.flatMap(surface => surface.triangles.flat());
                for (const { kind, at } of room.objects) {
                    for (const axis of [0, 1, 2] as const) {
                        const along = points.map(p => p[axis]);
                        expect(at[axis], `${room.name}: ${kind}`).toBeGreaterThan(Math.min(...along) - EDGE);
                        expect(at[axis], `${room.name}: ${kind}`).toBeLessThan(Math.max(...along) + EDGE);
                    }
                }
            }
            /* only the visited room is shown while no Map Station is used */
            const state: GameState = {
                phase: 'in_stage',
                provenance: { source: 'ram', asOf: 1 },
                locationId: world.id,
                position: null,
                objectives: {},
                flagSets: { [visitedSet(world.id)]: [2, ...NOWHERE], [mappedSet(world.id)]: [0, ...NOWHERE] },
                flags: { [stationFlag(world.id)]: false },
            };
            const view = cellViewFor(layer, state, 'found');
            expect(rooms.filter(r => view(roomCell(r.index)) === 'shown').map(r => r.index)).toEqual([1]);
        },
        BUILD_TIMEOUT_MS,
    );

    it('names its worlds as the game does', () => {
        const disc = openDisc();
        for (const world of PRIME_WORLDS) {
            const pak = openPak(disc.read(world.pak));
            const nameId = pak.read('MLVL', world.mlvl).readUInt32BE(8);
            expect(firstString(pak.read('STRG', nameId)), world.id).toBe(world.name);
        }
    }, BUILD_TIMEOUT_MS);
});
