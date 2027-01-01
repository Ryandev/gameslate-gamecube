import { guardNotNull, type AssetOutput } from '@mabelguide/sdk';
import type { Pak } from '../pak.js';
import type { NamedModel } from '../pictures.js';
import type { RoomFormat } from '../rooms/room-file.js';
import { textureCache } from '../rooms/textures.js';
import { read, scratch } from '../rooms/wasm.js';
import { modelPicture } from './model-picture.js';

/*
 * The pictures of what Samus picks up: each pickup's own model, as its room's script names it, and for what
 * she starts with a model the game's archives have a name for. Made on the player's PC, never committed.
 */
export const PICTURES_ID = 'pictures';

/** A model in its archive. */
export interface ModelAt {
    readonly pak: Pak;
    readonly model: number;
}

export const namedModel = (pak: Pak, { name }: NamedModel): ModelAt => ({ pak, model: pak.named('CMDL', name) });

/* larger than any: the whole picture */
const SIGN_SIDE = 256;

/** A sign of the game's own map screen, as it is drawn there. */
export function signPicture(id: string, pak: Pak, name: string): AssetOutput {
    return scratch(() => {
        const { at, width, height } = textureCache(pak)(pak.named('TXTR', name), SIGN_SIDE);
        return { kind: 'image', id, purpose: 'icon', width, height, pixels: read(at, width * height * 4), encoding: { format: 'webp', quality: 90 } };
    });
}

export const pictureOf = (id: string, { pak, model }: ModelAt, format: RoomFormat): AssetOutput => ({
    kind: 'image',
    id,
    purpose: 'icon',
    ...modelPicture(pak, [{ file: pak.read('CMDL', model) }], { format }),
    encoding: { format: 'webp', quality: 90 },
});

/** The first of the pickups found to go by each picture. */
export function onePerPicture<Pickup>(pickups: readonly Pickup[], idOf: (p: Pickup) => string): Map<string, Pickup> {
    const first = new Map<string, Pickup>();
    for (const p of pickups) if (!first.has(idOf(p))) first.set(idOf(p), p);
    return first;
}

/** The pickup of the table in its room, by what its script says of it. */
export function findPlaced<Placed extends { readonly id: number }>(placed: readonly Placed[], object: number): Placed {
    const found = placed.find(p => p.id === object);
    guardNotNull(found, () => `no pickup 0x${object.toString(16)} in its room`);
    return found;
}
