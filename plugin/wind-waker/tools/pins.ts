/*! Derived from zeldaret/tww (CC0-1.0): a chest's parameters and save table (d_a_tbox.h, d_a_tbox.cpp: getTboxNo, getItemNo, getFuncType, checkOpen), a field item's (d_a_item.h's daItem_prm), a salvage spot's (d_salvage.cpp's daSalvage_prm, dSalvage_control_c::entry) and where each is saved (d_save.cpp: isTbox, isItem, isOceanSvBit) */
import type { MapLandmark } from '@gameslate/sdk';
import { findActorByName, TWW_COLLECTIBLE_PROCS } from '../actors.js';
import { chestCollectedBy, fieldItemCollectedBy, salvageCollectedBy, STAGE_SEA2 } from '../save-flags.js';
import { findTreasureName, getTreasureName, isHeart } from '../treasure.js';
import type { ActorEntry } from './actors.js';

/*
 * Map pins for what a room's actor lists place: the chests (named for what they hold), the
 * Pieces of Heart and Heart Containers left on the ground, the sea's sunken treasure, and the
 * enemies and characters where they spawn. A collectible's pin says which save bit marks it taken,
 * so the map can tick it once the pack reads that bit (evidence.ts).
 */

/* d_a_tbox.cpp's function types that keep their opened bit in the second sea table */
const FUNC_EXTRA_SAVE_INFO = 7;
const FUNC_EXTRA_SAVE_INFO_SPAWN = 8;
const ITEM_NONE = 0xff;
/* a field item's bit at or past this one is the room's zone, which the game forgets on leaving */
const MEMORY_ITEM_BITS = 0x40;
/* daSalvage_prm's fields and kinds (dSalvage_control_c::entry) */
const SALVAGE_KIND_CHART = 0;
const SALVAGE_SAVED_KINDS: ReadonlySet<number> = new Set([2, 3, 4]);
const SALVAGE_NO_BIT = 31;
const SALVAGE_SAVE_BITS = 16;
/* the same creature placed on two story layers at one spot is one pin */
const CREATURE_SAME_SPOT = 100;

const CHEST_NAMES: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.chest.names);
const FIELD_ITEM_NAMES: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.fieldItem.names);
const SALVAGE_NAMES: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.salvage.names);

const worldOf = (a: ActorEntry): [number, number, number] => [
    Math.round(a.x * 10) / 10,
    Math.round(a.y * 10) / 10,
    Math.round(a.z * 10) / 10,
];

/** Where the room's pins are saved: the stage's save table (STAG), and the room's own number. */
export interface PinContext {
    readonly saveTable: number;
    readonly room: number;
}

function chestPin(a: ActorEntry, ctx: PinContext): MapLandmark {
    const no = (a.params >> 7) & 0x1f;
    const func = a.params & 0x7f;
    const table = func === FUNC_EXTRA_SAVE_INFO || func === FUNC_EXTRA_SAVE_INFO_SPAWN ? STAGE_SEA2 : ctx.saveTable;
    const itemNo = (a.angleZ >> 8) & 0xff;
    const name = findTreasureName(itemNo);
    return {
        id: `chest_${table}_${no}`,
        label: name === undefined ? 'Chest' : `${name} Chest`,
        world: worldOf(a),
        kind: 'poi',
        ...(isHeart(itemNo) ? { category: 'heart-pieces' } : { category: 'chests' }),
        collectedBy: chestCollectedBy(table, no),
    };
}

function fieldItemPin(a: ActorEntry, ctx: PinContext): MapLandmark | undefined {
    const itemNo = a.params & 0xff;
    if (!isHeart(itemNo)) return undefined;
    const bit = (a.params >> 8) & 0xff;
    const zoneBit = bit >= MEMORY_ITEM_BITS;
    return {
        id: zoneBit ? `item_${ctx.room}_${bit}` : `item_${ctx.saveTable}_${bit}`,
        label: getTreasureName(itemNo),
        world: worldOf(a),
        kind: 'poi',
        category: 'heart-pieces',
        /* a zone's bit is forgotten when Link leaves the room, so it says nothing for good */
        ...(zoneBit ? {} : { collectedBy: fieldItemCollectedBy(ctx.saveTable, bit) }),
    };
}

function salvagePin(a: ActorEntry, ctx: PinContext): MapLandmark | undefined {
    const kind = a.params >>> 28;
    const itemNo = (a.params >> 4) & 0xff;
    const name = findTreasureName(itemNo);
    if (itemNo === ITEM_NONE || name === undefined) return undefined;
    const saveNo = (a.params >>> 20) & 0xff;
    if (kind === SALVAGE_KIND_CHART) {
        return {
            id: `chart_${ctx.room}_${saveNo}_${a.angleZ & 0x03}`,
            label: `Sunken ${name}`,
            world: worldOf(a),
            kind: 'poi',
            category: 'sunken-treasure',
            context: "A treasure chart's spot: each chart has several, and the game picks one of them for the file.",
        };
    }
    if (!SALVAGE_SAVED_KINDS.has(kind)) return undefined;
    /* the sector a sea room's spot is saved under is its room; a spot the sea's own file places
     * names it (dSalvage_control_c::entry's cmapNo) */
    const sector = ctx.room !== 0 ? ctx.room : (a.params >> 12) & 0xff;
    const saved = saveNo !== SALVAGE_NO_BIT && saveNo < SALVAGE_SAVE_BITS;
    return {
        id: `salvage_${sector}_${saveNo}_${Math.round(a.x)}_${Math.round(a.z)}`,
        label: `Sunken ${name}`,
        world: worldOf(a),
        kind: 'poi',
        category: 'sunken-treasure',
        ...(saved ? { collectedBy: salvageCollectedBy(sector, saveNo) } : {}),
    };
}

function creaturePin(a: ActorEntry, index: number, ctx: PinContext): MapLandmark | undefined {
    const actor = findActorByName(a.name);
    if (!actor) return undefined;
    return actor.kind === 'enemy'
        ? { id: `enemy_${ctx.room}_${index}`, label: actor.label, world: worldOf(a), kind: 'enemy', category: 'enemies' }
        : { id: `npc_${ctx.room}_${index}`, label: actor.label, world: worldOf(a), kind: 'npc', category: 'npcs', spoilerFree: true };
}

const sameSpot = (p: MapLandmark, q: MapLandmark): boolean =>
    p.label === q.label && Math.hypot(p.world[0] - q.world[0], p.world[2] - q.world[2]) < CREATURE_SAME_SPOT;

/** The pins for a room's actors (its own lists, and the chests its stage's file places in it):
 * one per chest or treasure however many story layers place it, and one per creature per spot. */
export function actorPins(actors: readonly ActorEntry[], ctx: PinContext): MapLandmark[] {
    const pins: MapLandmark[] = [];
    const add = (pin: MapLandmark | undefined): void => {
        if (!pin) return;
        const creature = pin.kind === 'enemy' || pin.kind === 'npc';
        if (creature ? pins.some(p => sameSpot(p, pin)) : pins.some(p => p.id === pin.id)) return;
        pins.push(pin);
    };
    actors.forEach((a, i) => {
        if (CHEST_NAMES.has(a.name)) add(chestPin(a, ctx));
        else if (FIELD_ITEM_NAMES.has(a.name)) add(fieldItemPin(a, ctx));
        else if (SALVAGE_NAMES.has(a.name)) add(salvagePin(a, ctx));
        else add(creaturePin(a, i, ctx));
    });
    return pins;
}
