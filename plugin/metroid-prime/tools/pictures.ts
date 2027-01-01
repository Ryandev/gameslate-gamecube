import type { AssetOutput } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { findPlaced, namedModel, onePerPicture, pictureOf, signPicture } from '../../metroid/models/item-pictures.js';
import { pictureId, SIGNS, SIGNS_PAK } from '../../metroid/pictures.js';
import { allPickups, namePickup } from '../pickups.js';
import { STARTING_MODELS } from '../pictures.js';
import { PRIME_WORLDS } from '../worlds.js';
import { openPrimePak, parseMlvl } from './pak.js';
import { FORMAT } from './room-file.js';
import { readPickups } from './script.js';

/** Every item's picture, from the first pickup of it, world by world so that one archive is open at a time. */
export function buildPictures(disc: GcDisc): AssetOutput[] {
    const first = [...onePerPicture(allPickups(), p => pictureId(namePickup(p.pickup)))];
    const found = PRIME_WORLDS.flatMap(world => {
        const here = first.filter(([, p]) => p.worldId === world.id);
        if (here.length === 0) return [];
        const pak = openPrimePak(disc.open(world.pak));
        const { rooms } = parseMlvl(pak.read('MLVL', world.mlvl));
        return here.map(([id, { pickup }]) => pictureOf(id, { pak, model: findPlaced(readPickups(pak.open('MREA', rooms[pickup.room]?.areaId ?? 0)), pickup.object).model }, FORMAT));
    });
    const given = Object.entries(STARTING_MODELS).map(([id, model]) => pictureOf(id, namedModel(openPrimePak(disc.open(model.pak)), model), FORMAT));
    const screens = openPrimePak(disc.open(SIGNS_PAK));
    return [...found, ...given, ...Object.entries(SIGNS).map(([id, name]) => signPicture(id, screens, name))];
}
