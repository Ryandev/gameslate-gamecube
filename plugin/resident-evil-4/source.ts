/*! Derived from adonis-singh/re4 (CC0-1.0): field meanings from docs/ and config/; the retail places are addresses.ts' */
import { guard, type Bytes, type GameState, type Position3D } from '@mabelguide/sdk';
import { seqlockSample, type GameMemory, type GamePlugin } from '@mabelguide/sdk/plugin';
import { Mem1Reader, Unread } from '../gamecube/mem1.js';
import { TREASURE_LISTS } from './guide/treasures.js';
import { RE4_OFFSETS as O, RE4_SIZES, RE4_STEP, RE4_SYMBOLS } from './addresses.js';
import { beatenFlag, BOSSES, FIRST_OF_A_KIND, type Boss } from './bosses.js';
import { facingFlag, FOES, isBeforeHisPlace } from './foes.js';
import { RE4_KEYS, RE4_SUPPLIES, RE4_TREASURES, RE4_WEAPONS, treasureCounter } from './items.js';
import { enemiesOf, readLiveFoes, type LiveFoe } from './live-foes.js';
import { DOORS_SET, STORY_SET } from './marks.js';
import { nextFlagsOf } from './next-flag.js';
import { MEDALLION_ROOMS, medallionsShot } from './medallions.js';
import { enteredFlag, findRoom, flagBit, furnitureSet, RE4_US_BUILD, RE4_US_DISC_2, roomFlagsSet, roomId, ROOMS, roomTakenSet, SEVERAL_MAPS, TAKEN_SET } from './rooms.js';
import { spotId, toMap } from './units.js';

export const RE4_GAME_ID = 'resident-evil-4';
export const RE4_MENUS_ID = 'menus';

/* more than the game has of either: a count past it isn't a list */
const MAX_ITEMS = 512;
const MAX_ROOMS = 256;
const IN_USE = 1;
const LOADED_BITS = 0x1fff;
const FULL_TURN_DEG = 360;
const VEC_BYTES = 12;

export interface HeldRaw {
    readonly no: number;
    readonly count: number;
    /** whose case it is in: the character's number */
    readonly owner: number;
    /** the rounds in it, for a gun */
    readonly loaded: number;
}

export interface RoomRaw {
    readonly room: number;
    readonly entered: boolean;
    /** what the room's own script has marked */
    readonly flags: readonly number[];
    /** a bit for each item taken in it that has none in the game's own list */
    readonly taken: readonly number[];
    /** two bytes for each piece of furniture: a medallion's lowest bit is that it was shot */
    readonly furniture: readonly number[];
}

export interface Re4Raw {
    readonly step: number;
    readonly room: number;
    readonly chapter: number;
    readonly playTime: number;
    readonly pesetas: number;
    readonly health: readonly [number, number];
    readonly partnerHealth: readonly [number, number];
    readonly character: number;
    readonly taken: readonly number[];
    /** what the story has marked, and the doors opened for good */
    readonly story: readonly number[];
    readonly doors: readonly number[];
    /** a bit for each entry of the lists of who is about: it was beaten */
    readonly beaten: readonly number[];
    readonly foes: readonly LiveFoe[];
    readonly held: readonly HeldRaw[];
    readonly rooms: readonly RoomRaw[];
    /** where the player stands, in the game's own units, and the turn in radians */
    readonly player: { readonly at: readonly [number, number, number]; readonly turn: number } | null;
}

const bytesOf = (b: Bytes, at: number, length: number): number[] => Array.from({ length }, (_, i) => b.readUInt8(at + i));

function readHeld(r: Mem1Reader): HeldRaw[] {
    const count = r.u32(RE4_SYMBOLS.items + O.im_count);
    guard(count <= MAX_ITEMS, () => `resident-evil-4: ${count} places for items`);
    if (count === 0) return [];
    const list = r.bytes(r.u32(RE4_SYMBOLS.items + O.im_list), count * RE4_SIZES.item);
    return Array.from({ length: count }, (_, i) => i * RE4_SIZES.item)
        .filter(at => (list.readUInt8(at + O.i_flags) & IN_USE) !== 0)
        .map(at => ({ no: list.readUInt16BE(at + O.i_id), count: list.readUInt16BE(at + O.i_count), owner: list.readUInt8(at + O.i_owner), loaded: list.readUInt16BE(at + O.i_loaded) & LOADED_BITS }));
}

function readRooms(r: Mem1Reader): RoomRaw[] {
    const count = r.u16(RE4_SYMBOLS.rooms + O.rm_count);
    guard(count > 0 && count <= MAX_ROOMS, () => `resident-evil-4: ${count} rooms in the save`);
    const records = r.bytes(r.u32(RE4_SYMBOLS.rooms + O.rm_records), count * RE4_SIZES.roomRecord);
    return Array.from({ length: count }, (_, i) => i * RE4_SIZES.roomRecord).map(at => ({
        room: records.readUInt16BE(at + O.r_room),
        entered: records.readUInt8(at + O.r_entered) !== 0,
        flags: bytesOf(records, at + O.r_flags, RE4_SIZES.roomFlags),
        taken: bytesOf(records, at + O.r_taken, RE4_SIZES.roomTakenFlags),
        furniture: bytesOf(records, at + O.r_furniture, RE4_SIZES.furnitureFlags),
    }));
}

function readPlayer(r: Mem1Reader): Re4Raw['player'] {
    const at = r.u32(RE4_SYMBOLS.player);
    if (at === 0) return null;
    const place = r.bytes(at + O.p_position, VEC_BYTES);
    return { at: [place.readFloatBE(0), place.readFloatBE(4), place.readFloatBE(8)], turn: r.bytes(at + O.p_turnY, 4).readFloatBE(0) };
}

/** One consistent read of everything the pack decodes; null while memory can't be read, 'no-game'
 * before the game has made its globals and its rooms' records: a boot's first moments, not a fault. */
export function readRe4Raw(memory: GameMemory): Re4Raw | 'no-game' | null {
    const r = new Mem1Reader(memory, RE4_GAME_ID);
    try {
        const g = r.u32(RE4_SYMBOLS.global);
        if (g === 0 || r.u16(RE4_SYMBOLS.rooms + O.rm_count) === 0) return 'no-game';
        const sampled = seqlockSample<Re4Raw>(
            () => r.u32(g + O.g_frame),
            () => {
                const save = r.bytes(g + O.g_save, O.g_saveEnd - O.g_save);
                const at = (offset: number): number => offset - O.g_save;
                return {
                    step: r.bytes(g + O.g_step, 1).readUInt8(0),
                    room: save.readUInt16BE(at(O.g_room)),
                    chapter: save.readUInt8(at(O.g_chapter)),
                    playTime: save.readUInt32BE(at(O.g_playTime)),
                    pesetas: save.readUInt32BE(at(O.g_pesetas)),
                    health: [save.readInt16BE(at(O.g_health)), save.readInt16BE(at(O.g_healthMax))],
                    partnerHealth: [save.readInt16BE(at(O.g_partnerHealth)), save.readInt16BE(at(O.g_partnerHealthMax))],
                    character: save.readUInt8(at(O.g_character)),
                    taken: bytesOf(save, at(O.g_taken), RE4_SIZES.takenFlags),
                    story: bytesOf(save, at(O.g_story), RE4_SIZES.storyFlags),
                    doors: bytesOf(save, at(O.g_doors), RE4_SIZES.doorFlags),
                    beaten: bytesOf(save, at(O.g_beaten), RE4_SIZES.beatenList * RE4_SIZES.beatenLists),
                    foes: readLiveFoes(r),
                    held: readHeld(r),
                    rooms: readRooms(r),
                    player: readPlayer(r),
                };
            },
        );
        return sampled?.value ?? null;
    } catch (e) {
        /* a pointer that led nowhere: the game was between two states, so this poll has no sample */
        if (e instanceof Unread) return null;
        throw e;
    }
}

function positionOf(at: readonly [number, number, number], turn: number, room: number): Position3D {
    const [x, y, z] = toMap(at);
    const degrees = (turn * FULL_TURN_DEG) / (2 * Math.PI);
    return { x, y, z, headingDeg: ((degrees % FULL_TURN_DEG) + FULL_TURN_DEG) % FULL_TURN_DEG, roomId: SEVERAL_MAPS.has(room) ? spotId([x, y, z]) : room };
}

function isTaken({ taken }: Re4Raw, flag: number): boolean {
    const { index, mask } = flagBit(flag);
    return ((taken[index] ?? 0) & mask) !== 0;
}

function isBossBeaten({ beaten }: Re4Raw, { list, entries }: Pick<Boss, 'list' | 'entries'>): boolean {
    return entries.every(entry => {
        const { index, mask } = flagBit(entry);
        return ((beaten[list * RE4_SIZES.beatenList + index] ?? 0) & mask) !== 0;
    });
}

function countersOf(raw: Re4Raw, held: readonly HeldRaw[]): Record<string, number> {
    const holds = (no: number): number => held.filter(i => i.no === no).reduce((sum, i) => sum + i.count, 0);
    const loaded = (guns: readonly string[]): number =>
        RE4_WEAPONS.filter(w => guns.includes(w.id)).reduce((n, w) => n + held.filter(i => w.nos.includes(i.no)).reduce((sum, i) => sum + i.loaded, 0), 0);
    return {
        /* whoever is played: the game swaps the two's health and money when it swaps them */
        health: Math.max(0, raw.health[0]),
        healthMax: raw.health[1],
        pesetas: raw.pesetas,
        chaptersDone: raw.chapter,
        medallions: medallionsShot(raw.rooms),
        ...Object.fromEntries(TREASURE_LISTS.map(l => [l.counter, l.treasures.filter(t => isTaken(raw, t.flag)).length])),
        ...Object.fromEntries(RE4_SUPPLIES.map(s => [s.counter, [s.no, ...(s.also ?? [])].reduce((n, no) => n + holds(no), loaded(s.guns ?? []))])),
        ...Object.fromEntries(RE4_TREASURES.map(t => [treasureCounter(t.id), t.nos.reduce((n, no) => n + holds(no), 0)])),
    };
}

/* Most of the hundred rooms' furniture stands whole and nothing asks after it, so it is left out. Where a
 * medallion hangs it is always sent: a set left out is one not read, and "none shot yet" is known. */
const isFurnitureSent = ({ room, furniture }: RoomRaw): boolean => MEDALLION_ROOMS.has(room) || furniture.some(b => b !== 0);

const CARRIED = [...RE4_WEAPONS, ...RE4_KEYS, ...RE4_TREASURES];

export function re4State(raw: Re4Raw | 'no-game', asOf: number): GameState {
    const provenance = { source: 'ram' as const, asOf };
    const nowhere = { provenance, locationId: RE4_MENUS_ID, position: null, objectives: {}, flags: {} };
    if (raw === 'no-game' || raw.step === RE4_STEP.start) return { phase: 'title', ...nowhere };
    const room = findRoom(raw.room);
    /* the ending, and the side games' own rooms */
    if (!room || raw.step === RE4_STEP.ending) return { phase: 'menu', ...nowhere };
    const here = { ...nowhere, locationId: roomId(room.no) };
    const playing = raw.step === RE4_STEP.play || raw.step === RE4_STEP.options;
    const held = raw.held.filter(i => i.owner === raw.character);
    const known = raw.rooms.filter(r => findRoom(r.room));
    /* a door's load takes some seconds, and the game keeps all it knows meanwhile: without it the app
     * would forget what is told and held, and show every chapter by name */
    const foes = playing && raw.player ? raw.foes.filter(f => !isBeforeHisPlace(f.foe, room.no)) : [];
    const place =
        playing && raw.player
            ? {
                  phase: raw.step === RE4_STEP.play ? ('in_stage' as const) : ('paused' as const),
                  position: positionOf(raw.player.at, raw.player.turn, room.no),
                  enemies: enemiesOf(foes, (at, turn) => positionOf(at, turn, room.no)),
              }
            : { phase: 'loading' as const };
    const state: GameState = {
        ...here,
        ...place,
        inventory: CARRIED.filter(w => held.some(i => w.nos.includes(i.no))).map(w => w.id),
        counters: countersOf(raw, held),
        flagSets: {
            [TAKEN_SET]: [...raw.taken],
            [STORY_SET]: [...raw.story],
            [DOORS_SET]: [...raw.doors],
            ...Object.fromEntries(known.flatMap(r => [[roomTakenSet(r.room), [...r.taken]], [roomFlagsSet(r.room), [...r.flags]]])),
            ...Object.fromEntries(known.filter(isFurnitureSent).map(r => [furnitureSet(r.room), [...r.furniture]])),
        },
        flags: {
            ...Object.fromEntries(known.map(r => [enteredFlag(r.room), r.entered])),
            ...Object.fromEntries([...BOSSES, ...FIRST_OF_A_KIND].map(b => [beatenFlag(b.id), isBossBeaten(raw, b)])),
            ...Object.fromEntries(FOES.map(f => [facingFlag(f.id), foes.some(x => x.foe === f.id)])),
        },
    };
    return { ...state, flags: { ...state.flags, ...nextFlagsOf(state, raw.chapter) } };
}

export const re4Source: GamePlugin = {
    gameId: RE4_GAME_ID,
    stateSchemaVersion: 2,
    capabilities: ['location', 'stats', 'inventory', 'map_2d'],
    supportedBuildIds: new Map([
        [RE4_US_BUILD, { region: 'Resident Evil 4 (US, G4BE08, disc 1)' }],
        [RE4_US_DISC_2, { region: 'Resident Evil 4 (US, G4BE08, disc 2)' }],
    ]),
    executableHints: [],
    createSession: memory => ({
        poll: () => {
            const raw = readRe4Raw(memory);
            return raw ? re4State(raw, Date.now()) : null;
        },
        close: () => undefined,
    }),
};

/** The rooms' flag sets, for the catalogue to declare. */
export const RE4_FLAG_SETS: readonly string[] = [TAKEN_SET, STORY_SET, DOORS_SET, ...ROOMS.flatMap(r => [roomTakenSet(r.no), roomFlagsSet(r.no), furnitureSet(r.no)])];
