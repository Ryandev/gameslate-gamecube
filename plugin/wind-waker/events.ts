/*! Derived from zeldaret/tww (CC0-1.0): the save's event bits and registers (d_save.cpp's dSv_event_c onEventBit, isEventBit and getEventReg, d_save_event_flag.inc's numbers), a letter's states (d_letter.cpp) and the deliveries received (d_save.cpp's dSv_player_get_bag_item_c isReserve and isBeast, d_item.cpp's item_func_mo_letter and its spoils' own) */
import type { Bytes, Condition } from '@mabelguide/sdk';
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
 *   delivery itself has left the bag. `spoilsGot` is the byte beside it, the same for the spoils: a
 *   bag's slot empties with its last spoil (d_meter.cpp), and an old boss's rematch swaps the bags
 *   and not this.
 */

/** The bytes of mFlags some condition reads, each with what reads it. Add only at the end: the
 * maps a player has built hold a byte's place here (a Great Fairy's pin). */
export const EVENT_BYTES: readonly number[] = [
    0x0f /* Orca */, 0x10 /* the auction */, 0x13 /* the Killer Bees */, 0x1b /* the town's windmill and decorations */,
    0x20 /* Beedle's special offer */, 0x22 /* Linda and Anton */, 0x25 /* the two shooting games */,
    0x2b /* the birdman's glide */, 0x2e /* the withered trees */, 0x3e /* the traders */,
    0x30 /* the Great Fairies' fountains */, 0x31 /* the Big Octo's Great Fairy */,
    0xac /* Baito's mother's letter */, 0xae /* Hoskit's girlfriend's letter */, 0xb5 /* Komali's father's letter */,
    0x0e /* the girl in the woods */, 0x14 /* the pearls set */, 0x1e /* the tower raised */, 0x21 /* the pirates' password */,
    0x16 /* the sages' songs played */, 0x2c /* the barrier cut */, 0x32 /* the old bosses again */, 0x40 /* the last fight reached */,
    0x3f /* the last fight won */, 0x0c /* the Song of Passing learned */,
    0xc0 /* the Joy Pendants given to Mrs. Marie */, 0xc4 /* Lenzo's pictures */,
    0x0a /* Greatfish Isle reached */, 0x0b /* Tingle freed */,
    0x2d /* Zelda awake */, 0x38 /* the castle left, and seen again with Tetra */,
    0x18 /* the sea again with Zelda awake */,
];
export const EVENTS_SET = 'events';
export const DELIVERIES_SET = 'deliveries';
export const SPOILS_GOT_SET = 'spoilsGot';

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

/** An event register above nought (getEventReg), by its byte: any of its bits. */
const registerStarted = (byte: number): Condition => ({ bit: { set: EVENTS_SET, index: EVENT_BYTES.indexOf(byte), mask: 0xff } });

/** Mrs. Marie has been given a Joy Pendant (d_a_npc_ho.cpp, receivePendant): she takes one first, whatever he holds. */
export const PENDANT_GIVEN = registerStarted(0xc0);

/** Lenzo has his three pictures (d_a_npc_photo.cpp): his register, a count of 0 to 6 in three bits, is at 6. */
export const LENZO_PICTURES_DONE: Condition = { all: [eventBit(0xc404), eventBit(0xc402)] };

/** A letter taken from the postbox and read (dLetter_isRead), with whatever came in it: its
 * register, by the register's byte, at 3. */
export const letterRead = (byte: number): Condition => ({ all: LETTER_BITS.map(b => eventBit((byte << 8) | b)) });

/** A delivery ever received (isGetItemReserve). */
export const deliveryReceived = (no: number): Condition => ({ bit: { set: DELIVERIES_SET, index: no >> 3, mask: 1 << (no & 7) } });

/** A spoil ever got (isGetItemBeast), by its place in the bag's own order (dBeastIdx). */
export const spoilGot = (no: number): Condition => ({ bit: { set: SPOILS_GOT_SET, index: 0, mask: 1 << no } });

/** A delivery received and no longer in the Delivery Bag: handed over. */
export const deliveryHandedOver = (no: number, item: string): Condition => ({ all: [deliveryReceived(no), { not: { has: item } }] });

/** An event bit, from the bytes at SAVE_BITS_AT, for a count the decoder makes itself. */
export const isEventSet = (saveBits: Bytes, no: number): boolean => (saveBits.readUInt8(O.event - SAVE_BITS_AT + (no >> 8)) & no & 0xff) !== 0;

/**
 * The story's scenes, by the event each writes (the walkthrough's ticks, TWW-68). Read off the
 * code that sets them, not yet watched in play: d_a_tag_event.cpp (the girl found, the password
 * overheard), the event manager (the first fortress left), d_a_obj_doguu.cpp (the pearls and the
 * tower), d_a_npc_md.cpp and d_a_npc_cb1.cpp (each sage's song), d_a_obj_barrier.cpp, the bosses'
 * own deaths in their rematches, and the scenes of the last two fights. Greatfish Isle's is the one
 * its island's own tag sets (d_a_tag_island.cpp), Tingle's the end of his rescue (d_a_npc_tc.cpp).
 * The castle's: d_a_warphr.cpp (the light taken up), d_a_npc_zl1.cpp (the courtyard, as Link stands
 * in it), the disc's own list of the sword's chamber (awake_zelda), and the fire there going out.
 */
export const STORY_EVENTS = {
    /* d_a_npc_tt.cpp, once the dancer's tune is played back to him */
    passingLearned: 0x0c40,
    girlFound: 0x0e20,
    fortressLeft: 0x0f80,
    dinsPearlSet: 0x1480,
    faroresPearlSet: 0x1440,
    nayrusPearlSet: 0x1410,
    towerRaised: 0x1e40,
    /* only then are the pirates and their ship at Windfall (d_a_tag_event.cpp, getLayerNo) */
    greatfishReached: 0x0a02,
    passwordHeard: 0x2110,
    lyricPlayed: 0x1620,
    ariaPlayed: 0x1610,
    /* without it he isn't on his island (d_a_npc_tc.cpp, isCreate) */
    tingleFreed: 0x0b80,
    castleLeft: 0x3810,
    courtyardSeen: 0x3804,
    zeldaAwake: 0x2d02,
    /* set as the sea at the Tower of the Gods loads with her awake (d_a_warpdm20.cpp, CreateInit) */
    seaWithZeldaAwake: 0x1820,
    /* the two Darknuts at the pedestal beaten (d_a_obj_firewall, read off the disc's own module: the decomp has it undone) */
    basementWon: 0x2c01,
    barrierCut: 0x2c02,
    gohmaAgain: 0x3240,
    kalleDemosAgain: 0x3220,
    jalhallaAgain: 0x3210,
    molgeraAgain: 0x3208,
    /* the scene before Ganondorf, which only Puppet Ganon's defeat leads to */
    puppetGanonBeaten: 0x4002,
    ganondorfBeaten: 0x3f40,
} as const satisfies Record<string, number>;

/** The streamed event bytes, from the bytes at SAVE_BITS_AT. */
export const eventFlagSet = (saveBits: Bytes): number[] => EVENT_BYTES.map(b => saveBits.readUInt8(O.event - SAVE_BITS_AT + b));

/** The deliveries received, from dSv_player_c's bytes: bit i of the set is delivery i. */
export function deliveryFlagSet(p: Bytes): number[] {
    const word = p.readUInt32BE(O.getBagItem + O.reserveGot);
    return [word & 0xff, (word >>> 8) & 0xff, (word >>> 16) & 0xff, word >>> 24];
}

/** The spoils ever got, from dSv_player_c's bytes: bit i is spoil i. */
export const spoilFlagSet = (p: Bytes): number[] => [p.readUInt8(O.getBagItem + O.beastGot)];
