import { guard, guardNotNull, isCoreInput, type AssetList, type AssetOutput, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { PRIME_US_BUILD } from '../source.js';
import { PRIME_WORLDS, type PrimeWorld } from '../worlds.js';
import { buildWorldMap, readRoomPlaces, readRooms } from './area-map.js';
import { buildLists, LISTS_ID } from './lists.js';
import { openPak } from './pak.js';

/*
 * What Build makes from the player's own disc image: each world's map, and the lists that name
 * rooms. Nothing here is committed: the rooms' shapes, names and pickups' places are the disc's.
 */
const MAP = 'map.';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;

export const findPrimeDisc = (inputs: readonly InputFile[]): InputFile | undefined =>
    inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === PRIME_US_BUILD);

/* a mesh is textured, and these have only colours: a white picture for every triangle to take */
const WHITE_SIDE = 4;
const whiteAtlas = (id: string): AssetOutput => ({
    kind: 'image',
    id,
    width: WHITE_SIDE,
    height: WHITE_SIDE,
    pixels: new Uint8Array(WHITE_SIDE * WHITE_SIDE * 4).fill(255),
    encoding: { format: 'webp', lossless: true },
});

function buildMap(disc: GcDisc, world: PrimeWorld): AssetOutput[] {
    const { location, levels } = buildWorldMap(world, readRooms(openPak(disc.open(world.pak)), world));
    return [
        ...levels.flatMap(({ layer, flat, mesh }): AssetOutput[] => [
            whiteAtlas(layer.id),
            { kind: 'mesh', id: layer.id, data: mesh, atlas: layer.id },
            { kind: 'floorplan', id: layer.id, drawing: flat },
        ]),
        { kind: 'location', id: world.id, location },
    ];
}

const buildListsFile = (disc: GcDisc): AssetOutput => ({
    kind: 'notes',
    id: LISTS_ID,
    json: JSON.stringify(buildLists(PRIME_WORLDS.map(world => ({ world, rooms: readRoomPlaces(openPak(disc.open(world.pak)), world) })))),
});

export const primeExtractor = (): AssetExtractor => ({
    listAssets(inputs): AssetList {
        const disc = findPrimeDisc(inputs);
        if (!disc) return { assets: [], notes: ['No Metroid Prime disc image here: a plain .iso or .gcm of the US disc’s first revision (GM8E01).'] };
        return {
            assets: [
                ...PRIME_WORLDS.map(w => ({ id: `${MAP}${w.id}`, label: `Map: ${w.name}`, locations: [w.id] })),
                { id: LISTS_ID, label: 'Lists: rooms, tanks, expansions and artifacts' },
            ],
            notes: [],
        };
    },
    buildAsset(id, inputs) {
        const file = findPrimeDisc(inputs);
        guardNotNull(file, 'the Metroid Prime disc image is gone');
        const disc = openGcDisc(file);
        if (id === LISTS_ID) return [buildListsFile(disc)];
        const world = PRIME_WORLDS.find(w => id === `${MAP}${w.id}`);
        guard(world !== undefined, `Metroid Prime has no part ${id}`);
        return buildMap(disc, world);
    },
});
