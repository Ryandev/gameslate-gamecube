/*! Derived from zeldaret/tww (CC0-1.0): who gives what and when: d_a_npc_tt.cpp (Tott), d_a_npc_rsh1.cpp (Zunari's shop, countShop), d_a_npc_roten.cpp (the traders, l_item_dat), d_a_npc_ho.cpp (Mrs. Marie), the object names (d_stage.cpp's l_objectName) */
import type { Condition, RowPin } from '@mabelguide/sdk';
import { bagCountId, spoilGotBy } from '../bags.js';
import { deliveryReceived, PENDANT_GIVEN } from '../events.js';
import { placeId } from '../places.js';
import { BATON_HELD, BOSS_BEATEN, BOW_HELD, FIRE_AND_ICE_HELD, held } from './conditions.js';
import { spotPinId, STEP_SPOTS, type Spot, type StepSpot } from './step-spots.js';

/*
 * Where each side quest's next part is, for its Show on map (TWW-81): the person or the door it needs next, found on
 * the player's disc like a step's spot. Where the save shows there is nowhere to go yet there is no button, and the
 * quest's own steps say what is missing. A pin says nothing its row doesn't, nor the name of a place, which would make it a "?" until
 * Link has been there.
 */

export interface SideSpot {
    readonly spot: StepSpot;
    readonly label: string;
    /** every quest that goes there is over: the pin ticks */
    readonly done: Condition;
    readonly revealWhen?: Condition;
}

const WINDFALL = 'Windfall Island';
const on = (island: string, find: readonly Spot[]): StepSpot => ({ place: island, island, find: [...find, { island: true }] });
/* which of the three stands on which island is on the disc */
const TRADERS: readonly Spot[] = [{ actor: 'RotenA' }, { actor: 'RotenB' }, { actor: 'RotenC' }];

/** Zunari hands the armour over once three of the twelve goods have been his to sell; the first comes with the bag
 * (countShop), so it takes two of the traders' eleven. */
const TRADED = Array.from({ length: 11 }, (_, i) => deliveryReceived(i + 1));
export const THREE_GOODS: Condition = {
    any: TRADED.slice(0, -1).map((one, i) => ({ all: [one, { any: TRADED.slice(i + 1) }] })),
};

/** Mrs. Marie's first present, for twenty pendants at once after her first (dItemNo 0x9C). */
export const DEED_GIVEN = deliveryReceived(0x10);

/** The quests on Windfall are named once he has the sail or the Picto Box, whichever he gets there first; the
 * school's once he has had a pendant. */
export const WINDFALL_SEEN: Condition = { any: [held('sail'), held('picto-box')] };
export const PENDANT_FOUND: Condition = spoilGotBy('joy-pendant');

const ARMOUR = held('magic-armor');

/** Each spot, by its pin's id without `spot_`. */
export const SIDE_SPOTS: ReadonlyMap<string, SideSpot> = new Map<string, SideSpot>([
    ['tott', { spot: on(WINDFALL, [{ actor: 'Tt' }]), label: 'The Song of Passing', done: held('song-of-passing'), revealWhen: BATON_HELD }],
    ['jail', { spot: on(WINDFALL, [{ door: 'Pnezumi' }]), label: 'Windfall’s jail', done: { all: [held('picto-box'), held('tingle-tuner')] }, revealWhen: WINDFALL_SEEN }],
    ['lenzo', { spot: on(WINDFALL, [{ door: 'Ocmera' }]), label: 'Lenzo', done: held('deluxe-picto-box'), revealWhen: WINDFALL_SEEN }],
    ['zunari', { spot: on(WINDFALL, [{ actor: 'Rsh1' }]), label: 'Zunari’s shop', done: ARMOUR }],
    ['trader_bomb', { spot: on('Bomb Island', TRADERS), label: 'The flower trader', done: ARMOUR }],
    ['trader_greatfish', { spot: on('Greatfish Isle', TRADERS), label: 'The flower trader', done: ARMOUR }],
    ['school', { spot: on(WINDFALL, [{ door: 'Nitiyou' }]), label: 'Mrs. Marie', done: held('heros-charm'), revealWhen: PENDANT_FOUND }],
]);

function goTo(id: string, when?: Condition): RowPin {
    const spot = SIDE_SPOTS.get(id)?.spot ?? STEP_SPOTS.get(id);
    if (!spot) throw new Error(`wind-waker: no spot ${id}`);
    return { ...(when ? { when } : {}), pinId: spotPinId(id), locationId: placeId(spot.place) };
}

const pendants = (n: number): Condition => ({ counter: bagCountId('joy-pendant'), gte: n });

const BALLAD_HELD = held('ballad-of-gales');

/** Each side quest's pins, by its id: the first whose `when` holds, so the furthest part comes first. */
export const SIDE_PINS = {
    /* the queen comes out only once his sister is free; the wind god answers to the bow */
    'fire-and-ice-arrows': [
        goTo('fire_and_ice_arrows', { all: [BALLAD_HELD, BOW_HELD, BOSS_BEATEN.helmarocKing, { not: FIRE_AND_ICE_HELD }] }),
        goTo('ballad_of_gales', { all: [BOW_HELD, { not: BALLAD_HELD }] }),
    ],
    'song-of-passing': [goTo('tott', BATON_HELD)],
    'tingle-tuner': [goTo('jail', WINDFALL_SEEN)],
    'deluxe-picto-box': [goTo('lenzo', held('picto-box')), goTo('jail', WINDFALL_SEEN)],
    /* every trader swaps the first flower for the second; only Greatfish Isle's swaps that for a third thing */
    'magic-armor': [
        goTo('zunari', THREE_GOODS),
        goTo('trader_greatfish', { has: 'sea-flower' }),
        goTo('trader_bomb', { has: 'town-flower' }),
        goTo('zunari', held('delivery-bag')),
    ],
    /* she takes one, then only twenty at once, then every one he has (d_a_npc_ho.cpp, next_msgStatus) */
    'heros-charm': [goTo('school', { any: [{ all: [{ not: PENDANT_GIVEN }, pendants(1)] }, pendants(20), { all: [DEED_GIVEN, pendants(1)] }] })],
} satisfies Record<string, RowPin[]>;
