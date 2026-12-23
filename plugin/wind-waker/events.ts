/*! Derived from zeldaret/tww (CC0-1.0): the save's event bits and registers (d_save.cpp's dSv_event_c onEventBit, isEventBit and getEventReg, d_save_event_flag.inc's numbers), a letter's states (d_letter.cpp) and the deliveries received (d_save.cpp's dSv_player_get_bag_item_c isReserve, d_item.cpp's item_func_mo_letter) */
import type { Bytes, Condition } from '@gameslate/sdk';
import { TWW_OFFSETS as O } from './addresses.js';
import { SAVE_BITS_AT } from './save-flags.js';

/*
 * What the save remembers of the people Link has dealt with: the event array (dSv_event_c mFlags,
 * the one the figurines' registers sit in too), and the deliveries he has ever been handed.
 *
 * - An event bit's number is 0xBBMM: byte BB of the array, mask MM. An event register's is the
 *   same shape, its value the bits of byte BB that MM covers.
 * - Only the bytes the pack's conditions name are streamed (`events`, in EVENT_BYTES' order), not
 *   the array's 256.
 * - `deliveries` is mGetBagItem's word of deliveries received: bit i is delivery i, kept once the
 *   delivery itself has left the bag.
 */

/** The bytes of mFlags some condition reads, each with what reads it. Add only at the end: the
 * maps a player has built hold a byte's place here (a Great Fairy's pin). */
export const EVENT_BYTES: readonly number[] = [
    0x0f /* Orca */, 0x10 /* the auction */, 0x13 /* the Killer Bees */, 0x1b /* the town's windmill and decorations */,
    0x20 /* Beedle's special offer */, 0x22 /* Linda and Anton */, 0x25 /* the two shooting games */,
    0x2b /* the birdman's glide */, 0x2e /* the withered trees */, 0x3e /* the traders */,
    0x30 /* the Great Fairies' fountains */, 0x31 /* the Big Octo's Great Fairy */,
    0xac /* Baito's mother's letter */, 0xae /* Hoskit's girlfriend's letter */, 0xb5 /* Komali's father's letter */,
];
export const EVENTS_SET = 'events';
export const DELIVERIES_SET = 'deliveries';

/** An event bit set (isEventBit), by the game's own 0xBBMM number, one bit of MM. */
export function eventBit(no: number): Condition {
    const mask = no & 0xff;
    const index = EVENT_BYTES.indexOf(no >> 8);
    if (index < 0) throw new Error(`wind-waker: event 0x${no.toString(16)}'s byte isn't streamed (EVENT_BYTES)`);
    if (mask === 0 || (mask & (mask - 1)) !== 0) throw new Error(`wind-waker: event 0x${no.toString(16)} isn't one bit`);
    return { bit: { set: EVENTS_SET, index, mask } };
}

/* a letter's register is two bits: 0 not sent, 1 sent, 2 waiting at the postbox, 3 read */
const LETTER_BITS: readonly number[] = [1, 2];

/** A letter taken from the postbox and read (dLetter_isRead), with whatever came in it: its
 * register, by the register's byte, at 3. */
export const letterRead = (byte: number): Condition => ({ all: LETTER_BITS.map(b => eventBit((byte << 8) | b)) });

/** A delivery received (isGetItemReserve) and no longer in the Delivery Bag: handed over. */
export const deliveryHandedOver = (no: number, item: string): Condition => ({
    all: [{ bit: { set: DELIVERIES_SET, index: no >> 3, mask: 1 << (no & 7) } }, { not: { has: item } }],
});

/** An event bit, from the bytes at SAVE_BITS_AT, for a count the decoder makes itself. */
export const isEventSet = (saveBits: Bytes, no: number): boolean => (saveBits.readUInt8(O.event - SAVE_BITS_AT + (no >> 8)) & no & 0xff) !== 0;

/** The streamed event bytes, from the bytes at SAVE_BITS_AT. */
export const eventFlagSet = (saveBits: Bytes): number[] => EVENT_BYTES.map(b => saveBits.readUInt8(O.event - SAVE_BITS_AT + b));

/** The deliveries received, from dSv_player_c's bytes: bit i of the set is delivery i. */
export function deliveryFlagSet(p: Bytes): number[] {
    const word = p.readUInt32BE(O.getBagItem + O.reserveGot);
    return [word & 0xff, (word >>> 8) & 0xff, (word >>> 16) & 0xff, word >>> 24];
}
