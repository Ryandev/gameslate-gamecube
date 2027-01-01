import { guard, guardNotNull, isCoreInput, type AssetList, type AssetOutput, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { frameOf } from '../../metroid/draw.js';
import { PRIME2_US_BUILD } from '../source.js';
import { PRIME2_WORLDS, type Prime2World } from '../worlds.js';
import { buildWorldMap, floorsNamed, readRooms, roomsToRead } from './area-map.js';
import { buildLists, LISTS_ID } from './lists.js';
import { CREATURES_ID } from '../../metroid/log/creature-pages.js';
import { LOG_BOOK_ID } from '../../metroid/log/log-list.js';
import { PICTURES_ID } from '../../metroid/models/item-pictures.js';
import { buildCreatures, logBookRows } from './book.js';
import { buildPictures } from './pictures.js';
import { drawFloor, readGround } from '../../metroid/rooms/real-rooms.js';
import { walkAreas } from '../../metroid/rooms/walk-area.js';
import { navsOf, type RoomWays } from '../../metroid/ways.js';
import { readWays } from './ways.js';
import { stacksOf } from '../../metroid/rooms/stacks.js';
import { openPrime2Pak } from './world-files.js';

/*
 * What Build makes from the player's own disc image: each floor of each world's map, a part of its own so
 * that a builder holds one picture at a time; each world's marks; and the lists that name rooms. Nothing
 * here is committed: the rooms' shapes, names and pickups' places are the disc's.
 */
const MAP = 'map.';
const FLOOR = 'floor.';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;

export const findPrime2Disc = (inputs: readonly InputFile[]): InputFile | undefined =>
    inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === PRIME2_US_BUILD);

const roomsOf = (disc: GcDisc, world: Prime2World) => readRooms(openPrime2Pak(disc.open(world.pak)), world);

/** A world's rooms, their ground and its map's floors; of one half alone, its marks don't say where its ways lead. */
function layOut(disc: GcDisc, world: Prime2World, half?: { readonly dark: boolean }) {
    const pak = openPrime2Pak(disc.open(world.pak));
    const placed = readRooms(pak, world);
    const rooms = readGround(pak, half ? placed.filter(r => r.dark === half.dark) : placed, roomsToRead(pak, world));
    const frame = frameOf(placed);
    const ways = half ? new Map<number, RoomWays>() : readWays(pak, world, placed);
    return { pak, rooms, frame, ways, ...buildWorldMap(world, placed, stacksOf(rooms, frame), ways) };
}

/** A world's marks, and the ways between its rooms on each of its floors. */
function buildMarks(disc: GcDisc, world: Prime2World): AssetOutput[] {
    const map = layOut(disc, world);
    const [built, named] = [map.levels.map(l => l.layer.id), floorsNamed(world).map(f => f.id)];
    guard(built.join() === named.join(), () => `${world.name}’s floors are ${built.join(', ')}, not ${named.join(', ')}`);
    const floors = map.levels.map(l => ({ id: l.layer.id, rooms: l.floor.rooms.map(r => r.index) }));
    return [{ kind: 'location', id: world.id, location: map.location }, ...navsOf(world.id, floors, map.ways, walkAreas(map.rooms, map.frame))];
}

function buildFloor(disc: GcDisc, world: Prime2World, id: string): AssetOutput[] {
    const half = floorsNamed(world).find(f => f.id === id);
    guardNotNull(half, () => `${world.name} has no floor ${id}`);
    /* the other half's rooms are never on it, and a room's ground takes a second to read */
    const { pak, rooms, frame, levels } = layOut(disc, world, half);
    const level = levels.find(l => l.layer.id === id);
    guardNotNull(level, () => `${world.name} has no floor ${id}`);
    return drawFloor(pak, rooms, { id, worldId: world.id, floor: level.floor, palette: level.palette, frame });
}

const namedWorlds = (disc: GcDisc) => PRIME2_WORLDS.map(world => ({ world, rooms: roomsOf(disc, world) }));

const buildListsFile = (disc: GcDisc, named = namedWorlds(disc)): AssetOutput => ({
    kind: 'notes',
    id: LISTS_ID,
    json: JSON.stringify({ ...buildLists(named), [LOG_BOOK_ID]: logBookRows(disc, named) }),
});

export const prime2Extractor = (): AssetExtractor => ({
    listAssets(inputs): AssetList {
        if (!findPrime2Disc(inputs)) return { assets: [], notes: ['No Metroid Prime 2: Echoes disc image here: a plain .iso or .gcm of the US disc (G2ME01).'] };
        return {
            assets: [
                ...PRIME2_WORLDS.flatMap(w => [
                    ...floorsNamed(w).map(f => ({ id: `${FLOOR}${f.id}`, label: `Map: ${w.name}, ${f.name}`, locations: [w.id] })),
                    { id: `${MAP}${w.id}`, label: `Map: ${w.name}, its marks`, locations: [w.id] },
                ]),
                { id: LISTS_ID, label: 'Lists: rooms, tanks, expansions, keys and the log book' },
                { id: PICTURES_ID, label: 'Pictures: what there is to pick up' },
                { id: CREATURES_ID, label: 'Creatures: where each lives, and its picture' },
            ],
            notes: [],
        };
    },
    buildAsset(id, inputs) {
        const file = findPrime2Disc(inputs);
        guardNotNull(file, 'the Metroid Prime 2 disc image is gone');
        const disc = openGcDisc(file);
        if (id === LISTS_ID) return [buildListsFile(disc)];
        if (id === PICTURES_ID) return buildPictures(disc);
        if (id === CREATURES_ID) return buildCreatures(disc, namedWorlds(disc));
        const world = PRIME2_WORLDS.find(w => id === `${MAP}${w.id}` || id.startsWith(`${FLOOR}${w.id}-`));
        guard(world !== undefined, `Metroid Prime 2 has no part ${id}`);
        if (id.startsWith(FLOOR)) return buildFloor(disc, world, id.slice(FLOOR.length));
        return buildMarks(disc, world);
    },
});
