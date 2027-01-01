import type { CatalogueItem, PinRule, StepShow } from '@mabelguide/sdk';

/*
 * Which picture goes where: an item's own, and a pickup's on its pin. Made on the player's PC from the
 * pickups' models (models/item-pictures.ts), and never committed.
 */

/** A model the game asks for by its name, and the archive that has it. */
export interface NamedModel {
    readonly pak: string;
    readonly name: string;
}

/** The signs of the game's map screen a step of the story may show, by what the archive of its screens calls each. */
export const SIGNS = { elevator: 'TXTR_ElevatorIcon', 'save-station': 'TXTR_SaveStationIcon' } as const;
export const SIGNS_PAK = 'GGuiSys.pak';

/** What a picture goes by: the item, or the words of an expansion ("Energy Tank"). */
export const pictureId = ({ itemId, name }: { readonly itemId?: string; readonly name: string }): string => itemId ?? name.toLowerCase().replaceAll(' ', '-');

/** Each item that has a picture, with it. */
export const withPictures = (items: readonly CatalogueItem[], pictures: ReadonlySet<string>): CatalogueItem[] => items.map(i => (pictures.has(i.id) ? { ...i, icon: i.id } : i));

/** A pickup's pin is drawn as what it is, by its words. */
export const pictureRules = (named: ReadonlyMap<string, string>): PinRule[] => [...named].map(([id, label]) => ({ id: `picture-${id}`, match: { label }, icon: id }));

const MOST_SHOWN = 2;

export type Sign = keyof typeof SIGNS;

/**
 * What a step of the story is drawn with: the sign of what its words send her to, then what she holds that
 * the step asks for. Never a prize its words leave unnamed.
 */
export function stepShows({ sign, items = [] }: { readonly sign?: Sign | undefined; readonly items?: readonly string[] }, pictures: ReadonlySet<string>): { shows?: StepShow[] } {
    const shows: StepShow[] = [...(sign ? [{ icon: sign }] : []), ...items.filter(id => pictures.has(id)).map(item => ({ item }))];
    return shows.length === 0 ? {} : { shows: shows.slice(0, MOST_SHOWN) };
}
