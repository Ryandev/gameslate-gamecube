/*! Derived from PrimeDecomp/prime (CC0-1.0): field meanings from its CStateManager, CGameState, CWorldState, CMapWorldInfo and CPlayerState headers */
import { guard, type Bytes, type GameState } from '@mabelguide/sdk';
import type { GameMemory, GamePlugin } from '@mabelguide/sdk/plugin';
import { countBits, packBits, wordBytes } from '../metroid/area-bits.js';
import { positionOf, TRANSFORM_BYTES } from '../metroid/axes.js';
import { HINTS_SET, readHints } from '../metroid/hints.js';
import { LOG_SET, readScans } from '../metroid/log-book.js';
import { Reader, RSTL, sampleWhole } from '../metroid/reader.js';
import { PRIME_CONSTANTS, PRIME_OFFSETS as O, PRIME_SIZES, PRIME_SYMBOLS } from './addresses.js';
import { PRIME_ARTIFACTS, PRIME_ENERGY_TANKS, PRIME_MISSILES, PRIME_POWER_BOMBS, PRIME_UPGRADES } from './items.js';
import { namePickup, pickupBytes, pickupSet, PRIME_PICKUPS, type PickupKind } from './pickups.js';
import { findPrimeWorld, LISTED_WORLDS, type PrimeWorldId } from './worlds.js';

export const PRIME_GAME_ID = 'metroid-prime';
/** The US disc's first revision: its header's id and revision, as the core reads them. */
export const PRIME_US_BUILD = 'GM8E01.00';
export const PRIME_MENUS_ID = 'menus';

/* more than any world has of either (relays): a count past it isn't a list */
const MAX_WORLDS = 32;
const MAX_RELAYS = 512;
/** The disc's list of hints is this long, and the save's is made from it. */
export const HINT_COUNT = 32;
/** So are its list of scans, and the log book's own, which the game's count is of. */
export const SCAN_COUNT = 846;
export const LOG_COUNT = 115;
const TANK_ENERGY = 100;

export interface PrimeWorldSave {
    readonly mlvl: number;
    /** the area Samus is in, or was in last */
    readonly area: number;
    /** the memory relays set: pickups taken, among much else */
    readonly relays: readonly number[];
    /** bit i of word i / 32: Samus has been in area i */
    readonly visited: readonly number[];
    /** the same, for an area the game drew on the map without a visit */
    readonly mapped: readonly number[];
    /** the world's Map Station was used */
    readonly stationUsed: boolean;
}

export interface PrimeRaw {
    readonly mlvl: number;
    readonly worlds: readonly PrimeWorldSave[];
    /** CPlayerState, as the game holds it */
    readonly player: Bytes;
    /** how far each of the game's hints has got, a HINT_STATE each */
    readonly hints: readonly number[];
    /** whether each scan is complete, in the order of the game's list */
    readonly scans: readonly boolean[];
    /** the world being played, once it runs and Samus is in it */
    readonly play: { readonly area: number; readonly transform: Bytes } | null;
}

/** What a reference-counted pointer points at: it holds the address of {object, count}. */
const shared = (r: Reader, at: number): number => r.u32(r.u32(at));

function readWorld(r: Reader, at: number): PrimeWorldSave {
    const mailbox = shared(r, at + O.ws_mailbox);
    const mapInfo = shared(r, at + O.ws_mapInfo);
    const relays = r.u32(mailbox);
    guard(relays <= MAX_RELAYS, () => `metroid-prime: ${relays} relays in a world`);
    return {
        mlvl: r.u32(at + O.ws_world),
        area: r.u32(at + O.ws_area),
        relays: r.words(mailbox + 4, relays),
        visited: r.bits(mapInfo + O.mi_visited),
        mapped: r.bits(mapInfo + O.mi_mapped),
        /* a bitfield's first bit */
        stationUsed: (r.bytes(mapInfo + O.mi_station, 1).readUInt8(0) & 0x80) !== 0,
    };
}

/** The world being played: null while one loads, or after a game was left (the manager is static, so
 * its last world's fields stay behind, over memory that is another's by then). */
function readPlay(r: Reader, playerState: number, mlvl: number): PrimeRaw['play'] {
    const m = PRIME_SYMBOLS.stateManager;
    const player = r.u32(m + O.sm_player);
    const world = r.u32(m + O.sm_world);
    if (r.u32(m + O.sm_initPhase) !== PRIME_CONSTANTS.initDone || player === 0 || world === 0) return null;
    /* the manager shares the save's CPlayerState while its world is the one being played */
    if (shared(r, m + O.sm_playerState) !== playerState) return null;
    if (r.u32(world + O.w_phase) !== PRIME_CONSTANTS.worldDone || r.u32(world + O.w_id) !== mlvl) return null;
    return { area: r.u32(m + O.sm_nextArea), transform: r.bytes(player + O.p_transform, TRANSFORM_BYTES) };
}

/** One consistent read of everything the pack decodes; null while memory can't be read, 'no-game'
 * before the game has made its state. */
export function readPrimeRaw(memory: GameMemory): PrimeRaw | 'no-game' | null {
    const r = new Reader(memory, PRIME_GAME_ID);
    const frame = () => r.u32(PRIME_SYMBOLS.stateManager + O.sm_updateFrame);
    return sampleWhole<PrimeRaw | 'no-game'>(frame, () => {
        const gameState = r.u32(PRIME_SYMBOLS.gpGameState);
        if (gameState === 0) return 'no-game';
        const mlvl = r.u32(gameState + O.gs_world);
        const count = r.u32(gameState + O.gs_worldStates + RSTL.vec_count);
        const first = r.u32(gameState + O.gs_worldStates + RSTL.vec_items);
        guard(count <= MAX_WORLDS, () => `metroid-prime: ${count} worlds in the save`);
        const playerState = shared(r, gameState + O.gs_playerState);
        const hints = readHints(r, gameState + O.gs_hints, { game: PRIME_GAME_ID, hintBytes: PRIME_SIZES.SHintState });
        const scans = readScans(r, playerState + O.ps_scans, (scan, at) => scan.readFloatBE(at) >= 1);
        const play = readPlay(r, playerState, mlvl);
        /* a short list reads as hints never raised or unknown, and Next would name a place far along */
        guard(play === null || !findPrimeWorld(mlvl) || hints.length === HINT_COUNT, () => `metroid-prime: ${hints.length} hints in play, not ${HINT_COUNT}`);
        guard(play === null || !findPrimeWorld(mlvl) || scans.length === SCAN_COUNT, () => `metroid-prime: ${scans.length} scans in play, not ${SCAN_COUNT}`);
        return {
            mlvl,
            worlds: Array.from({ length: count }, (_, i) => readWorld(r, first + i * PRIME_SIZES.CWorldState)),
            player: r.bytes(playerState, PRIME_SIZES.CPlayerState),
            hints,
            scans,
            play,
        };
    });
}

const itemAt = (no: number) => O.ps_powerups + 4 + no * PRIME_SIZES.CPowerUp;
const amount = (player: Bytes, no: number) => player.readUInt32BE(itemAt(no));
const capacity = (player: Bytes, no: number) => player.readUInt32BE(itemAt(no) + 4);

interface KnownWorld {
    readonly id: PrimeWorldId;
    readonly save: PrimeWorldSave;
}

/** How many pickups of a kind are taken, by the bits their own rows and pins read. */
function countTaken(worlds: readonly KnownWorld[], kind: PickupKind): number {
    return worlds.reduce((sum, { id, save }) => {
        const relays = new Set(save.relays);
        return sum + PRIME_PICKUPS[id].filter(p => namePickup(p).kind === kind && p.relays.some(r => relays.has(r))).length;
    }, 0);
}

/** How many rooms Samus has been in, of the worlds on the list of rooms. */
function countRooms(worlds: readonly KnownWorld[]): number {
    return LISTED_WORLDS.reduce((sum, { id, rooms }) => {
        return sum + countBits(worlds.find(w => w.id === id)?.save.visited ?? [], rooms);
    }, 0);
}

function primeCounters(player: Bytes, worlds: readonly KnownWorld[]): Record<string, number> {
    return {
        /* the HUD rounds what's left up */
        energy: Math.ceil(player.readFloatBE(O.ps_health)),
        energyMax: capacity(player, PRIME_ENERGY_TANKS) * TANK_ENERGY + TANK_ENERGY - 1,
        missiles: amount(player, PRIME_MISSILES),
        missilesMax: capacity(player, PRIME_MISSILES),
        powerBombs: amount(player, PRIME_POWER_BOMBS),
        powerBombsMax: capacity(player, PRIME_POWER_BOMBS),
        energyTanks: countTaken(worlds, 'energy-tanks'),
        missileExpansions: countTaken(worlds, 'missiles'),
        powerBombExpansions: countTaken(worlds, 'power-bombs'),
        artifacts: countTaken(worlds, 'artifacts'),
        rooms: countRooms(worlds),
        logBook: player.readUInt32BE(O.ps_logDone),
    };
}

/** The flag sets of a world's areas, one bit an area: Samus has been there, or the map shows it. */
export const visitedSet = (worldId: PrimeWorldId): string => `visited.${worldId}`;
export const mappedSet = (worldId: PrimeWorldId): string => `mapped.${worldId}`;
/** The flag that a world's Map Station was used, which draws most of its rooms. */
export const stationFlag = (worldId: PrimeWorldId): string => `map-station.${worldId}`;

export function primeState(raw: PrimeRaw | 'no-game', asOf: number): GameState {
    const provenance = { source: 'ram' as const, asOf };
    const nowhere = { provenance, locationId: PRIME_MENUS_ID, position: null, objectives: {}, flags: {} };
    if (raw === 'no-game') return { phase: 'title', ...nowhere };
    const world = findPrimeWorld(raw.mlvl);
    /* no world (the title and file select), the credits' own, or one still loading */
    if (!world) return { phase: 'menu', ...nowhere };
    if (!raw.play) return { phase: 'loading', ...nowhere, locationId: world.id };
    const worlds = raw.worlds.flatMap((save): KnownWorld[] => {
        const known = findPrimeWorld(save.mlvl);
        return known ? [{ id: known.id, save }] : [];
    });
    return {
        phase: 'in_stage',
        ...nowhere,
        locationId: world.id,
        position: positionOf(raw.play.transform, raw.play.area),
        inventory: [...PRIME_UPGRADES, ...PRIME_ARTIFACTS].filter(i => capacity(raw.player, i.no) > 0).map(i => i.id),
        counters: primeCounters(raw.player, worlds),
        flagSets: Object.fromEntries([
            [HINTS_SET, [...raw.hints]],
            [LOG_SET, packBits(raw.scans)],
            ...worlds.flatMap(({ id, save }): Array<[string, number[]]> => [
                [visitedSet(id), wordBytes(save.visited)],
                [mappedSet(id), wordBytes(save.mapped)],
                [pickupSet(id), pickupBytes(id, save.relays)],
            ]),
        ]),
        flags: Object.fromEntries(worlds.map(({ id, save }) => [stationFlag(id), save.stationUsed])),
    };
}

export const primeSource: GamePlugin = {
    gameId: PRIME_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'inventory', 'map_2d'],
    supportedBuildIds: new Map([[PRIME_US_BUILD, { region: 'Metroid Prime (US, GM8E01, rev 0)' }]]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readPrimeRaw(memory);
            return raw ? primeState(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};
