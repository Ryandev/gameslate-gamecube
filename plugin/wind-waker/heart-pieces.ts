/*! Derived from zeldaret/tww (CC0-1.0): the save tables' numbers (d_save.h's dSv_save_c STAGE_* enum), the room a ship leads into (d_stage.h's IkadaGetRoomNoArg0), the letters' registers (d_save_event_flag.inc) and the event each reward sets as it is given (d_a_npc_ji1, d_a_npc_mk, d_a_auction, d_a_npc_bs1, d_a_npc_people, d_a_npc_roten). The events of the givers it hasn't matched (d_a_npc_kg1, d_a_npc_kg2, d_a_npc_bmcon1, d_a_obj_ftree, d_a_npc_kp1) are ids read from the pinned disc's own modules */
import type { CollectibleSet, Condition } from '@mabelguide/sdk';
import { chartSalvagedBy } from './chart-bits.js';
import { chartCollectNo } from './charts.js';
import { deliveryHandedOver, eventBit, letterRead } from './events.js';
import { HEART_PIECES } from './guide/heart-pieces.js';
import { chestPinId, fieldItemPinId } from './pin-ids.js';
import { chestCollectedBy, fieldItemCollectedBy, salvageCollectedBy } from './save-flags.js';

/*
 * The Pieces of Heart checklist, opened from the Link card's Pieces of Heart count as Ocarina of
 * Time's is (the maintainer, 2026-12-15: "I said reference OOT"). Each piece's row is the guide's
 * text (guide/heart-pieces.ts), read taken from the bit the game itself keeps for it:
 *
 * - a chest, or a piece lying on the ground or dug up: its save table's bit, as its map pin reads;
 * - a sunken one: its chart's salvaged bit, or its sector's for a spot no chart marks. It names no
 *   pin: a chart has several spots, and a spot's pin id carries where the disc puts it;
 * - a reward: the event the giver sets in the save as they hand it over;
 * - one that came by post: its letter read; Maggie's: the Moblin's letter handed over.
 *
 * All ids (save tables as the decomp's enum names them, bits, event numbers), never values from
 * the game: the disc's own are matched by the gated disc test (tools/disc.test.ts).
 */

/* dSv_save_c's tables */
const STAGE_SEA = 0x00;
const STAGE_FF = 0x02;
const STAGE_SHIP = 0x0a;
const STAGE_SUBDUNGEON = 0x0c;
const STAGE_SUBDUNGEON_NEW = 0x0d;

export type HeartPieceSlot =
    | { readonly kind: 'chest'; readonly table: number; readonly no: number }
    | { readonly kind: 'fieldItem'; readonly table: number; readonly bit: number }
    /** Treasure Chart no's sunken chest */
    | { readonly kind: 'chart'; readonly no: number }
    /** a sunken spot no chart marks, by its sea sector and its bit there */
    | { readonly kind: 'salvage'; readonly sector: number; readonly bit: number }
    /** an event bit, by the game's 0xBBMM number */
    | { readonly kind: 'event'; readonly no: number }
    /** a letter with the piece in it, by its register's byte */
    | { readonly kind: 'letter'; readonly byte: number }
    /** a delivery handed over, by its number and its item */
    | { readonly kind: 'delivery'; readonly no: number; readonly item: string };

const chest = (table: number, no: number): HeartPieceSlot => ({ kind: 'chest', table, no });
const fieldItem = (table: number, bit: number): HeartPieceSlot => ({ kind: 'fieldItem', table, bit });
const chart = (no: number): HeartPieceSlot => ({ kind: 'chart', no });
const salvage = (sector: number, bit: number): HeartPieceSlot => ({ kind: 'salvage', sector, bit });
const event = (no: number): HeartPieceSlot => ({ kind: 'event', no });
const letter = (byte: number): HeartPieceSlot => ({ kind: 'letter', byte });

/** Where the save keeps each piece, by its guide id. */
export const HEART_PIECE_SLOTS: ReadonlyMap<string, HeartPieceSlot> = new Map<string, HeartPieceSlot>([
    ['angular-isles-top-chest', chest(STAGE_SEA, 0)],
    ['needle-rock-flame-chest', chest(STAGE_SEA, 3)],
    ['greatfish-rock-wall-cave', chest(STAGE_SEA, 6)],
    ['windfall-small-island-chest', chest(STAGE_SEA, 10)],
    ['stone-watcher-lookout-chest', chest(STAGE_SEA, 20)],
    ['fortress-cell-chest', chest(STAGE_FF, 3)],
    /* a submarine's deck names the room of the submarines' stage it leads into (d_stage.h's
     * IkadaGetRoomNoArg0): Six-Eye Reef's room 1, Five-Star Isles' room 0 */
    ['six-eye-reef-submarine', chest(STAGE_SHIP, 0)],
    ['five-star-isles-submarine', chest(STAGE_SHIP, 1)],
    ['bomb-island-magtail-cave', chest(STAGE_SUBDUNGEON, 5)],
    ['star-island-cave-chest', chest(STAGE_SUBDUNGEON, 6)],
    ['pawprint-dome-chest', chest(STAGE_SUBDUNGEON, 26)],
    ['savage-labyrinth-last-floor', chest(STAGE_SUBDUNGEON_NEW, 12)],
    ['outset-pig-dig', fieldItem(STAGE_SEA, 2) /* d_a_tag_kb_item's getItemBitNo */],
    ['headstone-island-seagull-top', fieldItem(STAGE_SEA, 8)],
    ['rock-spire-sunken-chart-2', chart(2)],
    ['southern-fairy-sunken-chart-4', chart(4)],
    ['thorned-fairy-sunken-chart-5', chart(5)],
    ['crescent-moon-sunken-chart-11', chart(11)],
    ['angular-isles-sunken-chart-15', chart(15)],
    ['bomb-island-sunken-chart-20', chart(20)],
    ['diamond-steppe-sunken-chart-23', chart(23)],
    ['pawprint-sunken-chart-30', chart(30)],
    ['forest-haven-sunken-chart-31', chart(31)],
    ['five-star-isles-sunken-chart-33', chart(33)],
    ['three-eye-reef-sunken-chart-38', chart(38)],
    ['seven-star-isles-big-octo', salvage(6, 0)],
    ['rock-spire-golden-gunboats', salvage(16, 0)],
    ['tingle-island-big-octo', salvage(17, 0)],
    ['outset-orca-sword-drill', event(0x0f10)],
    ['windfall-night-auction', event(0x1020)],
    ['windfall-killer-bees', event(0x1340)],
    ['windfall-decorate-town', event(0x1b10)],
    ['windfall-windmill-man', event(0x1b20)],
    ['rock-spire-beedle-ship', event(0x2010)],
    ['windfall-linda-and-anton', event(0x2280)],
    ['spectacle-island-cannon-game', event(0x2508)],
    ['windfall-battleship-game', event(0x2540)],
    ['flight-platform-glide', event(0x2b40)],
    ['forest-haven-korok-trees', event(0x2e20)],
    ['greatfish-goron-last-trade', event(0x3e04)],
    ['dragon-roost-mail-sorting', letter(0xac) /* LETTER_BAITOS_MOM */],
    ['dragon-roost-golden-feathers', letter(0xae) /* LETTER_HOSKITS_GIRLFRIEND */],
    ['forest-haven-father-letter', letter(0xb5) /* LETTER_KOMALIS_FATHER */],
    ['windfall-maggies-letter', { kind: 'delivery', no: 0xf, item: 'moblins-letter' }],
]);

/** The map pin a slot has: only a chest's or a field item's. */
export function findSlotPinId(s: HeartPieceSlot): string | undefined {
    if (s.kind === 'chest') return chestPinId(s.table, s.no);
    if (s.kind === 'fieldItem') return fieldItemPinId(s.table, s.bit);
    return undefined;
}

export function slotCollectedBy(s: HeartPieceSlot): Condition {
    switch (s.kind) {
        case 'chest':
            return chestCollectedBy(s.table, s.no);
        case 'fieldItem':
            return fieldItemCollectedBy(s.table, s.bit);
        case 'chart':
            return chartSalvagedBy(chartCollectNo({ kind: 'treasure', no: s.no }));
        case 'salvage':
            return salvageCollectedBy(s.sector, s.bit);
        case 'event':
            return eventBit(s.no);
        case 'letter':
            return letterRead(s.byte);
        case 'delivery':
            return deliveryHandedOver(s.no, s.item);
    }
}

function getSlot(slots: ReadonlyMap<string, HeartPieceSlot>, id: string): HeartPieceSlot {
    const slot = slots.get(id);
    if (!slot) throw new Error(`wind-waker: no save slot for the piece ${id}`);
    return slot;
}

export function heartPieceChecklist(slots: ReadonlyMap<string, HeartPieceSlot> = HEART_PIECE_SLOTS): CollectibleSet {
    const ids = new Set(HEART_PIECES.map(p => p.id));
    const stray = [...slots.keys()].filter(id => !ids.has(id));
    if (stray.length > 0) throw new Error(`wind-waker: save slots for pieces the guide lacks: ${stray.join(', ')}`);
    return {
        id: 'pieces-of-heart',
        title: 'Pieces of Heart',
        noun: 'Piece of Heart',
        icon: 'heart-piece',
        counter: 'heartPieces',
        entries: HEART_PIECES.map(p => {
            const slot = getSlot(slots, p.id);
            const pinId = findSlotPinId(slot);
            return {
                id: p.id,
                name: p.name,
                locationName: p.locationName,
                where: p.where,
                ...(p.needItems.length > 0 ? { needItems: [...p.needItems] } : {}),
                ...(pinId === undefined ? {} : { pinId }),
                collectedBy: slotCollectedBy(slot),
            };
        }),
    };
}
