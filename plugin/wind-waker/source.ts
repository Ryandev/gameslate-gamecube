/*! Derived from zeldaret/tww (CC0-1.0): field meanings from its d_save.h and d_com_inf_game.h */
import type { Bytes, GameState, Position3D } from '@gameslate/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@gameslate/sdk/plugin';
import {
    MEM1_END,
    MEM1_START,
    TWW_CONSTANTS,
    TWW_OFFSETS as O,
    TWW_SIZES,
    TWW_SYMBOLS,
} from './addresses.js';
import { TWW_TRACKED, TWW_UNSEEN_ITEMS, TWW_VERIFIED_FIGURINES, type TwwEvidenceGroup } from './evidence.js';
import { FIGURINE_SET, figurineFlagSet, figurinesMade, TWW_FIGURINES } from './figurines.js';
import {
    bottleContentId,
    bottleSlotId,
    equipmentHeld,
    findSlotItem,
    findUpgradeHeld,
    getSlotItem,
    TWW_BOTTLE_SLOTS,
    TWW_SHARD_ITEMS,
    TWW_UPGRADES,
    TWW_ITEM_NONE,
    TWW_PEARLS,
    TWW_SLOT_COUNT,
    TWW_SLOT_HOLDS,
    TWW_SONGS,
} from './items.js';
import { readBags, TWW_BAG_ITEMS } from './bags.js';
import { DELIVERIES_SET, deliveryFlagSet, EVENTS_SET, eventFlagSet } from './events.js';
import { chartCounters, chartFlagSets } from './charts.js';
import { greatFairiesVisited, greatFairyFlags } from './great-fairies.js';
import { tingleStatuesTaken } from './tingle-statues.js';
import { queuedCreatures, readActorQueue, type QueuedActor } from './live-actors.js';
import { getLoadingPlace, getPlace, mapRoomId, TWW_MENUS } from './places.js';
import { SAVE_BITS_AT, SAVE_BITS_BYTES, saveFlagSets } from './save-flags.js';

export const TWW_GAME_ID = 'wind-waker';
/** The US disc's first revision: its header's id and revision, as the core reads them. */
export const TWW_US_BUILD = 'GZLE01.00';

/* the stage the title screen runs in (d_meter.cpp compares the start stage with it) */
const TITLE_STAGE = 'sea_T';
/* the file select's stage */
const FILE_SELECT_STAGE = 'Name';
const STAGE_NAME_BYTES = 8;
/* mWalletSize → the rupees it holds (d_meter.cpp's wallet limits) */
const WALLET_CAPACITY: readonly number[] = [200, 1000, 5000];
/* hearts are counted in quarters */
const QUARTERS = 4;
/* s16 angle units to a full turn */
const ANGLE_UNITS = 0x10000;
const SONG_BITS = 0x3f;
/* dInvSlot_BOW_e */
const BOW_SLOT = 12;
const BOMB_SLOT = 13;
/* dInvSlot_CAMERA_e and the bow's: slots whose later items are upgrades of the first */
const UPGRADED_SLOTS: ReadonlySet<number> = new Set([8, BOW_SLOT]);
const PEARL_BITS = 0x07;

export interface TwwLink {
    readonly procName: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly angleY: number;
    readonly roomNo: number;
}

export interface TwwRaw {
    readonly stage: string;
    readonly stayNo: number;
    /** mpPlayerPtr[0]: Link's actor, 0 while none is loaded */
    readonly linkPtr: number;
    /** dSv_player_c, as the game holds it */
    readonly player: Bytes;
    /** Link's actor, when linkPtr points into MEM1 */
    readonly link: TwwLink | null;
    /** the save's stage memories, sea salvage and current table (save-flags.ts) */
    readonly saveBits: Bytes;
    /** every queued actor, or null when the read wasn't asked for (`actors` untracked) */
    readonly actors: readonly QueuedActor[] | null;
}

const hex = (n: number) => `0x${n.toString(16)}`;

/** A NUL-terminated name of at most 8 bytes; throws on one without its NUL (not a stage name). */
export function readStageName(bytes: Bytes): string {
    const end = bytes.indexOf(0);
    if (end < 0 || end >= STAGE_NAME_BYTES)
        throw new Error('wind-waker: the stage name has no end within its 8 bytes');
    return bytes.toString('latin1', 0, end);
}

function readLink(memory: GameMemory, at: number): TwwLink | null {
    const actor = memory.read(BigInt(at), TWW_SIZES.fopAc_ac_c);
    if (!actor) return null;
    return {
        procName: actor.readInt16BE(O.procName),
        x: actor.readFloatBE(O.pos),
        y: actor.readFloatBE(O.pos + 4),
        z: actor.readFloatBE(O.pos + 8),
        angleY: actor.readInt16BE(O.shapeAngle + 2),
        roomNo: actor.readInt8(O.roomNo),
    };
}

const inMem1 = (at: number) => at >= MEM1_START && at < MEM1_END;

/** One consistent read of everything the pack decodes, or null while memory can't be read. The
 * actor queue is walked only when `actors` is tracked: it is a read per actor. */
export function readTwwRaw(memory: GameMemory, tracked: ReadonlySet<TwwEvidenceGroup> = TWW_TRACKED): TwwRaw | null {
    const info = TWW_SYMBOLS.g_dComIfG_gameInfo;
    const play = info + O.play;
    const frame = () => memory.read(BigInt(TWW_SYMBOLS.g_Counter), 4)?.readUInt32BE(0) ?? null;
    const sampled = seqlockSample(frame, () => {
        const stage = memory.read(BigInt(play + O.curStage + O.stageName), STAGE_NAME_BYTES);
        const stay = memory.read(BigInt(TWW_SYMBOLS.mStayNo), 1);
        const ptr = memory.read(BigInt(play + O.playerPtr), 4);
        const player = memory.read(BigInt(info + O.info_player), TWW_SIZES.dSv_player_c);
        const saveBits = memory.read(BigInt(info + SAVE_BITS_AT), SAVE_BITS_BYTES);
        if (!stage || !stay || !ptr || !player || !saveBits) return null;
        const linkPtr = ptr.readUInt32BE(0);
        if (linkPtr !== 0 && !inMem1(linkPtr))
            throw new Error(`wind-waker: Link's actor pointer ${hex(linkPtr)} is outside MEM1`);
        const link = linkPtr === 0 ? null : readLink(memory, linkPtr);
        if (linkPtr !== 0 && !link) return null;
        const actors = tracked.has('actors') ? readActorQueue(memory) : null;
        if (tracked.has('actors') && !actors) return null;
        return { stage: readStageName(stage), stayNo: stay.readInt8(0), linkPtr, player, link, saveBits, actors };
    });
    return sampled?.value ?? null;
}

/** Where the game is: a stage that isn't play, or Link not there yet, isn't `in_stage`. */
export function twwPhase(raw: TwwRaw): GameState['phase'] {
    if (raw.stage === '') return 'loading';
    if (raw.stage === TITLE_STAGE) return 'title';
    if (raw.stage === FILE_SELECT_STAGE) return 'menu';
    if (raw.linkPtr === 0 || !raw.link) return 'loading';
    /* between a stage change's first phase and Link's new actor, the pointer is the old actor's
     * (d_s_play.cpp): play only once Link's actor is the player's, in the room the stage keeps */
    if (raw.stayNo < 0 || raw.link.procName !== TWW_CONSTANTS.fpcNm_PLAYER_e) return 'loading';
    if (raw.link.roomNo !== raw.stayNo) return 'loading';
    return 'in_stage';
}

const popcount = (byte: number) => {
    let n = 0;
    for (let b = byte; b; b &= b - 1) n++;
    return n;
};

function statusCounters(
    p: Bytes,
    tracked: ReadonlySet<TwwEvidenceGroup>,
): Record<string, number> {
    const out: Record<string, number> = {};
    const s = O.statusA;
    if (tracked.has('hearts')) {
        /* as the game holds them, a hacked save's past 20 hearts or past its containers too
         * (fail-loud.md, "The game's own value") */
        const maxLife = p.readUInt16BE(s + O.maxLife);
        /* whole containers, as the HUD draws them: pieces short of a container add a quarter
         * each to mMaxLife */
        const containers = Math.floor(maxLife / QUARTERS);
        out['hearts'] = p.readUInt16BE(s + O.life) / QUARTERS;
        out['heartsMax'] = containers;
        /* the pieces toward the next container, as Quest Status draws them (d_menu_collect.cpp:
         * a piece shown while i < dComIfGs_getMaxLife() % 4) */
        out['heartPieces'] = maxLife % QUARTERS;
    }
    /* the rupees as the game holds them, past the wallet too */
    if (tracked.has('rupees')) out['rupees'] = p.readUInt16BE(s + O.rupee);
    if (tracked.has('capacities')) {
        /* the size byte picks a capacity from the game's table: a size past it has none, so the
         * capacity alone is left out (and the wallet's upgrade reads not tracked) */
        const wallet = WALLET_CAPACITY[p.readUInt8(s + O.walletSize)];
        if (wallet !== undefined) out['walletCapacity'] = wallet;
    }
    if (tracked.has('magic')) {
        out['magic'] = p.readUInt8(s + O.magic);
        out['magicMax'] = p.readUInt8(s + O.maxMagic);
    }
    return out;
}

function collectCounters(
    p: Bytes,
    tracked: ReadonlySet<TwwEvidenceGroup>,
): Record<string, number> {
    const out: Record<string, number> = {};
    const c = O.collect;
    if (tracked.has('quest')) {
        out['triforceShards'] = popcount(p.readUInt8(c + O.triforce));
        /* the pearls and songs Quest Status draws, one a bit: a bit past them (a hacked save's)
         * is no pearl or song, so it isn't counted, and the rest still ship */
        out['pearls'] = popcount(p.readUInt8(c + O.symbol) & PEARL_BITS);
    }
    if (tracked.has('songs')) out['songs'] = popcount(p.readUInt8(c + O.tact) & SONG_BITS);
    /* the counts and capacities as the game holds them, past 99 or the bag too */
    /* only with the bow in its slot: a save without one can hold a count (60 in a speedrun save,
     * run ww8) that no screen shows */
    if (tracked.has('arrows') && p.readUInt8(O.items + BOW_SLOT) !== TWW_ITEM_NONE)
        out['arrows'] = p.readUInt8(O.itemRecord + O.arrowNum);
    /* only with the bombs in their slot, like the arrows */
    if (tracked.has('bombs') && p.readUInt8(O.items + BOMB_SLOT) !== TWW_ITEM_NONE)
        out['bombs'] = p.readUInt8(O.itemRecord + O.bombNum);
    if (tracked.has('capacities')) {
        out['arrowsMax'] = p.readUInt8(O.itemMax + O.arrowMax);
        out['bombsMax'] = p.readUInt8(O.itemMax + O.bombMax);
    }
    return out;
}

/** Everything in the item slots and the collection: one list, all of it read or none; with
 * `unseen` off, the ids no menu confirmed (TWW_UNSEEN_ITEMS) are left off it. */
export function twwInventory(p: Bytes, unseen: boolean): string[] {
    const held: string[] = [];
    const shown = (id: string) => unseen || !TWW_UNSEEN_ITEMS.has(id);
    for (let slot = 0; slot < TWW_SLOT_COUNT; slot++) {
        const itemNo = p.readUInt8(O.items + slot);
        const item = findSlotItem(slot, itemNo);
        /* empty, or holding what the slot can't (a hacked save's): twwStraySlotsUnread says so */
        if (!item) continue;
        /* an upgrade is still the item it upgrades: the bow with magic arrows is a bow */
        const base = TWW_SLOT_HOLDS[slot]?.[0];
        if (UPGRADED_SLOTS.has(slot) && base !== undefined && base !== itemNo)
            held.push(getSlotItem(slot, base).id);
        held.push(item.id);
        /* the menu's four bottles, each as itself and as what it holds, an empty bottle too (TWW-23):
         * a content left off as unseen leaves the bottle held, its content not shown */
        const bottle = TWW_BOTTLE_SLOTS.indexOf(slot) + 1;
        if (bottle > 0) {
            held.push(bottleSlotId(bottle));
            if (shown(item.id)) held.push(bottleContentId(bottle, item.id));
        }
    }
    for (const item of equipmentHeld(i => p.readUInt8(O.collect + O.collectBits + i)))
        held.push(item.id);
    const songs = p.readUInt8(O.collect + O.tact);
    TWW_SONGS.forEach((song, i) => songs & (1 << i) && held.push(song.id));
    const pearls = p.readUInt8(O.collect + O.symbol);
    TWW_PEARLS.forEach((pearl, i) => pearls & (1 << i) && held.push(pearl.id));
    const shards = p.readUInt8(O.collect + O.triforce);
    TWW_SHARD_ITEMS.forEach((shard, i) => shards & (1 << i) && held.push(shard.id));
    return [...new Set(held)].filter(shown);
}

/* each slot's items by id, its own item first */
const SLOT_IDS: readonly (readonly string[])[] = TWW_SLOT_HOLDS.map((holds, slot) => holds.map(no => getSlotItem(slot, no).id));
/* the unseen ids only a slot whose own item is seen can hold (the bow's arrows, a bottle's
 * contents): that slot read empty, or a bottle read holding a seen content, rules them out */
const RULED_OUT_BY_SLOT: ReadonlySet<string> = new Set(SLOT_IDS.flatMap(ids => (ids[0] !== undefined && !TWW_UNSEEN_ITEMS.has(ids[0]) ? ids : [])));

/**
 * The ids the inventory leaves off with `unseen` off that no read rules out (ITEMS-25): the
 * Wind Waker and the Hero's Shield always; the arrows while the bow's slot holds anything (which
 * stage was never recorded); a bottle's unseen contents while it holds one of them. Each reads
 * not tracked, never not held.
 */
export function twwUnseenUnread(p: Bytes): string[] {
    const unread = new Set([...TWW_UNSEEN_ITEMS].filter(id => !RULED_OUT_BY_SLOT.has(id)));
    SLOT_IDS.forEach((ids, slot) => {
        const itemNo = p.readUInt8(O.items + slot);
        if (itemNo === TWW_ITEM_NONE) return;
        const unseen = ids.filter(id => TWW_UNSEEN_ITEMS.has(id));
        const bottle = TWW_BOTTLE_SLOTS.indexOf(slot) + 1;
        if (bottle === 0) unseen.forEach(id => unread.add(id));
        else {
            /* a bottle holding what it can't (a hacked save's) is twwStraySlotsUnread's */
            const content = findSlotItem(slot, itemNo);
            if (content && TWW_UNSEEN_ITEMS.has(content.id))
                for (const id of unseen) unread.add(id).add(bottleContentId(bottle, id));
        }
    });
    return [...unread];
}

/**
 * The ids of each slot holding an item it can't (a hacked save's: an item number past the slot's
 * table, fail-loud.md's exception): that slot alone reads not tracked, the rest of the inventory
 * as read.
 */
export function twwStraySlotsUnread(p: Bytes): string[] {
    return SLOT_IDS.flatMap((ids, slot) => {
        const itemNo = p.readUInt8(O.items + slot);
        if (itemNo === TWW_ITEM_NONE || findSlotItem(slot, itemNo)) return [];
        const bottle = TWW_BOTTLE_SLOTS.indexOf(slot) + 1;
        return bottle === 0 ? ids : [bottleSlotId(bottle), ...ids.map(id => bottleContentId(bottle, id))];
    });
}

const UPGRADE_SIZES = { wallet: 'walletCapacity', quiver: 'arrowsMax', bombBag: 'bombsMax' } as const;

/** The wallet, quiver and bomb bag as the upgrades they are (TWW-23), with the capacities; one
 * whose size no upgrade gives (a hacked save's, or a wallet byte past its table) reads not
 * tracked, its capacity still shown. */
function upgradesHeld(counters: Readonly<Record<string, number>>): { held: string[]; unread: string[] } {
    const held: string[] = [];
    let unread: string[] = [];
    for (const kind of ['wallet', 'quiver', 'bombBag'] as const) {
        const size = counters[UPGRADE_SIZES[kind]];
        /* only the wallet's capacity is left out by design (a size byte past its table); the
         * quiver and bomb bag are always read with the capacities */
        if (size === undefined && kind !== 'wallet') throw new Error(`wind-waker: the upgrades need ${UPGRADE_SIZES[kind]}, which wasn't read`);
        const found = size === undefined ? 'unknown' : findUpgradeHeld(kind, size);
        if (found === 'unknown') unread = unread.concat(TWW_UPGRADES[kind].ids);
        else if (found !== 'none') held.push(found.id);
    }
    return { held, unread };
}

/* the inventory is one list: an item left off it reads as not held, so it ships only when every
 * group it draws on is tracked */
const INVENTORY_GROUPS: readonly TwwEvidenceGroup[] = ['items', 'equipment', 'songs', 'quest'];

/** The inventory held, and what it can't say (`inventoryUnread`): the unseen ids no read rules
 * out, the upgrades while the capacities are off, and the bags' contents while the bags are. */
function twwInventoryState(
    p: Bytes,
    counters: Readonly<Record<string, number>>,
    tracked: ReadonlySet<TwwEvidenceGroup>,
): Pick<GameState, 'inventory' | 'inventoryUnread'> {
    const capacities = tracked.has('capacities');
    const bags = tracked.has('bags');
    const bagRead = bags ? readBags(p) : undefined;
    const upgrades = capacities ? upgradesHeld(counters) : { held: [], unread: Object.values(TWW_UPGRADES).flatMap(u => u.ids) };
    const unread = [
        ...new Set([
            ...(tracked.has('unseen') ? [] : twwUnseenUnread(p)),
            ...twwStraySlotsUnread(p),
            ...upgrades.unread,
            ...(bagRead ? bagRead.unread : TWW_BAG_ITEMS.map(i => i.id)),
        ]),
    ];
    return {
        inventory: [...twwInventory(p, tracked.has('unseen')), ...upgrades.held, ...(bagRead?.held ?? [])],
        ...(unread.length ? { inventoryUnread: unread } : {}),
    };
}

function twwPosition(raw: TwwRaw): Position3D {
    const { link } = raw;
    if (!link) throw new Error('wind-waker: in play with no actor for Link');
    if (link.procName !== TWW_CONSTANTS.fpcNm_PLAYER_e)
        throw new Error(`wind-waker: Link's actor is process ${hex(link.procName)}, not the player`);
    const turn = (link.angleY & 0xffff) / ANGLE_UNITS;
    /* the room as the map numbers it: in a place several stages share, the stage tells their
     * repeated room numbers apart */
    const roomId = mapRoomId(raw.stage, link.roomNo);
    return { x: link.x, y: link.y, z: link.z, headingDeg: turn * 360, roomId };
}

/* the groups streamed from the save tables (save-flags.ts) */
const SAVE_BIT_GROUPS: readonly TwwEvidenceGroup[] = ['chests', 'fieldItems', 'salvage', 'bosses'];

/**
 * The bit sets conditions read: the shards with the quest group, and the sword's byte with the
 * equipment group (the byte equipmentHeld reads; the guide reads the Master Sword's power from
 * it). A set whose group is off is left out, so its conditions read not tracked.
 */
function flagSetsOf(raw: TwwRaw, tracked: ReadonlySet<TwwEvidenceGroup>): Pick<GameState, 'flagSets'> {
    const p = raw.player;
    const sets: Record<string, number[]> = {};
    if (tracked.has('quest')) sets['triforce'] = [p.readUInt8(O.collect + O.triforce)];
    if (tracked.has('equipment')) {
        /* the byte as the game holds it: conditions read only the sword's bits */
        sets['collect'] = [p.readUInt8(O.collect + O.collectBits)];
    }
    if (SAVE_BIT_GROUPS.some(g => tracked.has(g))) {
        const saved = saveFlagSets(raw.saveBits);
        if (tracked.has('chests')) sets['tbox'] = saved.tbox;
        if (tracked.has('fieldItems')) sets['fieldItems'] = saved.fieldItems;
        if (tracked.has('salvage')) sets['salvage'] = saved.salvage;
        if (tracked.has('bosses')) sets['bosses'] = saved.bosses;
    }
    if (tracked.has('figurines')) sets[FIGURINE_SET] = figurineFlagSet(raw.saveBits);
    if (tracked.has('charts')) Object.assign(sets, chartFlagSets(p));
    if (tracked.has('events')) {
        sets[EVENTS_SET] = eventFlagSet(raw.saveBits);
        sets[DELIVERIES_SET] = deliveryFlagSet(p);
    }
    return Object.keys(sets).length ? { flagSets: sets } : {};
}

/** How many figurines are made: only once every figurine's bit is verified, as the count reads
 * them all. */
function figurineCounter(
    raw: TwwRaw,
    tracked: ReadonlySet<TwwEvidenceGroup>,
    verified: ReadonlySet<number>,
): Record<string, number> {
    if (!tracked.has('figurines') || !TWW_FIGURINES.every(f => verified.has(f.no))) return {};
    return { figurines: figurinesMade(figurineFlagSet(raw.saveBits)) };
}

/** The checklists' counts each group can give: charts, Tingle Statues, bags; the Great Fairies
 * only once every size they rest on is read. */
function checklistCounters(
    raw: TwwRaw,
    sizes: Readonly<Record<string, number>>,
    tracked: ReadonlySet<TwwEvidenceGroup>,
): Record<string, number> {
    const fairies = greatFairiesVisited(sizes);
    return {
        ...(tracked.has('charts') ? chartCounters(chartFlagSets(raw.player)) : {}),
        ...(tracked.has('chests') ? { tingleStatues: tingleStatuesTaken(saveFlagSets(raw.saveBits).tbox) } : {}),
        ...(tracked.has('bags') ? readBags(raw.player).counts : {}),
        ...(fairies === undefined ? {} : { greatFairies: fairies }),
    };
}

/** The loaded enemies and characters, when the actor queue was read. */
function twwCreatures(raw: TwwRaw, tracked: ReadonlySet<TwwEvidenceGroup>): Pick<GameState, 'enemies' | 'npcs'> {
    if (!tracked.has('actors')) return {};
    if (!raw.actors) throw new Error('wind-waker: actors are tracked but the queue was not read');
    return queuedCreatures(raw.actors, room => mapRoomId(raw.stage, room));
}

/** The state for one read: the groups `tracked` leaves out aren't in it (unknown, not 0). */
export function twwState(
    raw: TwwRaw,
    asOf: number,
    tracked: ReadonlySet<TwwEvidenceGroup> = TWW_TRACKED,
    verifiedFigurines: ReadonlySet<number> = TWW_VERIFIED_FIGURINES,
): GameState {
    const phase = twwPhase(raw);
    const provenance = { source: 'ram' as const, asOf };
    if (phase !== 'in_stage') {
        /* a play stage whose Link isn't loaded yet is still that place */
        const inPlay = phase === 'loading' && raw.stage !== '';
        const locationId = inPlay ? getLoadingPlace(raw.stage, raw.stayNo).id : TWW_MENUS.id;
        return { phase, provenance, locationId, position: null, objectives: {}, flags: {} };
    }
    const p = raw.player;
    const inventory = INVENTORY_GROUPS.every(g => tracked.has(g));
    const sizes = { ...statusCounters(p, tracked), ...collectCounters(p, tracked) };
    const counters = {
        ...sizes,
        ...figurineCounter(raw, tracked, verifiedFigurines),
        ...checklistCounters(raw, sizes, tracked),
    };
    return {
        phase,
        provenance,
        locationId: getPlace(raw.stage, raw.stayNo).id,
        position: tracked.has('position') ? twwPosition(raw) : null,
        ...(inventory ? twwInventoryState(p, counters, tracked) : {}),
        counters,
        ...flagSetsOf(raw, tracked),
        ...twwCreatures(raw, tracked),
        objectives: {},
        /* a Great Fairy's visit, where the sizes read decide it (great-fairies.ts) */
        flags: greatFairyFlags(sizes),
    };
}

export const twwSource: GamePlugin = {
    gameId: TWW_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'inventory', 'map_2d'],
    supportedBuildIds: new Map([[TWW_US_BUILD, { region: 'The Wind Waker (US, GZLE01, rev 0)' }]]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readTwwRaw(memory);
            return raw ? twwState(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};
