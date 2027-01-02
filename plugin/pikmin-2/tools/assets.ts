import { guard, guardNotNull, isCoreInput, type AssetList, type InputFile, type MapLandmark } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { getArchiveFile, readArchive } from '../../gamecube/rarc.js';
import { drawnTwice } from '../../wind-waker/tools/model-scenery.js';
import { buildCreatureNotes, CREATURE_LABELS, CREATURE_NOTES } from '../guide/creature-notes.js';
import { AREAS, PIKMIN2_US_BUILD, type Area } from '../stages.js';
import { readGrid, readWater } from './collision.js';
import { readCreatureData } from './creature-data.js';
import { ITEM_LIST, textOf, TREASURE_LIST } from './lists.js';
import { buildArea, type AreaFiles } from './maps.js';
import { buildDrawn } from './drawn.js';
import { buildPictures } from './pictures.js';
import { areaPins, type Loads } from './pins.js';
import { readLoads, readPlaces, readWays, type Placed } from './places.js';
import { thingsIn } from './things.js';

/*
 * What Build makes from the player's own disc image: a map for each area above ground, and the
 * game's small pictures. Nothing here is committed: every shape, picture and place is the disc's.
 */

const MAP = 'map.';
const PICTURES = 'pictures';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;
const PLACES = 'user/Abe/map';
const LEVELS = 'user/Kando/map';
/* what is always there, and what is there on the first visit; the files for some days only hold creatures and plants */
const LISTS = ['defaultgen.txt', 'initgen.txt'] as const;

const findImage = (inputs: readonly InputFile[]): InputFile | undefined => inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === PIKMIN2_US_BUILD);

const loadsIn = (disc: GcDisc): Loads => ({
    treasure: readLoads(textOf(disc.read(TREASURE_LIST))),
    kit: readLoads(textOf(disc.read(ITEM_LIST))),
});

export const placedIn = (disc: GcDisc, area: Area): Placed[] => LISTS.flatMap(file => readPlaces(textOf(disc.read(`${PLACES}/${area.folder}/${file}`))));
export const pinsOf = (disc: GcDisc, area: Area): MapLandmark[] => areaPins(area, placedIn(disc, area), loadsIn(disc));

export function filesOf(disc: GcDisc, area: Area): AreaFiles {
    const level = readArchive(disc.read(`${LEVELS}/${area.folder}/arc.szs`));
    const shapes = readArchive(disc.read(`${LEVELS}/${area.folder}/texts.szs`));
    return {
        area,
        model: drawnTwice(getArchiveFile(level, 'model.bmd')),
        collision: readGrid(getArchiveFile(shapes, 'grid.bin'), getArchiveFile(shapes, 'mapcode.bin')),
        waters: readWater(textOf(getArchiveFile(shapes, 'waterbox.txt'))),
        ways: readWays(textOf(disc.read(`${PLACES}/${area.folder}/route.txt`))),
        pins: pinsOf(disc, area),
        things: thingsIn(area.id, placedIn(disc, area)),
    };
}

export const pikmin2Extractor = () => ({
    listAssets(inputs: readonly InputFile[]): AssetList {
        const image = findImage(inputs);
        if (!image) return { assets: [], notes: ['No Pikmin 2 disc image here: a plain .iso or .gcm of the US version (GPVE01).'] };
        return { assets: [...AREAS.map(a => ({ id: `${MAP}${a.id}`, label: `Map: ${a.name}`, locations: [a.id, ...a.caves.map(c => c.id)] })), { id: CREATURE_NOTES, label: 'How to beat each creature' }, { id: PICTURES, label: 'Pictures: creatures, treasures, captains and the screen' }], notes: [] };
    },
    buildAsset(id: string, inputs: readonly InputFile[]) {
        const image = findImage(inputs);
        guardNotNull(image, 'the Pikmin 2 disc image is gone');
        if (id === CREATURE_NOTES) return [buildCreatureNotes(readCreatureData(openGcDisc(image), CREATURE_LABELS.keys()))];
        if (id === PICTURES) return [...buildPictures(openGcDisc(image)), ...buildDrawn(openGcDisc(image))];
        const area = AREAS.find(a => id === `${MAP}${a.id}`);
        guard(area !== undefined, () => `Pikmin 2 has no part ${id}`);
        return buildArea(filesOf(openGcDisc(image), area));
    },
}) satisfies AssetExtractor;
