import { guard, guardNotNull, isCoreInput, type AssetList, type AssetOutput, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { frameOf, ORANGE } from '../../metroid/draw.js';
import { drawFloor, readGround } from '../../metroid/rooms/real-rooms.js';
import { walkAreas } from '../../metroid/rooms/walk-area.js';
import { navsOf } from '../../metroid/ways.js';
import { readWays } from './ways.js';
import { stacksOf } from '../../metroid/rooms/stacks.js';
import { PRIME_US_BUILD } from '../source.js';
import { PRIME_WORLDS, type PrimeWorld } from '../worlds.js';
import { buildWorldMap, levelsNamed, readRoomPlaces, readRooms, roomsToRead } from './area-map.js';
import { buildLists, LISTS_ID } from './lists.js';
import { CREATURES_ID } from '../../metroid/log/creature-pages.js';
import { LOG_BOOK_ID } from '../../metroid/log/log-list.js';
import { PICTURES_ID } from '../../metroid/models/item-pictures.js';
import { buildCreatures, logBookRows } from './book.js';
import { buildPictures } from './pictures.js';
import { openPrimePak } from './pak.js';

/*
 * What Build makes from the player's own disc image: each floor of each world's map, a part of its
 * own so that a builder holds one picture at a time; each world's marks; and the lists that name
 * rooms. Nothing here is committed: the rooms' shapes, names and pickups' places are the disc's.
 */
const MAP = 'map.';
const FLOOR = 'floor.';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;

export const findPrimeDisc = (inputs: readonly InputFile[]): InputFile | undefined =>
    inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === PRIME_US_BUILD);

/** A world's rooms, their ground and its map's floors. */
function layOut(disc: GcDisc, world: PrimeWorld) {
    const pak = openPrimePak(disc.open(world.pak));
    const placed = readRooms(pak, world);
    const rooms = readGround(pak, placed, roomsToRead(pak, world));
    const frame = frameOf(placed);
    const ways = readWays(pak, world, placed);
    return { pak, rooms, frame, ways, ...buildWorldMap(world, placed, stacksOf(rooms, frame), ways) };
}

function buildFloor(disc: GcDisc, world: PrimeWorld, id: string): AssetOutput[] {
    const { pak, rooms, frame, levels } = layOut(disc, world);
    const level = levels.find(l => l.layer.id === id);
    guardNotNull(level, () => `${world.name} has no floor ${id}`);
    return drawFloor(pak, rooms, { id, worldId: world.id, floor: level.floor, palette: ORANGE, frame });
}

/** A world's marks, and the ways between its rooms on each of its floors. */
function buildMarks(disc: GcDisc, world: PrimeWorld): AssetOutput[] {
    const { rooms, frame, ways, location, levels } = layOut(disc, world);
    const floors = levels.map(l => ({ id: l.layer.id, rooms: l.floor.rooms.map(r => r.index) }));
    return [{ kind: 'location', id: world.id, location }, ...navsOf(world.id, floors, ways, walkAreas(rooms, frame))];
}

const namedWorlds = (disc: GcDisc) => PRIME_WORLDS.map(world => ({ world, rooms: readRoomPlaces(openPrimePak(disc.open(world.pak)), world) }));

const buildListsFile = (disc: GcDisc, named = namedWorlds(disc)): AssetOutput => ({
    kind: 'notes',
    id: LISTS_ID,
    json: JSON.stringify({ ...buildLists(named), [LOG_BOOK_ID]: logBookRows(disc, named) }),
});

export const primeExtractor = (): AssetExtractor => ({
    listAssets(inputs): AssetList {
        const disc = findPrimeDisc(inputs);
        if (!disc) return { assets: [], notes: ['No Metroid Prime disc image here: a plain .iso or .gcm of the US disc’s first revision (GM8E01).'] };
        return {
            assets: [
                ...PRIME_WORLDS.flatMap(w => [
                    ...levelsNamed(w).map(l => ({ id: `${FLOOR}${l.id}`, label: `Map: ${w.name}, ${l.name}`, locations: [w.id] })),
                    { id: `${MAP}${w.id}`, label: `Map: ${w.name}, its marks`, locations: [w.id] },
                ]),
                { id: LISTS_ID, label: 'Lists: rooms, tanks, expansions, artifacts and the log book' },
                { id: PICTURES_ID, label: 'Pictures: what there is to pick up' },
                { id: CREATURES_ID, label: 'Creatures: where each lives, and its picture' },
            ],
            notes: [],
        };
    },
    buildAsset(id, inputs) {
        const file = findPrimeDisc(inputs);
        guardNotNull(file, 'the Metroid Prime disc image is gone');
        const disc = openGcDisc(file);
        if (id === LISTS_ID) return [buildListsFile(disc)];
        if (id === PICTURES_ID) return buildPictures(disc);
        if (id === CREATURES_ID) return buildCreatures(disc, namedWorlds(disc));
        const world = PRIME_WORLDS.find(w => id === `${MAP}${w.id}` || levelsNamed(w).some(l => id === `${FLOOR}${l.id}`));
        guard(world !== undefined, `Metroid Prime has no part ${id}`);
        if (id.startsWith(FLOOR)) return buildFloor(disc, world, id.slice(FLOOR.length));
        return buildMarks(disc, world);
    },
});
