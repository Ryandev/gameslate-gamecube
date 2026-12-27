/*! Derived from zeldaret/tww (CC0-1.0): who gives what and when: d_a_npc_tt.cpp (Tott), d_a_npc_rsh1.cpp (Zunari's shop, countShop), d_a_npc_roten.cpp (the traders, l_item_dat), d_a_npc_ho.cpp (Mrs. Marie), the object names (d_stage.cpp's l_objectName) */
import type { Condition, RowPin } from '@gameslate/sdk';
import { bagCountId } from '../bags.js';
import { deliveryReceived } from '../events.js';
import { placeId } from '../places.js';
import { BATON_HELD, BOSS_BEATEN, BOW_HELD, FIRE_AND_ICE_HELD, held } from './conditions.js';
import { spotPinId, STEP_SPOTS, type Spot, type StepSpot } from './step-spots.js';

/*
 * Where each side quest's next part is, for its Show on map (TWW-81): the person or the door it needs next, found on
 * the player's disc like a step's spot. Where the save shows there is nowhere to go yet there is no button, and the
 * quest's own steps say what is missing. A pin says nothing its row doesn't.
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

/** Mrs. Marie's first present, for her first twenty pendants (dItemNo 0x9C). */
export const DEED_GIVEN = deliveryReceived(0x10);

/** The quests on Windfall are named once he has bought the sail there, the school's once he has had a pendant. */
export const WINDFALL_SEEN = held('sail');
export const PENDANT_FOUND: Condition = { any: [{ has: 'joy-pendant' }, DEED_GIVEN] };

const ARMOUR = held('magic-armor');

/** Each spot, by its pin's id without `spot_`. */
export const SIDE_SPOTS: ReadonlyMap<string, SideSpot> = new Map<string, SideSpot>([
    ['tott', { spot: on(WINDFALL, [{ actor: 'Tt' }]), label: 'The Song of Passing', done: held('song-of-passing'), revealWhen: BATON_HELD }],
    ['jail', { spot: on(WINDFALL, [{ door: 'Pnezumi' }]), label: 'Windfall’s jail', done: { all: [held('picto-box'), held('tingle-tuner')] }, revealWhen: WINDFALL_SEEN }],
    ['lenzo', { spot: on(WINDFALL, [{ door: 'Ocmera' }]), label: 'Lenzo’s house', done: held('deluxe-picto-box'), revealWhen: WINDFALL_SEEN }],
    ['zunari', { spot: on(WINDFALL, [{ actor: 'Rsh1' }]), label: 'Zunari’s shop', done: ARMOUR }],
    ['trader_bomb', { spot: on('Bomb Island', TRADERS), label: 'Bomb Island’s trader', done: ARMOUR }],
    ['trader_greatfish', { spot: on('Greatfish Isle', TRADERS), label: 'Greatfish Isle’s trader', done: ARMOUR }],
    ['school', { spot: on(WINDFALL, [{ door: 'Nitiyou' }]), label: 'Mrs. Marie’s school', done: held('heros-charm'), revealWhen: PENDANT_FOUND }],
]);

function goTo(id: string, when?: Condition): RowPin {
    const spot = SIDE_SPOTS.get(id)?.spot ?? STEP_SPOTS.get(id);
    if (!spot) throw new Error(`wind-waker: no spot ${id}`);
    return { ...(when ? { when } : {}), pinId: spotPinId(id), locationId: placeId(spot.place) };
}

const BALLAD_HELD = held('ballad-of-gales');

/** Each side quest's pins, by its id: the first whose `when` holds, so the furthest part comes first. */
export const SIDE_PINS = {
    /* the queen comes out only once his sister is free; the wind god answers to the bow */
    'fire-and-ice-arrows': [
        goTo('fire_and_ice_arrows', { all: [BALLAD_HELD, BOW_HELD, BOSS_BEATEN.helmarocKing, { not: FIRE_AND_ICE_HELD }] }),
        goTo('ballad_of_gales', { all: [BOW_HELD, { not: BALLAD_HELD }] }),
    ],
    'song-of-passing': [goTo('tott')],
    'tingle-tuner': [goTo('jail')],
    'deluxe-picto-box': [goTo('lenzo', held('picto-box')), goTo('jail')],
    /* every trader swaps the first flower for the second; only Greatfish Isle's swaps that for a third thing */
    'magic-armor': [
        goTo('zunari', THREE_GOODS),
        goTo('trader_greatfish', { has: 'sea-flower' }),
        goTo('trader_bomb', { has: 'town-flower' }),
        goTo('zunari', held('delivery-bag')),
    ],
    /* she takes every pendant he has and keeps count */
    'heros-charm': [goTo('school', { counter: bagCountId('joy-pendant'), gte: 1 })],
} satisfies Record<string, RowPin[]>;
