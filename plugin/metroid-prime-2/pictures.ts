import { pictureId, type NamedModel } from '../metroid/pictures.js';
import { namePickup, pickupsIn } from './pickups.js';
import { PRIME2_WORLD_IDS } from './worlds.js';

/*
 * What has a picture, by its id: everything there is to pick up, and two of the things Samus starts with.
 * Her first visors, her suit and the Charge Beam have no model of their own, nor has what she is given: the
 * translators and the Energy Transfer Module.
 */
export const STARTING_MODELS: Readonly<Record<string, NamedModel>> = {
    'power-beam': { pak: 'TestAnim.pak', name: 'CinematicGunPower' },
    'morph-ball': { pak: 'TestAnim.pak', name: 'SamusBallCMDL' },
};

/** Each pickup's picture, and the words its pins have. */
export const PICKUP_PICTURES: ReadonlyMap<string, string> = new Map(
    PRIME2_WORLD_IDS.flatMap(pickupsIn).map(p => {
        const named = namePickup(p);
        return [pictureId(named), named.name];
    }),
);

export const PICTURED: ReadonlySet<string> = new Set([...PICKUP_PICTURES.keys(), ...Object.keys(STARTING_MODELS)]);
