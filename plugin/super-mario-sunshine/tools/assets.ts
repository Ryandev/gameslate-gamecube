import { guard, guardNotNull, isCoreInput, type AssetList, type AssetOutput, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { readArchive } from '../../gamecube/rarc.js';
import { buildCreatureNotes, CREATURE_NOTES } from '../guide/creature-notes.js';
import { episodesIn, PLACES, SUNSHINE_US_BUILD, type Place } from '../stages.js';
import { BLUE_COIN_LISTS, blueCoinLists } from './blue-coins.js';
import { buildCreaturePictures, yoshiPicture } from './creature-pictures.js';
import { readDol } from './dol.js';
import { buildIcons } from './icons.js';
import { buildPlace } from './maps.js';
import { buildPeoplePictures } from './people-pictures.js';
import { objectFiles, partModels } from './object-models.js';
import { stageScenes } from './scene.js';
import { placedThings, type ModelTables, type PlacedThing } from './scenery.js';

/*
 * What Build makes from the player's own disc image: a map for each place, and the enemies' cards and pictures. Nothing here is
 * committed: every shape, picture and place is the disc's.
 */

const MAP = 'map.';
const ICONS = 'icons';
const CREATURE_PICTURES = 'enemy-pictures';
const PEOPLE_PICTURES = 'people-pictures';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;
/* where a disc says its program starts; every other file on it lies past the program */
const PROGRAM_AT = 0x420;
const PROGRAM_BYTES = 0x3f0100;

const findImage = (inputs: readonly InputFile[]): InputFile | undefined => inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === SUNSHINE_US_BUILD);
const sceneFile = (scene: string): string => `data/scene/${scene}.szs`;
const SCENE_LIST = 'data/stageArc.bin';
const scenesOf = (disc: GcDisc): (string | undefined)[][] => stageScenes(disc.read(SCENE_LIST));

export function modelTables(image: InputFile): ModelTables {
    const word = image.read(PROGRAM_AT, 4);
    const at = ((word[0] ?? 0) << 24) | ((word[1] ?? 0) << 16) | ((word[2] ?? 0) << 8) | (word[3] ?? 0);
    const dol = readDol(image.read(at, PROGRAM_BYTES));
    return { objects: objectFiles(dol), parts: partModels(dol) };
}

/** What each scene of a place puts there. */
function scenesPut(disc: GcDisc, place: Place, scenes: readonly (string | undefined)[]): Map<number, readonly PlacedThing[]> {
    const placedIn = new Map<string, readonly PlacedThing[]>();
    const episodes = new Map<number, readonly PlacedThing[]>();
    for (const episode of episodesIn(place, scenes.length)) {
        const scene = scenes[episode];
        if (scene === undefined) continue;
        const things = placedIn.get(scene) ?? placedThings(readArchive(disc.read(sceneFile(scene))));
        placedIn.set(scene, things);
        episodes.set(episode, things);
    }
    return episodes;
}

export function buildFromDisc(disc: GcDisc, image: InputFile, place: Place): AssetOutput[] {
    const scenes = scenesOf(disc)[place.stage] ?? [];
    const episodes = scenesPut(disc, place, scenes);
    const drawn = scenes[place.drawn];
    guardNotNull(drawn, () => `the disc has no scene ${place.drawn} of stage ${place.stage}`);
    return buildPlace({ place, drawn: readArchive(disc.read(sceneFile(drawn))), episodes, tables: modelTables(image) });
}

export const sunshineExtractor = (): AssetExtractor => ({
    listAssets(inputs): AssetList {
        const image = findImage(inputs);
        if (!image) return { assets: [], notes: ['No Super Mario Sunshine disc image here: a plain .iso or .gcm of the US version (GMSE01).'] };
        const scenes = scenesOf(openGcDisc(image));
        /* the list is seen before a place has been, so a hidden one gives its number, not its name */
        return { assets: [{ id: ICONS, label: 'Pictures: coins, Shine Sprites, nozzles and Yoshi' }, { id: CREATURE_NOTES, label: 'How to beat each enemy' }, { id: CREATURE_PICTURES, label: 'Pictures of the enemies' }, { id: PEOPLE_PICTURES, label: 'Pictures of the people' }, { id: BLUE_COIN_LISTS, label: 'The blue coins by place' }, ...PLACES.filter(p => scenes[p.stage]?.[p.drawn] !== undefined).map(p => ({ id: `${MAP}${p.id}`, label: p.secret ? `Map: stage ${p.stage}` : `Map: ${p.name}`, locations: [p.id] }))], notes: [] };
    },
    buildAsset(id, inputs) {
        const image = findImage(inputs);
        guardNotNull(image, 'the Super Mario Sunshine disc image is gone');
        if (id === CREATURE_NOTES) return [buildCreatureNotes()];
        if (id === CREATURE_PICTURES) return buildCreaturePictures(openGcDisc(image));
        if (id === PEOPLE_PICTURES) return buildPeoplePictures(openGcDisc(image));
        if (id === BLUE_COIN_LISTS) {
            const disc = openGcDisc(image);
            const scenes = scenesOf(disc);
            return [blueCoinLists(place => scenesPut(disc, place, scenes[place.stage] ?? []))];
        }
        if (id === ICONS) {
            const disc = openGcDisc(image);
            return [...buildIcons(disc), yoshiPicture(disc)];
        }
        const place = PLACES.find(p => id === `${MAP}${p.id}`);
        guard(place !== undefined, () => `Super Mario Sunshine has no part ${id}`);
        return buildFromDisc(openGcDisc(image), image, place);
    },
});
