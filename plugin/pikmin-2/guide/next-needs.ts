import type { Colour, ShipColour } from '../stages.js';

/*
 * Whom the way to a treasure or into a cave takes, beside those who carry: what missions.ts says in
 * words, for the reader to choose by. A gate or a clog that is dealt with already asks for nobody,
 * so at worst something is told of a little later than it could be.
 */

/** Colours the way takes: fire for red, an electric gate for yellow, a clog under water for blue. */
export const TREASURE_HELPERS: Readonly<Partial<Record<string, readonly Colour[]>>> = {
    'treasure-73': ['red'],
    'treasure-62': ['blue'],
    'treasure-44': ['yellow'],
    'treasure-72': ['blue'],
    'treasure-140': ['yellow'],
    'treasure-152': ['yellow', 'blue'],
    'treasure-53': ['blue'],
    'treasure-50': ['yellow', 'blue'],
};

export interface CaveNeeds {
    readonly colours?: readonly Colour[];
    /** what the paper bag before it takes */
    readonly weight?: number;
    readonly blueOnly?: true;
}

export const CAVE_NEEDS: Readonly<Partial<Record<string, CaveNeeds>>> = {
    'subterranean-complex': { colours: ['blue'] },
    'white-flower-garden': { weight: 200 },
    'bulblax-kingdom': { colours: ['yellow'] },
    'gluttons-kitchen': { colours: ['yellow'] },
    'shower-room': { colours: ['yellow', 'blue'] },
    'submerged-castle': { colours: ['blue'], blueOnly: true },
};

/*
 * Where to make more of the colours that have no Onion, finished or not. The game grows no flower of
 * theirs on the first two sublevels, nor in the cave he meets the colour in, while he has `FLOWERS_STOP`
 * of it or more (PomMgr, Mgr::birth); white is only ever short at none at all.
 */
export const FLOWERS_STOP = 20;
export const FLOWER_CAVES: Readonly<Record<ShipColour, { readonly area: string; readonly cave: string; readonly sublevels: readonly number[] }>> = {
    purple: { area: 'awakening-wood', cave: 'hole-of-beasts', sublevels: [2, 4] },
    white: { area: 'awakening-wood', cave: 'white-flower-garden', sublevels: [3] },
};
