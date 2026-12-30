/*! Derived from zeldaret/tww (CC0-1.0): which event bits are the seven Great Fairies' (d_a_npc_photo.cpp's check of all seven). Which is whose is read from the pinned disc's own d_a_bigelf module (getEventFlag, by the fairy's type), which the decomp hasn't matched */
import type { Bytes, CollectibleSet, Condition } from '@mabelguide/sdk';
import { eventBit, isEventSet } from './events.js';
import { GREAT_FAIRIES, type GreatFairyGuide } from './guide/great-fairies.js';

/*
 * The Great Fairies' checklist. Each fairy sets an event bit of her own in the save as she leaves
 * (d_a_bigelf's getEventFlag picks it by her type, the low byte of her params), so each row reads
 * by itself, whichever of a pair Link met first. The sizes she leaves (the wallet, the bomb bag,
 * the quiver) say only how many of a pair were met.
 *
 * The Queen of Fairies (Fire and Ice Arrows) isn't a Great Fairy upgrade: she stays in the
 * Secrets reference.
 */

export type GreatFairy = GreatFairyGuide & { readonly upgrade: 'wallet' | 'bomb-bag' | 'quiver' | 'magic' };

const isGreatFairy = (f: GreatFairyGuide): f is GreatFairy => f.upgrade !== 'fire-and-ice-arrows';
export const TWW_GREAT_FAIRIES: readonly GreatFairy[] = GREAT_FAIRIES.filter(isGreatFairy);

/** Each fairy's event, by her guide id: her fountain's stage places her type on the disc, and the
 * gated disc test holds each to it. */
export const GREAT_FAIRY_EVENTS: ReadonlyMap<string, number> = new Map([
    ['fairy-northern-fairy-island', 0x3020] /* type 0, Fairy01 */,
    ['fairy-outset-island', 0x3010] /* type 1, Fairy04 */,
    ['fairy-eastern-fairy-island', 0x3008] /* type 2, Fairy02 */,
    ['fairy-southern-fairy-island', 0x3004] /* type 3, Fairy06 */,
    ['fairy-western-fairy-island', 0x3002] /* type 4, Fairy03 */,
    ['fairy-thorned-fairy-island', 0x3001] /* type 5, Fairy05 */,
    ['fairy-two-eye-reef', 0x3180] /* type 6, the Big Octo's */,
]);

function getFairyEvent(id: string): number {
    const event = GREAT_FAIRY_EVENTS.get(id);
    if (event === undefined) throw new Error(`wind-waker: no event for ${id}`);
    return event;
}

/** A Great Fairy met: her row's condition, and her pin's on the sea. */
export const greatFairyMet = (id: string): Condition => eventBit(getFairyEvent(id));

/** How many Great Fairies have been met, from the bytes at SAVE_BITS_AT. */
export const greatFairiesMet = (saveBits: Bytes): number => TWW_GREAT_FAIRIES.filter(f => isEventSet(saveBits, getFairyEvent(f.id))).length;

/* each fairy's picture: her upgrade's first step, as the game draws it; the magic meter has none */
const FAIRY_ICON: Readonly<Record<GreatFairy['upgrade'], string | undefined>> = {
    wallet: 'wallet-1000',
    'bomb-bag': 'bomb-bag-60',
    quiver: 'quiver-60',
    magic: undefined,
};

export function greatFairyChecklist(): CollectibleSet {
    return {
        id: 'great-fairies',
        title: 'Great Fairies',
        noun: 'Great Fairy',
        icon: 'fairy',
        counter: 'greatFairies',
        entries: TWW_GREAT_FAIRIES.map(f => {
            const icon = FAIRY_ICON[f.upgrade];
            return {
                id: f.id,
                name: f.name,
                locationName: `${f.island} (${f.square})`,
                collectedBy: greatFairyMet(f.id),
                where: f.where,
                reward: f.gives,
                ...(f.needItems.length > 0 ? { needItems: [...f.needItems] } : {}),
                ...(icon ? { icon } : {}),
            };
        }),
    };
}
