import { guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { findPlaced, namedModel, onePerPicture, pictureOf, signPicture } from '../../metroid/models/item-pictures.js';
import { pictureId, SIGNS, SIGNS_PAK } from '../../metroid/pictures.js';
import { namePickup, pickupsIn } from '../pickups.js';
import { STARTING_MODELS } from '../pictures.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { FORMAT } from './room-file.js';
import { readPickups } from './script.js';
import { openPrime2Pak, parseMlvl } from './world-files.js';

/** Every item's picture, from the first pickup of it, world by world so that one archive is open at a time. */
export function buildPictures(disc: GcDisc): AssetOutput[] {
    const all = PRIME2_WORLDS.flatMap(world => pickupsIn(world.id).map(pickup => ({ world, pickup })));
    const first = [...onePerPicture(all, p => pictureId(namePickup(p.pickup)))];
    const found = PRIME2_WORLDS.flatMap(world => {
        const here = first.filter(([, p]) => p.world === world);
        if (here.length === 0) return [];
        const pak = openPrime2Pak(disc.open(world.pak));
        const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
        return here.map(([id, { pickup }]) => {
            const { model } = findPlaced(readPickups(pak.open('MREA', rooms[pickup.room]?.areaId ?? 0)), pickup.object);
            guardNotNull(model, () => `${id} has no model`);
            return pictureOf(id, { pak, model }, FORMAT);
        });
    });
    const given = Object.entries(STARTING_MODELS).map(([id, model]) => pictureOf(id, namedModel(openPrime2Pak(disc.open(model.pak)), model), FORMAT));
    const screens = openPrime2Pak(disc.open(SIGNS_PAK));
    return [...found, ...given, ...Object.entries(SIGNS).map(([id, name]) => signPicture(id, screens, name))];
}
