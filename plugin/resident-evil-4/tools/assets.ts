import { guard, isCoreInput, type AssetList, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { RE4_US_BUILD, roomId, ROOMS, WITHOUT_MAP } from '../rooms.js';
import { buildEnemyNotes } from '../guide/enemies.js';
import { buildEnemyPictures } from './enemy-pictures.js';
import { buildItemPictures } from './item-pictures.js';
import { readItemNames } from './names.js';
import { buildRoomMap } from './room-map.js';
import { discOf, readRoom } from './room.js';

/*
 * What Build makes from the player's own two disc images: a map for each room. Nothing here is
 * committed: every shape, picture, place and item's name is the disc's.
 */

const MAP = 'map.';
const PICTURES = 'pictures';
const ENEMIES = 'enemies';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;

/** The discs of the game among the player's files: either, or both. */
export const openRe4Discs = (inputs: readonly InputFile[]): GcDisc[] =>
    inputs.filter(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === RE4_US_BUILD).map(openGcDisc);

export const re4Extractor = (): AssetExtractor => ({
    listAssets(inputs): AssetList {
        const discs = openRe4Discs(inputs);
        if (discs.length === 0) return { assets: [], notes: ['No Resident Evil 4 disc image here: a plain .iso or .gcm of each of the US version’s two discs (G4BE08).'] };
        const mapped = ROOMS.filter(r => !WITHOUT_MAP.has(r.no));
        const here = mapped.filter(r => discOf(discs, r.no));
        return {
            /* the list is seen before a room has been, so it gives the room's number, not its name */
            assets: [
                { id: PICTURES, label: 'Pictures of weapons, keys and treasures', locations: [] },
                { id: ENEMIES, label: 'Pictures of the enemies, and how to beat them', locations: [] },
                ...here.map(r => ({ id: `${MAP}${roomId(r.no)}`, label: `Map: room ${roomId(r.no).slice(1)}`, locations: [roomId(r.no)] })),
            ],
            notes: here.length < mapped.length ? [`${mapped.length - here.length} rooms are on the other disc: put its image here too.`] : [],
        };
    },
    buildAsset(id, inputs) {
        const discs = openRe4Discs(inputs);
        const [first] = discs;
        guard(first !== undefined, 'the Resident Evil 4 disc images are gone');
        if (id === PICTURES) return buildItemPictures(first);
        if (id === ENEMIES) return [...buildEnemyPictures(first), buildEnemyNotes()];
        const room = ROOMS.find(r => id === `${MAP}${roomId(r.no)}`);
        guard(room !== undefined, `Resident Evil 4 has no part ${id}`);
        return buildRoomMap(readRoom(discs, room, readItemNames(first)));
    },
});
