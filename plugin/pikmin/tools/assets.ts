import { guard, guardNotNull, isCoreInput, type AssetList, type InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { findBuildId, openGcDisc, type GcDisc } from '../../gamecube/disc.js';
import { buildCreatureNotes, CREATURE_NOTES } from '../guide/creature-notes.js';
import { AREAS, PIKMIN_US_BUILD, type Area } from '../stages.js';
import { readGen } from './gen.js';
import { buildArea } from './maps.js';
import { readMod } from './mod.js';
import { buildPictures } from './pictures.js';
import { areaPins, type PlacedOn } from './pins.js';
import { readDays, readLoads, readWaypoints } from './tables.js';

/*
 * What Build makes from the player's own disc image: a map for each area. Nothing here is
 * committed: every shape, picture and place is the disc's.
 */

const MAP = 'map.';
const PICTURES = 'pictures';
const DISC_EXTENSIONS = /\.(iso|gcm)$/i;
const DATA = 'dataDir';
/* the files for one day only are 0 to 29, and the game starts again at 0 after the last */
const DAYS = 30;

const findImage = (inputs: readonly InputFile[]): InputFile | undefined => inputs.find(f => !isCoreInput(f.name) && DISC_EXTENSIONS.test(f.name) && findBuildId(f) === PIKMIN_US_BUILD);

/** What an area places, file by file, with the days each counts for. */
export function placedIn(disc: GcDisc, area: Area): PlacedOn[] {
    const folder = `${DATA}/stages/${area.places}`;
    const read = (file: string, days: PlacedOn['days']): PlacedOn[] => {
        const path = `${folder}/${file}`;
        /* the game's own list names files the disc hasn't got, and goes on without them */
        return disc.files.has(path) ? [{ things: readGen(disc.read(path)).generators, days }] : [];
    };
    const some = readDays(disc.read(`${DATA}/stages/stages.ini`)).get(area.stage) ?? [];
    return [
        ...read('default.gen', undefined),
        ...read('init.gen', undefined),
        ...some.flatMap(({ file, first, last }) => read(file, [first, last])),
        ...Array.from({ length: DAYS }, (_, day) => read(`${day}.gen`, [day, day])).flat(),
    ];
}

export const pinsOf = (disc: GcDisc, area: Area) => areaPins(area, placedIn(disc, area), readLoads(disc.read(`${DATA}/parms/pelMgr.bin`)));

export const pikminExtractor = () => ({
    listAssets(inputs: readonly InputFile[]): AssetList {
        const image = findImage(inputs);
        if (!image) return { assets: [], notes: ['No Pikmin disc image here: a plain .iso or .gcm of the US version (GPIE01, revision 1).'] };
        return { assets: [...AREAS.map(a => ({ id: `${MAP}${a.id}`, label: `Map: ${a.name}`, locations: [a.id] })), { id: PICTURES, label: 'Pictures of the creatures' }, { id: CREATURE_NOTES, label: 'How to beat each creature' }], notes: [] };
    },
    buildAsset(id: string, inputs: readonly InputFile[]) {
        if (id === CREATURE_NOTES) return [buildCreatureNotes()];
        const image = findImage(inputs);
        guardNotNull(image, 'the Pikmin disc image is gone');
        if (id === PICTURES) return buildPictures(openGcDisc(image));
        const area = AREAS.find(a => id === `${MAP}${a.id}`);
        guard(area !== undefined, () => `Pikmin has no part ${id}`);
        const disc = openGcDisc(image);
        const model = readMod(disc.read(`${DATA}/courses/${area.model}`));
        return buildArea({ area, model, waypoints: readWaypoints(model.trailer), pins: pinsOf(disc, area) });
    },
}) satisfies AssetExtractor;
