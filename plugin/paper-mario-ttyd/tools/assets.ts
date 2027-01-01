import { Bytes, guard, isCoreInput, type AssetList, type AssetOutput, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import type { RgbaImage } from '../../gamecube/bti.js';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { readTpl } from '../../resident-evil-4/tools/tpl.js';
import { BOSSES } from '../guide/foes.js';
import { PEOPLE } from '../guide/people.js';
import { folderOf, ROOMS, TTYD_US_BUILD, type Room } from '../rooms.js';
import { WORLD_MAP } from '../guide/world.js';
import type { Point3 } from '../units.js';
import { bossPins } from './boss-pins.js';
import { readPlaces } from './cast.js';
import { buildFoeNotes, FOE_NOTES, readFoes } from './foe-notes.js';
import { buildFoePictures, buildPeoplePictures } from './foe-pictures.js';
import { buildIcons } from './icons.js';
import { buildLists, LISTS, listsFile } from './lists.js';
import { readMapFile } from './map-file.js';
import { readItemNames, readItems, readText } from './names.js';
import { lockPins } from './lock-pins.js';
import { middleOf, roomPins } from './pins.js';
import { readRel, type Rel } from './rel.js';
import { buildRoomMap } from './room-map.js';
import { roomThings } from './room-things.js';
import { putAway, roomScripts } from './scripts.js';
import { servicePins } from './service-pins.js';
import { jobPins, stepPins } from './step-pins.js';
import { buildWorldMap } from './world-map.js';

/*
 * What Build makes from the player's own disc image: a map for each room, the menus' pictures, the
 * foes' cards and the checklists. Nothing here is committed: every shape, picture, place and name
 * is the disc's.
 */

const MAP = 'map.';
const ICONS = 'icons';
const FOE_PICTURES = 'foe-pictures';
const PEOPLE_PICTURES = 'people-pictures';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;
const FOLDER = 'm/';

const findImage = (inputs: readonly InputFile[]): InputFile | undefined => inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === TTYD_US_BUILD);

/** A map's textures by name, each unpacked when it is first asked for. */
export function texturesOf(disc: GcDisc, folder: string, names: readonly string[]): (name: string) => RgbaImage | undefined {
    const file = `${folder}/t`;
    const pictures = disc.files.has(file) ? readTpl(disc.read(file)) : [];
    return name => pictures[names.indexOf(name)]?.();
}

/** A room's script, from its area's program; Glitzville's arena has one of its own. */
export function scriptOf(disc: GcDisc, id: string, map: string): { rel: Rel; script: number } {
    const area = id.slice(0, id.indexOf('_'));
    for (const file of [`rel/${area}.rel`, `rel/${area}2.rel`].filter(f => disc.files.has(f))) {
        const rel = readRel(disc.read(file));
        const script = roomScripts(rel).get(map);
        if (script !== undefined) return { rel, script };
    }
    throw new Error(`${id} has no script`);
}

/** Where a room's own file puts each who may stand in it: a room nobody does has none. */
function placesIn(disc: GcDisc, folder: string): ReadonlyMap<string, Point3> {
    const file = `${folder}/s`;
    if (!disc.files.has(file)) return new Map();
    const bytes = disc.read(file);
    return readPlaces(new Bytes(bytes).toString('latin1', 0, bytes.length));
}

export function buildRoom(disc: GcDisc, image: InputFile, room: Room): AssetOutput[] {
    const folder = folderOf(room.id);
    const map = readMapFile(disc.read(`${folder}/d`));
    const { rel, script } = scriptOf(disc, room.id, folder.slice(FOLDER.length));
    const pins = roomPins({ room: room.id, rel, script, drawn: map.drawn, walked: map.walked, itemNames: readItemNames(disc, image) });
    const bosses = BOSSES.some(b => b.room === room.id) ? bossPins({ room: room.id, rel, script, middle: middleOf(map.walked) ?? [0, 0, 0] }, readFoes(readText(disc, image))) : [];
    const spots = { room: room.id, rel, script, file: placesIn(disc, folder), drawn: map.drawn, walked: map.walked, pins };
    return buildRoomMap({ room, map, away: putAway(rel, script), pins: [...bosses, ...pins, ...servicePins(spots), ...stepPins(spots), ...jobPins(spots), ...lockPins(spots)], things: roomThings(spots), texture: texturesOf(disc, folder, map.textures) });
}

const roomsOn = (disc: GcDisc): Room[] => ROOMS.filter(r => disc.files.has(`${folderOf(r.id)}/d`));

/** The parts that are no room's. */
const PARTS: Readonly<Record<string, { label: string; build: (disc: GcDisc, image: InputFile) => AssetOutput[] }>> = {
    [ICONS]: { label: 'Pictures of what you carry', build: (disc, image) => buildIcons(disc, readItems(readText(disc, image))) },
    [FOE_NOTES]: { label: 'Notes on the enemies', build: (disc, image) => [buildFoeNotes(disc, readText(disc, image))] },
    [FOE_PICTURES]: {
        label: 'Pictures of the enemies',
        build(disc, image) {
            const text = readText(disc, image);
            return buildFoePictures(disc, text, readFoes(text));
        },
    },
    [PEOPLE_PICTURES]: { label: 'Pictures of the people', build: (disc, image) => buildPeoplePictures(disc, readText(disc, image), PEOPLE) },
    [WORLD_MAP]: { label: 'The painted map of the world', build: (disc, image) => buildWorldMap(disc, readText(disc, image)) },
    [LISTS]: {
        label: 'Checklists',
        build(disc, image) {
            const items = readItems(readText(disc, image));
            const itemNames = items.map(i => i.name);
            const rooms = roomsOn(disc).map(room => {
                const { rel, script } = scriptOf(disc, room.id, folderOf(room.id).slice(FOLDER.length));
                /* a list needs no doors and no shelves, so no shapes are read */
                return { room, pins: roomPins({ room: room.id, rel, script, drawn: [], walked: [], itemNames }) };
            });
            return [listsFile(buildLists(rooms, items))];
        },
    },
};

export const ttydExtractor = (): AssetExtractor => ({
    listAssets(inputs): AssetList {
        const image = findImage(inputs);
        if (!image) return { assets: [], notes: ['No Paper Mario: The Thousand-Year Door disc image here: a plain .iso or .gcm of the US version (G8ME01).'] };
        const disc = openGcDisc(image);
        /* the list is seen before a room has been, so it gives the room's code, not its name */
        const parts = Object.entries(PARTS).map(([id, { label }]) => ({ id, label }));
        return { assets: [...parts, ...roomsOn(disc).map(r => ({ id: `${MAP}${r.id}`, label: `Map: ${r.id}`, locations: [r.id] }))], notes: [] };
    },
    buildAsset(id, inputs) {
        const image = findImage(inputs);
        const room = ROOMS.find(r => id === `${MAP}${r.id}`);
        const part = Object.hasOwn(PARTS, id) ? PARTS[id] : undefined;
        guard(room !== undefined || part !== undefined, () => `Paper Mario: The Thousand-Year Door has no part ${id}`);
        guard(image !== undefined, 'the Paper Mario: The Thousand-Year Door disc image is gone');
        const disc = openGcDisc(image);
        return room ? buildRoom(disc, image, room) : (part?.build(disc, image) ?? []);
    },
});
