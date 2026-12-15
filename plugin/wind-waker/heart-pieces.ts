/*! Derived from zeldaret/tww (CC0-1.0): the save tables' numbers (d_save.h's dSv_save_c STAGE_* enum) */
import type { CollectibleSet } from '@gameslate/sdk';
import { HEART_PIECES } from './guide/heart-pieces.js';
import { chestPinId, fieldItemPinId } from './pin-ids.js';
import { chestCollectedBy, fieldItemCollectedBy } from './save-flags.js';

/*
 * The Pieces of Heart checklist, opened from the Link card's Pieces of Heart count as Ocarina of
 * Time's is (the maintainer, 2026-12-15: "I said reference OOT"). Each piece's row is the guide's
 * text (guide/heart-pieces.ts); a piece the disc's actor lists place (a chest, or one lying on
 * the ground) also points at its map pin and reads taken from the bit that pin reads, as the map's
 * verified kinds do (README, Verification). The rest (rewards, minigames, sunken treasure) have
 * no save bit of their own the pack reads, so they read not tracked, never missing.
 *
 * Each slot is a save table (the stage's STAG save number, named as the decomp's enum names it)
 * and the chest's number or the field item's bit in it: ids, matched to the disc's own pins by
 * the gated disc test (tools/disc.test.ts), never values from the game.
 */

/* dSv_save_c's tables */
const STAGE_SEA = 0x00;
const STAGE_FF = 0x02;
const STAGE_SHIP = 0x0a;
const STAGE_SUBDUNGEON = 0x0c;
const STAGE_SUBDUNGEON_NEW = 0x0d;

export type HeartPieceSlot =
    | { readonly kind: 'chest'; readonly table: number; readonly no: number }
    | { readonly kind: 'fieldItem'; readonly table: number; readonly bit: number };

const chest = (table: number, no: number): HeartPieceSlot => ({ kind: 'chest', table, no });
const fieldItem = (table: number, bit: number): HeartPieceSlot => ({ kind: 'fieldItem', table, bit });

/** Each placed piece's save slot, by its guide id. */
export const HEART_PIECE_SLOTS: ReadonlyMap<string, HeartPieceSlot> = new Map<string, HeartPieceSlot>([
    ['angular-isles-top-chest', chest(STAGE_SEA, 0)],
    ['needle-rock-flame-chest', chest(STAGE_SEA, 3)],
    ['greatfish-rock-wall-cave', chest(STAGE_SEA, 6)],
    ['windfall-small-island-chest', chest(STAGE_SEA, 10)],
    ['headstone-island-seagull-top', fieldItem(STAGE_SEA, 8)],
    ['fortress-cell-chest', chest(STAGE_FF, 3)],
    ['bomb-island-magtail-cave', chest(STAGE_SUBDUNGEON, 5)],
    ['star-island-cave-chest', chest(STAGE_SUBDUNGEON, 6)],
    ['pawprint-dome-chest', chest(STAGE_SUBDUNGEON, 26)],
    ['savage-labyrinth-last-floor', chest(STAGE_SUBDUNGEON_NEW, 12)],
]);

/** The two submarines' Piece of Heart chests (Five-Star Isles' and Six-Eye Reef's): the disc puts
 * both in the submarines' one stage, and no exit or parameter on it says which sea sector enters
 * which room, so neither row names a pin or reads a bit; the gated disc test holds that these
 * are the only Piece of Heart pins without a row. */
export const UNMATCHED_HEART_PIECE_PINS: readonly string[] = [chestPinId(STAGE_SHIP, 0), chestPinId(STAGE_SHIP, 1)];

export const slotPinId = (s: HeartPieceSlot): string =>
    s.kind === 'chest' ? chestPinId(s.table, s.no) : fieldItemPinId(s.table, s.bit);

const slotCollectedBy = (s: HeartPieceSlot) =>
    s.kind === 'chest' ? chestCollectedBy(s.table, s.no) : fieldItemCollectedBy(s.table, s.bit);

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
            const slot = slots.get(p.id);
            return {
                id: p.id,
                name: p.name,
                locationName: p.locationName,
                where: p.where,
                ...(p.needItems.length > 0 ? { needItems: [...p.needItems] } : {}),
                ...(slot ? { pinId: slotPinId(slot), collectedBy: slotCollectedBy(slot) } : {}),
            };
        }),
    };
}
