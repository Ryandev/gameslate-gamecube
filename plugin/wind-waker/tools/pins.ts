/*! Derived from zeldaret/tww (CC0-1.0): a chest's parameters and save table (d_a_tbox.h, d_a_tbox.cpp: getTboxNo, getItemNo, getFuncType, checkOpen), a field item's (d_a_item.h's daItem_prm), a pig's dig (d_a_tag_kb_item.cpp's daTagKbItem_prm), a salvage spot's (d_salvage.cpp's daSalvage_prm, dSalvage_control_c::entry), a ship's kind (d_a_obj_ikada.cpp's mType, d_stage.cpp's l_objectName) and where each is saved (d_save.cpp: isTbox, isItem, isOceanSvBit) */
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { findActorByName, TWW_COLLECTIBLE_PROCS, type TwwActor } from '../actors.js';
import { chartSalvagedBy, TRIFORCE_CHART_COUNT } from '../chart-bits.js';
import { TREASURE_CHART_COLLECT_NO } from '../charts.js';
import { chestCollectedBy, fieldItemCollectedBy, salvageCollectedBy, SEA_SECTORS, STAGE_SEA2 } from '../save-flags.js';
import { chestPinId, fieldItemPinId } from '../pin-ids.js';
import { findTreasureName, getTreasureName, isHeart } from '../treasure.js';
import { findStoryReveal, TRIFORCE_QUEST_STARTED } from '../guide/conditions.js';
import type { ActorEntry } from './actors.js';

/*
 * Map pins for what a room's actor lists place: the chests (a plain "Chest": what one holds can
 * give away what's ahead, so only a Piece of Heart or Heart Container's names it, TWW-48; the
 * rest say what they hold in their context, held back until opened, TWW-49), the
 * Pieces of Heart and Heart Containers left on the ground or buried, the sea's sunken treasure, and the
 * enemies and characters where they spawn. A collectible's pin says which save bit marks it taken,
 * so the map can tick it once the pack reads that bit (evidence.ts).
 */

/* d_a_tbox.cpp's function types that keep their opened bit in the second sea table */
const FUNC_EXTRA_SAVE_INFO = 7;
const FUNC_EXTRA_SAVE_INFO_SPAWN = 8;
const ITEM_NONE = 0xff;
/* a field item's bit at or past this one is the room's zone, which the game forgets on leaving */
const MEMORY_ITEM_BITS = 0x40;
const ZONE_ITEM_BITS = 0x10;
/* mItem's one word: isItem reads bits past it from mVisitedRoom[0], which a room's first visit
 * also sets, and no run has seen one of those follow an item taken (README, Verification) */
const ITEM_WORD_BITS = 0x20;
/* daItem_c masks the bit byte to 7 bits (d_a_item.cpp's mItemBitNo &= 0x7F), so 0xFF arrives as 0x7F */
const ITEM_BIT_MASK = 0x7f;
const ITEM_NO_BIT = 0x7f;
/* daSalvage_prm's fields and kinds (dSalvage_control_c::entry) */
const SALVAGE_KIND_CHART = 0;
const SALVAGE_SAVED_KINDS: ReadonlySet<number> = new Set([2, 3, 4]);
const SALVAGE_NO_BIT = 31;
const SALVAGE_SAVE_BITS = 16;
/* the same creature placed on two story layers at one spot is one pin; a ship or a platform
 * placed by two layers at one spot has one id, so one pin */
const CREATURE_SAME_SPOT = 100;

/* the sea's ships (d_a_obj_ikada.cpp): every name l_objectName gives fpcNm_OBJ_IKADA_e; which
 * kind a ship is comes from its params (mType, bits 0..3) and that kind's own collision, read from
 * the disc (ShipKinds) */
const SHIP_NAMES: ReadonlySet<string> = new Set(['Ikada', 'ikada_h', 'ikadaS', 'ikada_u', 'Svsp']);
const SHIP_TYPE_MASK = 0xf;
/* d_a_obj_aygr.cpp: "Object - Lookout Platform" */
const LOOKOUT_PLATFORM_NAMES: ReadonlySet<string> = new Set(['Aygr']);
const BIG_OCTO = 'Big Octo';

const CHEST_NAMES: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.chest.names);
const FIELD_ITEM_NAMES: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.fieldItem.names);
const DUG_ITEM_NAMES: ReadonlySet<string> = new Set(TWW_COLLECTIBLE_PROCS.dugItem.names);
/* daTagKbItem_c::_create checks no bit for this one */
const DUG_ITEM_NO_BIT = 0x1f;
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
    /** the ship kinds (mType) Link boards into a submarine, read from the disc's IkadaH.arc
     * (tools/ships.ts) when a room first places a ship */
    readonly submarineTypes?: () => ReadonlySet<number>;
}

function chestPin(a: ActorEntry, ctx: PinContext): MapLandmark {
    const no = (a.params >> 7) & 0x1f;
    const func = a.params & 0x7f;
    const table = func === FUNC_EXTRA_SAVE_INFO || func === FUNC_EXTRA_SAVE_INFO_SPAWN ? STAGE_SEA2 : ctx.saveTable;
    const itemNo = (a.angleZ >> 8) & 0xff;
    const opened = chestCollectedBy(table, no);
    /* an item the table lacks is still a chest, with nothing said of what's in it */
    const inside = isHeart(itemNo) ? undefined : findTreasureName(itemNo);
    return {
        id: chestPinId(table, no),
        label: isHeart(itemNo) ? `${getTreasureName(itemNo)} Chest` : 'Chest',
        world: worldOf(a),
        kind: 'poi',
        ...(isHeart(itemNo) ? { category: 'heart-pieces' } : { category: 'chests' }),
        collectedBy: opened,
        /* what it holds shows once it's opened (or the player taps Reveal) */
        ...(inside === undefined ? {} : { context: `Inside: ${inside}.`, contextRevealWhen: opened }),
    };
}

function fieldItemPin(a: ActorEntry, ctx: PinContext): MapLandmark | undefined {
    const itemNo = a.params & 0xff;
    if (!isHeart(itemNo)) return undefined;
    const bit = (a.params >> 8) & ITEM_BIT_MASK;
    const common: Pick<MapLandmark, 'label' | 'world' | 'kind' | 'category'> = { label: getTreasureName(itemNo), world: worldOf(a), kind: 'poi', category: 'heart-pieces' };
    /* no bit (127): the item comes back each visit */
    if (bit === ITEM_NO_BIT)
        return { id: `item_${ctx.room}_${Math.round(a.x)}_${Math.round(a.z)}`, ...common };
    if (bit >= MEMORY_ITEM_BITS + ZONE_ITEM_BITS)
        throw new Error(`wind-waker: a ${common.label} in room ${ctx.room} is saved under bit ${bit}, which the game has none of`);
    /* a zone's bit is forgotten when Link leaves the room, so it says nothing for good */
    if (bit >= MEMORY_ITEM_BITS) return { id: `item_${ctx.room}_${bit}`, ...common };
    if (bit >= ITEM_WORD_BITS) return { id: fieldItemPinId(ctx.saveTable, bit), ...common };
    return { id: fieldItemPinId(ctx.saveTable, bit), ...common, collectedBy: fieldItemCollectedBy(ctx.saveTable, bit) };
}

/** A heart a pig digs up, at the spot it digs: saved in the same word as a field item. The disc has
 * one, with a bit; another kind of save is refused rather than guessed. */
function dugItemPin(a: ActorEntry, ctx: PinContext): MapLandmark | undefined {
    const itemNo = a.params & 0xff;
    if (!isHeart(itemNo)) return undefined;
    const bit = (a.params >> 8) & 0xff;
    if (bit === DUG_ITEM_NO_BIT || bit >= ITEM_WORD_BITS)
        throw new Error(`wind-waker: a buried ${getTreasureName(itemNo)} in room ${ctx.room} is saved under bit ${bit}, which its save table's word has none of`);
    return {
        id: fieldItemPinId(ctx.saveTable, bit),
        label: `Buried ${getTreasureName(itemNo)}`,
        world: worldOf(a),
        kind: 'poi',
        category: 'heart-pieces',
        collectedBy: fieldItemCollectedBy(ctx.saveTable, bit),
    };
}

/* a sunken treasure's label: a heart it holds is named, as a chest's is (TWW-48); the rest is
 * plain, what it holds said in its context once it's up (TWW-49) */
const sunkenLabel = (itemNo: number): string => (isHeart(itemNo) ? `Sunken ${getTreasureName(itemNo)}` : 'Sunken treasure');

/* what it holds, held back with the note after it until it's brought up (or the player taps
 * Reveal); an item the table lacks, or a heart the label already names, says nothing */
function sunkenContents(itemNo: number, salvaged: Condition, note?: string): Pick<MapLandmark, 'context' | 'contextRevealWhen'> {
    const inside = isHeart(itemNo) ? undefined : findTreasureName(itemNo);
    if (inside === undefined) return note === undefined ? {} : { context: note };
    return { context: note === undefined ? `Inside: ${inside}.` : `Inside: ${inside}. ${note}`, contextRevealWhen: salvaged };
}

const CHART_SPOT_PICK = 'Each chart has several spots, and the game picks one of them for the file.';

/* a chart spot is labelled by its chart, which names nothing ahead (a Triforce Chart's spot waits
 * for its hunt), and what it holds by its heart, as a sunken treasure's is */
const chartSpotLabel = (chart: { kind: 'triforce' | 'treasure'; no: number }, itemNo: number): string =>
    `${chart.kind === 'triforce' ? 'Triforce' : 'Treasure'} Chart ${chart.no}'s ${isHeart(itemNo) ? getTreasureName(itemNo) : 'treasure'}`;

function chartSpotPin(a: ActorEntry, ctx: PinContext, itemNo: number, saveNo: number): MapLandmark {
    const chart = chartOfCollectNo(saveNo);
    /* saveNo is the chart's collect-map number: once its treasure is up, no spot of it comes back */
    const salvaged = chartSalvagedBy(saveNo);
    const common = { id: `chart_${ctx.room}_${saveNo}_${a.angleZ & 0x03}`, world: worldOf(a), kind: 'poi' as const, collectedBy: salvaged };
    if (chart === undefined)
        return { ...common, label: sunkenLabel(itemNo), category: 'sunken-treasure', ...sunkenContents(itemNo, salvaged, `A treasure chart's spot. ${CHART_SPOT_PICK}`) };
    const pin = { ...common, label: chartSpotLabel(chart, itemNo), ...sunkenContents(itemNo, salvaged, CHART_SPOT_PICK) };
    return chart.kind === 'triforce'
        ? /* the shards' spots wait for their hunt (TWW-48, TWW-49) */
          { ...pin, category: 'triforce-charts', revealWhen: TRIFORCE_QUEST_STARTED }
        : { ...pin, category: 'treasure-charts' };
}

function salvagePin(a: ActorEntry, ctx: PinContext): MapLandmark | undefined {
    const kind = a.params >>> 28;
    const itemNo = (a.params >> 4) & 0xff;
    if (itemNo === ITEM_NONE) return undefined;
    const saveNo = (a.params >>> 20) & 0xff;
    if (kind === SALVAGE_KIND_CHART) return chartSpotPin(a, ctx, itemNo, saveNo);
    if (!SALVAGE_SAVED_KINDS.has(kind)) return undefined;
    /* the sector a sea room's spot is saved under is its room; a spot the sea's own file places
     * names it (dSalvage_control_c::entry's cmapNo) */
    const sector = ctx.room !== 0 ? ctx.room : (a.params >> 12) & 0xff;
    if (sector < 0 || sector >= SEA_SECTORS) throw new Error(`wind-waker: a salvage spot in room ${ctx.room} is saved under sector ${sector}, not 0..${SEA_SECTORS - 1}`);
    const saved = saveNo !== SALVAGE_NO_BIT && saveNo < SALVAGE_SAVE_BITS;
    const salvaged = saved ? salvageCollectedBy(sector, saveNo) : undefined;
    return {
        id: `salvage_${sector}_${saveNo}_${Math.round(a.x)}_${Math.round(a.z)}`,
        label: sunkenLabel(itemNo),
        world: worldOf(a),
        kind: 'poi',
        /* a heart is filed with the hearts, as a chest's is (TWW-48) */
        ...(isHeart(itemNo) ? { category: 'heart-pieces' } : { category: 'sunken-treasure' }),
        /* a spot saved under no bit comes back each visit, so no bit could ever show what it holds:
         * it says nothing of it */
        ...(salvaged ? { collectedBy: salvaged, ...sunkenContents(itemNo, salvaged) } : {}),
    };
}

/** The chart a collect-map number is (charts.ts); undefined for a number no Treasure or
 * Triforce Chart has. */
function chartOfCollectNo(collectNo: number): { kind: 'triforce' | 'treasure'; no: number } | undefined {
    if (collectNo >= 1 && collectNo <= TRIFORCE_CHART_COUNT) return { kind: 'triforce', no: collectNo };
    const at = TREASURE_CHART_COLLECT_NO.indexOf(collectNo);
    return at < 0 ? undefined : { kind: 'treasure', no: at + 1 };
}

const SHIP_TYPES = 5;

function shipPin(a: ActorEntry, ctx: PinContext): MapLandmark | undefined {
    const type = a.params & SHIP_TYPE_MASK;
    if (type >= SHIP_TYPES) throw new Error(`wind-waker: a ship in room ${ctx.room} is of type ${type}, which d_a_obj_ikada.cpp has none of`);
    if (!ctx.submarineTypes) throw new Error(`wind-waker: a ship in room ${ctx.room}, where no ship kinds were read`);
    if (!ctx.submarineTypes().has(type)) return undefined;
    return { id: `submarine_${ctx.room}_${Math.round(a.x)}_${Math.round(a.z)}`, label: 'Submarine', world: worldOf(a), kind: 'poi', category: 'submarines' };
}

const platformPin = (a: ActorEntry, ctx: PinContext): MapLandmark => ({
    id: `platform_${ctx.room}_${Math.round(a.x)}_${Math.round(a.z)}`,
    label: 'Lookout Platform',
    world: worldOf(a),
    kind: 'poi',
    category: 'platforms',
});

function creaturePin(a: ActorEntry, index: number, ctx: PinContext): MapLandmark | undefined {
    const actor = findActorByName(a.name);
    if (!actor) return undefined;
    const pin = creatureKindPin(actor, a, index, ctx);
    /* a boss or a twist's character waits for the meeting (TWW-49) */
    const reveal = findStoryReveal(actor.label);
    return reveal ? { ...pin, revealWhen: reveal } : pin;
}

function creatureKindPin(actor: TwwActor, a: ActorEntry, index: number, ctx: PinContext): MapLandmark {
    if (actor.label === BIG_OCTO) return { id: `enemy_${ctx.room}_${index}`, label: actor.label, world: worldOf(a), kind: 'enemy', category: 'big-octos' };
    return actor.kind === 'enemy'
        ? { id: `enemy_${ctx.room}_${index}`, label: actor.label, world: worldOf(a), kind: 'enemy', category: 'enemies' }
        : { id: `npc_${ctx.room}_${index}`, label: actor.label, world: worldOf(a), kind: 'npc', category: 'npcs', spoilerFree: true };
}

/** The same creature placed by two story layers: one label, two layers, one spot. Two placed
 * together on one layer (a pack of Keese) stay two. */
const sameCreature = (p: Placed, q: Placed): boolean =>
    p.pin.label === q.pin.label &&
    p.layer !== q.layer &&
    Math.hypot(p.pin.world[0] - q.pin.world[0], p.pin.world[1] - q.pin.world[1], p.pin.world[2] - q.pin.world[2]) < CREATURE_SAME_SPOT;

interface Placed {
    readonly pin: MapLandmark;
    readonly layer: string | undefined;
}

/** The pins for a room's actors (its own lists, and the chests its stage's file places in it):
 * one per chest or treasure however many story layers place it, and one per creature per spot. */
export function actorPins(actors: readonly ActorEntry[], ctx: PinContext): MapLandmark[] {
    const placed: Placed[] = [];
    const add = (pin: MapLandmark | undefined, layer: string | undefined): void => {
        if (!pin) return;
        const here = { pin, layer };
        const creature = pin.kind === 'enemy' || pin.kind === 'npc';
        if (creature ? placed.some(p => sameCreature(p, here)) : placed.some(p => p.pin.id === pin.id)) return;
        placed.push(here);
    };
    actors.forEach((a, i) => {
        if (CHEST_NAMES.has(a.name)) add(chestPin(a, ctx), a.layer);
        else if (FIELD_ITEM_NAMES.has(a.name)) add(fieldItemPin(a, ctx), a.layer);
        else if (DUG_ITEM_NAMES.has(a.name)) add(dugItemPin(a, ctx), a.layer);
        else if (SALVAGE_NAMES.has(a.name)) add(salvagePin(a, ctx), a.layer);
        else if (SHIP_NAMES.has(a.name)) add(shipPin(a, ctx), a.layer);
        else if (LOOKOUT_PLATFORM_NAMES.has(a.name)) add(platformPin(a, ctx), a.layer);
        else add(creaturePin(a, i, ctx), a.layer);
    });
    return placed.map(p => p.pin);
}
