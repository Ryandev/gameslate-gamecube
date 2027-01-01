/*! Derived from PrimeDecomp/echoes (CC0-1.0): field meanings from its CStateManager, CGameState, CWorldState, CMapWorldInfo, CScriptMailbox and CPlayerState headers */
import { evaluate, guard, type Bytes, type GameState } from '@mabelguide/sdk';
import type { GameMemory, GamePlugin } from '@mabelguide/sdk/plugin';
import { countBits, packBits, withoutLayer, wordBytes } from '../metroid/area-bits.js';
import { positionOf, TRANSFORM_BYTES } from '../metroid/axes.js';
import { HINTS_SET, readHints } from '../metroid/hints.js';
import { LOG_SET, readScans } from '../metroid/log-book.js';
import { Reader, RSTL, sampleWhole } from '../metroid/reader.js';
import { PRIME2_CONSTANTS, PRIME2_OFFSETS as O, PRIME2_SIZES, PRIME2_SYMBOLS } from './addresses.js';
import { TEMPLE_KEYS_TOLD } from './inventory.js';
import { PRIME2_DARK_AMMO, PRIME2_ENERGY_TANKS, PRIME2_KEYS, PRIME2_LIGHT_AMMO, PRIME2_MISSILES, PRIME2_POWER_BOMBS, PRIME2_UPGRADES, type Prime2Item } from './items.js';
import { namePickup, pickupBytes, pickupSet, pickupsIn, type PickupKind } from './pickups.js';
import { findPrime2World, type Prime2WorldId } from './worlds.js';

export const PRIME2_GAME_ID = 'metroid-prime-2';
/** The US disc's first revision: its header's id and revision, as the core reads them. */
export const PRIME2_US_BUILD = 'G2ME01.00';
export const PRIME2_MENUS_ID = 'menus';

/* more worlds than the disc has, and as many relays as a world's list has room for: past it, it isn't one */
const MAX_WORLDS = 40;
const MAX_RELAYS = 512;
/** The disc's list of hints is this long, and the save's is made from it. */
export const HINT_COUNT = 44;
/** So are its list of scans, and the log book's own, which the game's count is of. */
export const SCAN_COUNT = 819;
export const LOG_COUNT = 211;
/* a scan's progress runs to this */
const SCANNED = 255;
const TANK_ENERGY = 100;

export interface Prime2WorldSave {
    readonly mlvl: number;
    /** the area Samus is in, or was in last */
    readonly area: number;
    /** the memory relays set: pickups taken, among much else */
    readonly relays: readonly number[];
    /** bit i of word i / 32: Samus has been in area i. The game makes the list longer as it needs
     * to, so a world's may be shorter than its rooms */
    readonly visited: readonly number[];
    /** the same, for an area the game drew on the map without a visit */
    readonly mapped: readonly number[];
    /** the world's Map Station was used */
    readonly stationUsed: boolean;
}

export interface Prime2Raw {
    readonly mlvl: number;
    readonly worlds: readonly Prime2WorldSave[];
    /** CPlayerState, as the game holds it */
    readonly player: Bytes;
    /** how far each of the game's hints has got, a HINT_STATE each */
    readonly hints: readonly number[];
    /** whether each scan is complete, in the order of the game's list */
    readonly scans: readonly boolean[];
    /** the world being played, once it runs and Samus is in it */
    readonly play: { readonly area: number; readonly transform: Bytes } | null;
}

function readWorld(r: Reader, at: number): Prime2WorldSave {
    const mailbox = r.u32(at + O.ws_mailbox);
    const mapInfo = r.u32(at + O.ws_mapInfo);
    const relays = r.u32(mailbox);
    guard(relays <= MAX_RELAYS, () => `${PRIME2_GAME_ID}: ${relays} relays in a world`);
    return {
        mlvl: r.u32(at + O.ws_world),
        area: r.u32(at + O.ws_area),
        relays: r.words(mailbox + 4, relays),
        visited: r.bits(mapInfo + O.mi_visited),
        mapped: r.bits(mapInfo + O.mi_mapped),
        stationUsed: r.bytes(mapInfo + O.mi_station, 1).readUInt8(0) !== 0,
    };
}

/** The world being played: null while one loads, or after a game was left (the manager is static, so
 * its last world's fields stay behind, over memory that is another's by then). */
function readPlay(r: Reader, playerState: number, mlvl: number): Prime2Raw['play'] {
    const m = PRIME2_SYMBOLS.stateManager;
    const player = r.u32(m + O.sm_players);
    const world = r.u32(m + O.sm_world);
    if (r.u32(m + O.sm_initPhase) !== PRIME2_CONSTANTS.initDone || player === 0 || world === 0) return null;
    /* the manager has the save's CPlayerState while its world is the one being played */
    if (r.u32(m + O.sm_playerStates) !== playerState) return null;
    if (r.u32(world + O.w_phase) !== PRIME2_CONSTANTS.worldDone || r.u32(world + O.w_id) !== mlvl) return null;
    return { area: r.u32(m + O.sm_nextArea), transform: r.bytes(player + O.p_transform, TRANSFORM_BYTES) };
}

/** One consistent read of everything the pack decodes; null while memory can't be read, 'no-game'
 * before the game has made its state. */
export function readPrime2Raw(memory: GameMemory): Prime2Raw | 'no-game' | null {
    const r = new Reader(memory, PRIME2_GAME_ID);
    const frame = () => r.u32(PRIME2_SYMBOLS.stateManager + O.sm_updateFrame);
    return sampleWhole<Prime2Raw | 'no-game'>(frame, () => {
        const gameState = r.u32(PRIME2_SYMBOLS.gpGameState);
        /* the title and the arenas have no player, or several: the pack reads the one-player game */
        if (gameState === 0 || r.u32(gameState + O.gs_playerStates) === 0) return 'no-game';
        const mlvl = r.u32(gameState + O.gs_world);
        const count = r.u32(gameState + O.gs_worldStates + RSTL.vec_count);
        const first = r.u32(gameState + O.gs_worldStates + RSTL.vec_items);
        guard(count <= MAX_WORLDS, () => `${PRIME2_GAME_ID}: ${count} worlds in the save`);
        /* the list's count comes first, then its first player's pointer */
        const playerState = r.u32(gameState + O.gs_playerStates + 4);
        const hints = readHints(r, gameState + O.gs_hints, { game: PRIME2_GAME_ID, hintBytes: PRIME2_SIZES.SHintState });
        const scans = readScans(r, playerState + O.ps_scans, (scan, at) => scan.readUInt8(at) === SCANNED);
        const play = readPlay(r, playerState, mlvl);
        /* a short list reads as hints never raised or unknown, and Next would name a place far along */
        guard(play === null || !findPrime2World(mlvl) || hints.length === HINT_COUNT, () => `${PRIME2_GAME_ID}: ${hints.length} hints in play, not ${HINT_COUNT}`);
        guard(play === null || !findPrime2World(mlvl) || scans.length === SCAN_COUNT, () => `${PRIME2_GAME_ID}: ${scans.length} scans in play, not ${SCAN_COUNT}`);
        return {
            mlvl,
            worlds: Array.from({ length: count }, (_, i) => readWorld(r, first + i * PRIME2_SIZES.CWorldState)),
            player: r.bytes(playerState, PRIME2_SIZES.CPlayerState),
            hints,
            scans,
            play,
        };
    });
}

const itemAt = (no: number) => O.ps_powerups + 4 + no * PRIME2_SIZES.CPowerUp;
const amount = (player: Bytes, no: number) => player.readUInt32BE(itemAt(no) + O.pu_amount);
const capacity = (player: Bytes, no: number) => player.readUInt32BE(itemAt(no) + O.pu_capacity);
const holds = (player: Bytes) => (i: { readonly no: number }) => capacity(player, i.no) > 0;

interface KnownWorld {
    readonly id: Prime2WorldId;
    readonly rooms: number;
    readonly scenes: readonly number[];
    readonly save: Prime2WorldSave;
}

/** The pickups taken, by the bits their own rows and pins read. */
function takenPickups(worlds: readonly KnownWorld[]): Array<{ readonly item: number; readonly kind: PickupKind }> {
    return worlds.flatMap(({ id, save }) => {
        const relays = new Set(save.relays.map(withoutLayer));
        return pickupsIn(id).flatMap(p => (relays.has(withoutLayer(p.relay)) ? [{ item: p.item, kind: namePickup(p).kind }] : []));
    });
}

/** The rooms of the list of rooms Samus has been in: a cutscene's sets its bit too, and is none. */
function countRooms(worlds: readonly KnownWorld[]): number {
    const inScene = ({ scenes, save }: KnownWorld) => scenes.filter(i => ((save.visited[i >>> 5] ?? 0) >>> (i & 31)) & 1).length;
    return worlds.reduce((sum, w) => sum + countBits(w.save.visited, w.rooms) - inScene(w), 0);
}

function prime2Counters(player: Bytes, worlds: readonly KnownWorld[]): Record<string, number> {
    const taken = takenPickups(worlds);
    const count = (kind: PickupKind) => taken.filter(t => t.kind === kind).length;
    return {
        /* the HUD rounds what's left up */
        energy: Math.ceil(player.readFloatBE(O.ps_health)),
        energyMax: amount(player, PRIME2_ENERGY_TANKS) * TANK_ENERGY + TANK_ENERGY - 1,
        missiles: amount(player, PRIME2_MISSILES),
        missilesMax: capacity(player, PRIME2_MISSILES),
        powerBombs: amount(player, PRIME2_POWER_BOMBS),
        powerBombsMax: capacity(player, PRIME2_POWER_BOMBS),
        darkAmmo: amount(player, PRIME2_DARK_AMMO),
        darkAmmoMax: capacity(player, PRIME2_DARK_AMMO),
        lightAmmo: amount(player, PRIME2_LIGHT_AMMO),
        lightAmmoMax: capacity(player, PRIME2_LIGHT_AMMO),
        energyTanks: count('energy-tanks'),
        missileExpansions: count('missiles'),
        powerBombExpansions: count('power-bombs'),
        beamAmmoExpansions: count('beam-ammo'),
        skyTempleKeys: count('sky-temple-keys'),
        rooms: countRooms(worlds),
        logBook: player.readUInt32BE(O.ps_logDone),
    };
}

/* the last door's keys are given back one by one, and a key used is a key found all the same */
function keysFound(player: Bytes, worlds: readonly KnownWorld[]): Prime2Item[] {
    const taken = new Set(takenPickups(worlds).map(t => t.item));
    return PRIME2_KEYS.filter(k => holds(player)(k) || taken.has(k.no));
}

/** The flag sets of a world's areas, one bit an area: Samus has been there, or the map shows it. */
export const visitedSet = (worldId: Prime2WorldId): string => `visited.${worldId}`;
export const mappedSet = (worldId: Prime2WorldId): string => `mapped.${worldId}`;
/** The flag that a world's Map Station was used, which draws most of its Aether rooms. */
export const stationFlag = (worldId: Prime2WorldId): string => `map-station.${worldId}`;

/* the words a world's rooms fill: a list the game hasn't grown that far yet says no for the rest */
function roomBytes(words: readonly number[], rooms: number): number[] {
    return wordBytes(Array.from({ length: Math.ceil(rooms / 32) }, (_, i) => words[i] ?? 0));
}

export function prime2State(raw: Prime2Raw | 'no-game', asOf: number): GameState {
    const provenance = { source: 'ram' as const, asOf };
    const nowhere = { provenance, locationId: PRIME2_MENUS_ID, position: null, objectives: {}, flags: {} };
    if (raw === 'no-game') return { phase: 'title', ...nowhere };
    const world = findPrime2World(raw.mlvl);
    /* no world of the story: the title, file select, a multiplayer arena, or one still loading */
    if (!world) return { phase: 'menu', ...nowhere };
    if (!raw.play) return { phase: 'loading', ...nowhere, locationId: world.id };
    const worlds = raw.worlds.flatMap((save): KnownWorld[] => {
        const known = findPrime2World(save.mlvl);
        return known ? [{ id: known.id, rooms: known.rooms, scenes: known.scenes, save }] : [];
    });
    const state: GameState = {
        phase: 'in_stage',
        ...nowhere,
        locationId: world.id,
        position: positionOf(raw.play.transform, raw.play.area),
        inventory: [...PRIME2_UPGRADES.filter(holds(raw.player)), ...keysFound(raw.player, worlds)].map(i => i.id),
        counters: prime2Counters(raw.player, worlds),
        flagSets: Object.fromEntries([
            [HINTS_SET, [...raw.hints]],
            [LOG_SET, packBits(raw.scans)],
            ...worlds.flatMap(({ id, rooms, save }): Array<[string, number[]]> => [
                [visitedSet(id), roomBytes(save.visited, rooms)],
                [mappedSet(id), roomBytes(save.mapped, rooms)],
                [pickupSet(id), pickupBytes(id, save.relays)],
            ]),
        ]),
        flags: Object.fromEntries(worlds.map(({ id, save }) => [stationFlag(id), save.stationUsed])),
    };
    if (evaluate(TEMPLE_KEYS_TOLD, state) !== 'met') return state;
    return { ...state, counters: { ...state.counters, templeKeys: takenPickups(worlds).filter(t => t.kind === 'temple-keys').length } };
}

export const prime2Source: GamePlugin = {
    gameId: PRIME2_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'inventory', 'map_2d'],
    supportedBuildIds: new Map([[PRIME2_US_BUILD, { region: 'Metroid Prime 2: Echoes (US, G2ME01, rev 0)' }]]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readPrime2Raw(memory);
            return raw ? prime2State(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};
