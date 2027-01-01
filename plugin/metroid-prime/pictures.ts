import { pictureId, type NamedModel } from '../metroid/pictures.js';
import { allPickups, namePickup } from './pickups.js';

/*
 * What has a picture, by its id: everything there is to pick up, and two of the four things Samus starts
 * with. Her first two visors have no model on the disc.
 */
export const STARTING_MODELS: Readonly<Record<string, NamedModel>> = {
    'power-beam': { pak: 'NoARAM.pak', name: 'CMDL_InvPowerBeam' },
    /* its breastplate, of the three parts its page has */
    'power-suit': { pak: 'NoARAM.pak', name: 'CMDL_InvPowerSuit2' },
};

/** Each pickup's picture, and the words its pins have. */
export const PICKUP_PICTURES: ReadonlyMap<string, string> = new Map(
    allPickups().map(({ pickup }) => {
        const named = namePickup(pickup);
        return [pictureId(named), named.name];
    }),
);

export const PICTURED: ReadonlySet<string> = new Set([...PICKUP_PICTURES.keys(), ...Object.keys(STARTING_MODELS)]);
