/*! Derived from PrimeDecomp/prime (CC0-1.0): field meanings from its CStateManager, CGameState, CWorldState, CMapWorldInfo, CPlayerState and CHintOptions headers */
import { guard, type Bytes, type GameState, type Position3D } from '@mabelguide/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@mabelguide/sdk/plugin';
import { MEM1_END, MEM1_START, PRIME_CONSTANTS, PRIME_OFFSETS as O, PRIME_SIZES, PRIME_SYMBOLS } from './addresses.js';
import { PRIME_ARTIFACTS, PRIME_ENERGY_TANKS, PRIME_MISSILES, PRIME_POWER_BOMBS, PRIME_UPGRADES } from './items.js';
import { namePickup, pickupBytes, pickupSet, PRIME_PICKUPS, type PickupKind } from './pickups.js';
import { findPrimeWorld, LISTED_WORLDS, type PrimeWorldId } from './worlds.js';

export const PRIME_GAME_ID = 'metroid-prime';
/** The US disc's first revision: its header's id and revision, as the core reads them. */
export const PRIME_US_BUILD = 'GM8E01.00';
export const PRIME_MENUS_ID = 'menus';

/* more than any world has of either (areas, relays): a count past it isn't a list */
const MAX_WORLDS = 32;
const MAX_AREAS = 256;
const MAX_RELAYS = 512;
const MAX_HINTS = 64;
/** The disc's list of hints is this long, and the save's is made from it. */
export const HINT_COUNT = 32;
const WORD_BITS = 32;
const TANK_ENERGY = 100;
const TRANSFORM_BYTES = 48;
const FULL_TURN_DEG = 360;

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
    /** the world being played, once it runs and Samus is in it */
    readonly play: { readonly area: number; readonly transform: Bytes } | null;
}

const hex = (n: number) => `0x${n.toString(16)}`;

/* A read that couldn't be made: the whole sample is dropped, and the next poll reads again. */
class Unread extends Error {}

class Reader {
    constructor(private readonly memory: GameMemory) {}

    bytes(at: number, length: number): Bytes {
        const read = at >= MEM1_START && at + length <= MEM1_END ? this.memory.read(BigInt(at), length) : null;
        if (!read) throw new Unread(`metroid-prime: ${hex(at)} can't be read`);
        return read;
    }

    u32(at: number): number {
        return this.bytes(at, 4).readUInt32BE(0);
    }

    /** What a reference-counted pointer points at: it holds the address of {object, count}. */
    shared(at: number): number {
        return this.u32(this.u32(at));
    }

    words(at: number, count: number): number[] {
        if (count === 0) return [];
        const read = this.bytes(at, count * 4);
        return Array.from({ length: count }, (_, i) => read.readUInt32BE(i * 4));
    }

    bits(at: number): number[] {
        const count = this.u32(at + O.bits_count);
        guard(count <= MAX_AREAS, () => `metroid-prime: ${count} bits for a world's areas`);
        if (count === 0) return [];
        return this.words(this.u32(at + O.bits_words + O.vec_items), Math.ceil(count / WORD_BITS));
    }
}

function readWorld(r: Reader, at: number): PrimeWorldSave {
    const mailbox = r.shared(at + O.ws_mailbox);
    const mapInfo = r.shared(at + O.ws_mapInfo);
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

/** The state of each of the game's own hints, in the order of the disc's list. */
function readHints(r: Reader, gameState: number): number[] {
    const at = gameState + O.gs_hints;
    const count = r.u32(at + O.vec_count);
    guard(count <= MAX_HINTS, () => `metroid-prime: ${count} hints in the save`);
    if (count === 0) return [];
    const read = r.bytes(r.u32(at + O.vec_items), count * PRIME_SIZES.SHintState);
    return Array.from({ length: count }, (_, i) => {
        const state = read.readUInt32BE(i * PRIME_SIZES.SHintState);
        guard(state <= HINT_STATE.done, () => `metroid-prime: hint ${i} is in state ${state}`);
        return state;
    });
}

/** The world being played: null while one loads, or after a game was left (the manager is static, so
 * its last world's fields stay behind, over memory that is another's by then). */
function readPlay(r: Reader, playerState: number, mlvl: number): PrimeRaw['play'] {
    const m = PRIME_SYMBOLS.stateManager;
    const player = r.u32(m + O.sm_player);
    const world = r.u32(m + O.sm_world);
    if (r.u32(m + O.sm_initPhase) !== PRIME_CONSTANTS.initDone || player === 0 || world === 0) return null;
    /* the manager shares the save's CPlayerState while its world is the one being played */
    if (r.shared(m + O.sm_playerState) !== playerState) return null;
    if (r.u32(world + O.w_phase) !== PRIME_CONSTANTS.worldDone || r.u32(world + O.w_id) !== mlvl) return null;
    return { area: r.u32(m + O.sm_nextArea), transform: r.bytes(player + O.p_transform, TRANSFORM_BYTES) };
}

/** One consistent read of everything the pack decodes; null while memory can't be read, 'no-game'
 * before the game has made its state. */
export function readPrimeRaw(memory: GameMemory): PrimeRaw | 'no-game' | null {
    const r = new Reader(memory);
    try {
        const frame = () => r.u32(PRIME_SYMBOLS.stateManager + O.sm_updateFrame);
        const sampled = seqlockSample<PrimeRaw | 'no-game'>(frame, () => {
            const gameState = r.u32(PRIME_SYMBOLS.gpGameState);
            if (gameState === 0) return 'no-game';
            const mlvl = r.u32(gameState + O.gs_world);
            const count = r.u32(gameState + O.gs_worldStates + O.vec_count);
            const first = r.u32(gameState + O.gs_worldStates + O.vec_items);
            guard(count <= MAX_WORLDS, () => `metroid-prime: ${count} worlds in the save`);
            const playerState = r.shared(gameState + O.gs_playerState);
            const hints = readHints(r, gameState);
            const play = readPlay(r, playerState, mlvl);
            /* a short list reads as hints never raised or unknown, and Next would name a place far along */
            guard(play === null || !findPrimeWorld(mlvl) || hints.length === HINT_COUNT, () => `metroid-prime: ${hints.length} hints in play, not ${HINT_COUNT}`);
            return {
                mlvl,
                worlds: Array.from({ length: count }, (_, i) => readWorld(r, first + i * PRIME_SIZES.CWorldState)),
                player: r.bytes(playerState, PRIME_SIZES.CPlayerState),
                hints,
                play,
            };
        });
        return sampled?.value ?? null;
    } catch (e) {
        /* a pointer that led nowhere: the game was between two states, so this poll has no sample */
        if (e instanceof Unread) return null;
        throw e;
    }
}

const itemAt = (no: number) => O.ps_powerups + 4 + no * PRIME_SIZES.CPowerUp;
const amount = (player: Bytes, no: number) => player.readUInt32BE(itemAt(no));
const capacity = (player: Bytes, no: number) => player.readUInt32BE(itemAt(no) + 4);

/**
 * The game's axes to the app's: the game's z is up, so the app's height (y) is the game's z and its
 * z the game's y turned round, which keeps left and right as they are.
 */
export const toMapAxes = (p: readonly [number, number, number]): [number, number, number] => [p[0], p[2], 0 - p[1]];

function primePosition(play: NonNullable<PrimeRaw['play']>): Position3D {
    const at = (row: number, column: number) => play.transform.readFloatBE((row * 4 + column) * 4);
    const [x, y, z] = toMapAxes([at(0, 3), at(1, 3), at(2, 3)]);
    /* the way Samus faces is the transform's second column */
    const [fx, , fz] = toMapAxes([at(0, 1), at(1, 1), at(2, 1)]);
    const turn = (Math.atan2(fx, fz) * FULL_TURN_DEG) / (2 * Math.PI);
    return { x, y, z, headingDeg: (turn + FULL_TURN_DEG) % FULL_TURN_DEG, roomId: play.area };
}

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
        const visited = worlds.find(w => w.id === id)?.save.visited ?? [];
        return sum + Array.from({ length: rooms }, (_, i) => ((visited[Math.floor(i / WORD_BITS)] ?? 0) >>> i % WORD_BITS) & 1).filter(bit => bit === 1).length;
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
    };
}

/** The flag sets of a world's areas, one bit an area: Samus has been there, or the map shows it. */
export const visitedSet = (worldId: PrimeWorldId): string => `visited.${worldId}`;
export const mappedSet = (worldId: PrimeWorldId): string => `mapped.${worldId}`;
/** The flag that a world's Map Station was used, which draws most of its rooms. */
export const stationFlag = (worldId: PrimeWorldId): string => `map-station.${worldId}`;

/** The flag set of the game's hints: a byte a hint, its HINT_STATE. */
export const HINTS_SET = 'hints';
/** CHintOptions' EHintState. The game counts `waiting` down before it shows the hint, and a hint
 * whose place is reached is `done`, raised before or not. */
export const HINT_STATE = { never: 0, waiting: 1, shown: 2, done: 3 } as const;

const BITS_PER_BYTE = 8;
const BYTES_PER_WORD = 4;
/** Where area `i`'s bit is in either set. */
export const areaBit = (area: number): { index: number; mask: number } => ({ index: Math.floor(area / BITS_PER_BYTE), mask: 1 << area % BITS_PER_BYTE });
/* the game's words, bit 0 the first area, as the bytes a flag set is */
const wordBytes = (words: readonly number[]): number[] =>
    words.flatMap(word => Array.from({ length: BYTES_PER_WORD }, (_, i) => (word >>> (i * BITS_PER_BYTE)) & 0xff));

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
        position: primePosition(raw.play),
        inventory: [...PRIME_UPGRADES, ...PRIME_ARTIFACTS].filter(i => capacity(raw.player, i.no) > 0).map(i => i.id),
        counters: primeCounters(raw.player, worlds),
        flagSets: Object.fromEntries([
            [HINTS_SET, [...raw.hints]],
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
