import fs from 'node:fs';
import { cellViewFor, CollectibleEntrySchema, isValidAssetOutput, LocationMetaSchema, meshProblem, parseMesh, type GameState, type InputFile } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { openGcDisc } from '../../gamecube/disc.js';
import { PHAZON_SUIT_SPARE, pickupsOf, PRIME_PICKUPS } from '../pickups.js';
import { mappedSet, PRIME_US_BUILD, stationFlag, visitedSet } from '../source.js';
import { findPrimeWorld, LISTED_ROOMS, PRIME_WORLDS } from '../worlds.js';
import { SAVE_STATION_HINTS, SIDE_PLACES, STORY } from '../guide/story.js';
import { buildWorldMap, pinCell, readRoomPlaces, readRooms, roomCell } from './area-map.js';
import { primeExtractor } from './assets.js';
import { readPickups, readTeleporters } from './script.js';
import { Cursor, firstString, openPak, parseMlvl } from './pak.js';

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

function discInput(): InputFile {
    const file = DISC ?? '';
    const fd = fs.openSync(file, 'r');
    return {
        name: 'prime.iso',
        size: fs.statSync(file).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    };
}
const openDisc = () => openGcDisc(discInput());

/** Where the game's list of hints (HINT) sends Samus, in its order: the first place of each. */
function readHintTargets(c: Cursor) {
    c.skip(4);
    expect(c.u32()).toBe(1);
    return c.list(c.u32(), () => {
        c.at = c.bytes.indexOf(0, c.at) + 1;
        /* its two times, its text and one more number */
        c.skip(16);
        const [first] = c.list(c.u32(), () => {
            const world = findPrimeWorld(c.u32())?.id;
            c.skip(4);
            const room = c.u32();
            c.skip(4);
            return { world, room };
        });
        return first;
    });
}

describe.runIf(DISC)("the player's disc", () => {
    it('is the build the pack reads', () => expect(openDisc().buildId).toBe(PRIME_US_BUILD));

    it.each(PRIME_WORLDS)(
        'PRIME-02, PRIME-04: $name: its rooms make a map and a mesh the core takes',
        world => {
            const pak = openPak(openDisc().open(world.pak));
            expect(pak.ids('MLVL')).toEqual([world.mlvl]);
            const rooms = readRooms(pak, world);
            expect(rooms).toHaveLength(parseMlvl(pak.read('MLVL', world.mlvl)).rooms.length);
            expect(new Set(rooms.map(r => r.name)).size).toBeGreaterThan(rooms.length / 2);
            const { location, levels } = buildWorldMap(world, rooms);
            LocationMetaSchema.parse(location);
            const drawn: string[] = [];
            const pins: string[] = [];
            for (const { layer, flat, mesh } of levels) {
                expect(meshProblem(mesh)).toBeNull();
                const cells = new Set((parseMesh(mesh).triangleCells ?? []).flatMap(c => (c === undefined ? [] : [c])));
                expect(cells).toEqual(new Set(layer.rooms.map(i => roomCell(world.id, i))));
                drawn.push(...cells);
                expect(isValidAssetOutput({ kind: 'mesh', id: layer.id, data: mesh, atlas: layer.id })).toBe(true);
                expect(isValidAssetOutput({ kind: 'floorplan', id: layer.id, drawing: flat })).toBe(true);
                /* a pin's cell is a room of its own level, so a hidden room hides it */
                const pinCells = new Set(layer.rooms.map(i => pinCell(world.id, i)));
                for (const pin of layer.landmarks) if (pin.kind !== 'calibration') expect(pin.cell !== undefined && pinCells.has(pin.cell), pin.id).toBe(true);
                /* and stands on the drawing */
                const [a, , c, , e, f] = layer.affine;
                for (const pin of layer.landmarks) {
                    const [px, py] = [a * pin.world[0] + c, e * pin.world[2] + f];
                    expect(px > 0 && px < flat.width && py > 0 && py < flat.height, `${pin.id} at ${px}, ${py}`).toBe(true);
                }
                pins.push(...layer.landmarks.map(p => p.id));
            }
            expect(levels).toHaveLength(world.id === 'phazon-mines' || world.id === 'impact-crater' ? 3 : 1);
            expect(drawn.sort()).toEqual(rooms.map(r => roomCell(world.id, r.index)).sort());
            expect(pins.filter(id => id.startsWith('pickup-'))).toHaveLength(PRIME_PICKUPS[world.id].length);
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
            const shown = levels.flatMap(({ layer }) => layer.rooms.filter(i => cellViewFor(layer, state, 'found')(roomCell(world.id, i)) === 'shown'));
            expect(shown).toEqual([1]);
        },
        BUILD_TIMEOUT_MS,
    );

    /* a relay table's message that takes an object out of its room */
    const DEACTIVATE = 4;
    it('has every pickup the table names and no other, each taken out by its own relay', () => {
        const disc = openDisc();
        for (const world of PRIME_WORLDS) {
            const pak = openPak(disc.open(world.pak));
            const file = parseMlvl(pak.read('MLVL', world.mlvl));
            const onDisc = file.rooms.flatMap((r, room) =>
                readPickups(pak.open('MREA', r.areaId))
                    .filter(p => p.capacity > 0)
                    .map(p => ({ room, object: p.id, item: p.item, relays: file.relays.filter(l => l.target === p.id && l.message === DEACTIVATE).map(l => l.relay) })),
            );
            expect(onDisc.filter(p => p.relays.length === 0).map(p => p.object), world.id).toEqual(world.id === 'phazon-mines' ? [PHAZON_SUIT_SPARE] : []);
            expect(onDisc.filter(p => p.relays.length > 0)).toEqual(PRIME_PICKUPS[world.id]);
        }
    }, BUILD_TIMEOUT_MS);

    it('PRIME-08: sends each elevator to the world the table says', () => {
        const disc = openDisc();
        for (const world of PRIME_WORLDS) {
            const pak = openPak(disc.open(world.pak));
            const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
            const withLift = new Set(readRooms(pak, world).flatMap(r => (r.objects.some(o => o.kind === 'lift') ? [r.index] : [])));
            const onDisc = Object.fromEntries([...withLift].map(i => [i, readTeleporters(pak.open('MREA', rooms[i]?.areaId ?? 0)).map(id => findPrimeWorld(id)?.id)]));
            expect(onDisc, world.id).toEqual(Object.fromEntries(Object.entries(world.lifts).map(([i, to]) => [i, [to]])));
        }
    }, BUILD_TIMEOUT_MS);

    it("PRIME-15: sends Samus where each of the game's hints does, by the room's own name", () => {
        const disc = openDisc();
        const pak = openPak(disc.open('NoARAM.pak'));
        const [id] = pak.ids('HINT');
        const targets = readHintTargets(new Cursor(pak.read('HINT', id ?? 0)));
        expect(targets).toHaveLength(32);
        const rooms = new Map(PRIME_WORLDS.map(w => [w.id, readRoomPlaces(openPak(disc.open(w.pak)), w)]));
        for (const place of [...STORY, ...SIDE_PLACES]) {
            for (const no of place.hints) expect(targets[no], `${place.id}: hint ${no}`).toEqual({ world: place.world, room: place.room });
            expect(rooms.get(place.world)?.[place.room]?.name, place.id).toBe(place.name);
        }
        for (const no of SAVE_STATION_HINTS) {
            const { world, room } = targets[no] ?? {};
            expect(world && rooms.get(world)?.[room ?? 0]?.name, `hint ${no}`).toMatch(/^Save Station/);
        }
        /* the two rooms the story goes by where no hint does */
        expect(rooms.get('space-pirate-frigate')?.[25]?.name).toBe('Reactor Core');
        expect(rooms.get('impact-crater')?.[11]?.name).toBe('Metroid Prime Lair');
    }, BUILD_TIMEOUT_MS);

    it('names its worlds as the game does', () => {
        const disc = openDisc();
        for (const world of PRIME_WORLDS) {
            const pak = openPak(disc.open(world.pak));
            const nameId = pak.read('MLVL', world.mlvl).readUInt32BE(8);
            expect(firstString(pak.read('STRG', nameId)), world.id).toBe(world.name);
        }
    }, BUILD_TIMEOUT_MS);

    it('builds the lists, every row with a name and a pin its map has', () => {
        const input = discInput();
        const [out] = primeExtractor().buildAsset('lists', [input]);
        if (out?.kind !== 'notes') throw new Error('no lists');
        const lists = z.record(z.array(CollectibleEntrySchema)).parse(JSON.parse(out.json));
        expect(Object.fromEntries(Object.entries(lists).map(([k, rows]) => [k, rows.length]))).toEqual({
            rooms: LISTED_ROOMS,
            missiles: pickupsOf('missiles'),
            'energy-tanks': pickupsOf('energy-tanks'),
            'power-bombs': pickupsOf('power-bombs'),
            artifacts: pickupsOf('artifacts'),
        });
        for (const [key, rows] of Object.entries(lists)) expect(new Set(rows.map(r => r.id)).size, key).toBe(rows.length);
    }, BUILD_TIMEOUT_MS);
});
