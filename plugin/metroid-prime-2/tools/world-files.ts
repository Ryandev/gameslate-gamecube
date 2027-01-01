/*! Derived from PrimeDecomp/echoes (CC0-1.0): the MLVL, MAPA and string-table layouts as its CWorld, CMapArea and CStringTable read them */
import { guard, guardNotNull, type Bytes } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import { Cursor, type Affine3, type Vec3 } from '../../metroid/cursor.js';
import { openPak, type Pak } from '../../metroid/pak.js';
import { parseRoomMap, SHOWN, type RoomSurface } from '../../metroid/room-map.js';
import type { WorldDock } from '../../metroid/ways.js';
import { LZO_CHUNKS } from '../../metroid/rooms/unpack.js';

/* A world's own files in this game's archives. */
const STRG_MAGIC = 0x87654321;
const MLVL_MAGIC = 0xdeafbabe;
const MLVL_VERSION = 23;

/** One of this game's archives: its packed resources are LZO's. */
export const openPrime2Pak = (file: ByteRange): Pak => openPak(file, LZO_CHUNKS);

/** A string table's strings in its first language. */
export function stringsOf(strg: Bytes): string[] {
    const c = new Cursor(strg);
    guard(c.u32() === STRG_MAGIC, 'not a string table');
    const version = c.u32();
    guard(version <= 1, () => `a string table of version ${version}`);
    const languages = c.u32();
    const count = c.u32();
    /* a language's entry is {code, offset, size}, without the size in version 0 */
    c.skip(4);
    const offset = c.u32();
    c.at = 16 + languages * (version === 1 ? 12 : 8);
    if (version === 1) {
        /* the strings' own names, which only version 1 has */
        c.skip(4);
        c.skip(c.u32());
    }
    c.skip(offset);
    /* version 0's strings start with their size */
    if (version === 0) c.skip(4);
    const strings = c.at;
    return Array.from({ length: count }, (_, i) => {
        c.at = strings + i * 4;
        c.at = strings + c.u32();
        let text = '';
        for (let unit = c.u16(); unit !== 0; unit = c.u16()) text += String.fromCharCode(unit);
        return text;
    });
}

/** The first of them: a room's or a world's name. */
export function firstString(strg: Bytes): string {
    const [first] = stringsOf(strg);
    guardNotNull(first, 'a string table of no strings');
    return first;
}

export interface WorldRoom {
    readonly nameId: number;
    readonly transform: Affine3;
    /** the room itself (MREA) */
    readonly areaId: number;
    /** what the scripts of any room name it by */
    readonly key: number;
    /** its doorways, in the order its script's doors number them */
    readonly docks: readonly WorldDock[];
    /** whether a layer of its script is on when a game begins */
    readonly startsOn: (layer: number) => boolean;
}

export interface WorldFile {
    readonly nameId: number;
    /** Dark Aether's name for it */
    readonly darkNameId: number;
    /** the SAVW: what of the world a save keeps */
    readonly saveId: number;
    readonly rooms: readonly WorldRoom[];
    /** the MAPW: each room's MAPA */
    readonly mapId: number;
}

function skipName(c: Cursor): void {
    const end = c.bytes.indexOf(0, c.at);
    guard(end >= 0, 'a name has no end');
    c.at = end + 1;
}

function readRoom(c: Cursor): Omit<WorldRoom, 'startsOn'> {
    const nameId = c.u32();
    const transform = c.affine();
    /* the box */
    c.skip(24);
    const areaId = c.u32();
    const key = c.u32();
    /* attached rooms, two dependency lists and their offsets */
    c.skip(2 * c.u32());
    c.skip(8 * c.u32());
    c.skip(8 * c.u32());
    c.skip(4 * c.u32());
    const docks = c.list(c.u32(), () => {
        const to = c.list(c.u32(), () => ({ room: c.u32(), dock: c.u32() }));
        const corners = c.list(c.u32(), (): Vec3 => [c.f32(), c.f32(), c.f32()]);
        const middle = (axis: 0 | 1 | 2) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
        return { to, at: [middle(0), middle(1), middle(2)] as const };
    });
    /* the code its script needs, by name, and where each layer's starts; then the room's own name */
    c.list(c.u32(), () => skipName(c));
    c.skip(4 * c.u32());
    skipName(c);
    return { nameId, transform, areaId, key, docks };
}

/** A world's rooms (areas), Aether's and Dark Aether's, in the order the game numbers them. */
export function parseMlvl(bytes: Bytes): WorldFile {
    const c = new Cursor(bytes);
    guard(c.u32() === MLVL_MAGIC, 'not a world (MLVL)');
    const version = c.u32();
    guard(version === MLVL_VERSION, () => `a world of version ${version}`);
    const [nameId, darkNameId] = [c.u32(), c.u32()];
    c.skip(4);
    const saveId = c.u32();
    /* the sky */
    c.skip(4);
    const read = c.list(c.u32(), () => readRoom(c));
    const mapId = c.u32();
    c.skip(4);
    /* the world's music */
    skipName(c);
    const layers = c.list(c.u32(), () => {
        c.skip(4);
        const [high, low] = [c.u32(), c.u32()];
        return (layer: number) => (((layer < 32 ? low : high) >>> (layer % 32)) & 1) === 1;
    });
    guard(layers.length === read.length, () => `${read.length} rooms have their layers in ${layers.length}`);
    const rooms = read.map((room, i) => ({ ...room, startsOn: (layer: number) => layers[i]?.(layer) ?? false }));
    return { nameId, darkNameId, saveId, rooms, mapId };
}

/** The memory relays a save of the world keeps, by their ids. */
export function parseSavedRelays(bytes: Bytes): number[] {
    /* a magic, a version, the rooms' count, then the cinematics it keeps */
    const c = new Cursor(bytes, 12);
    c.skip(4 * c.u32());
    return c.list(c.u32(), () => c.u32());
}

/** CMappableObject's kinds the map draws as a door, by what opens them. */
export type DoorKind = 'any' | 'missile' | 'dark' | 'annihilator' | 'light' | 'super-missile' | 'seeker' | 'power-bomb' | 'translator';
const DOORS: Readonly<Record<number, DoorKind>> = {
    0: 'any',
    1: 'missile',
    2: 'dark',
    3: 'annihilator',
    4: 'light',
    5: 'super-missile',
    6: 'seeker',
    7: 'power-bomb',
    23: 'translator',
};
export type StationKind = 'lift' | 'save' | 'ammo' | 'portal';
/* the arrows that point to a floor above or below, and the energy controllers, have no mark */
const STATIONS: Readonly<Record<number, StationKind>> = { 16: 'lift', 17: 'save', 20: 'ammo', 21: 'portal' };

export type MapObject = { readonly kind: 'door'; readonly opens: DoorKind; readonly at: Vec3 } | { readonly kind: StationKind; readonly at: Vec3 };

function objectOf(type: number, at: Vec3): MapObject | undefined {
    const opens = DOORS[type];
    if (opens) return { kind: 'door', opens, at };
    const kind = STATIONS[type];
    return kind ? { kind, at } : undefined;
}

export interface RoomMap {
    readonly dark: boolean;
    /** one of SHOWN */
    readonly visibility: number;
    /** how far up or down the game's map screen moves the room, to lay a floor over another */
    readonly lift: number;
    readonly objects: readonly MapObject[];
    readonly surfaces: readonly RoomSurface[];
}

const DARK = 1;

export function parseMapa(bytes: Bytes): RoomMap {
    const { flags, visibility, lift, objects, surfaces } = parseRoomMap(bytes, true);
    guard(flags === 0 || flags === DARK, () => `a room map with flags ${flags}`);
    guard(lift[0] === 0 && lift[1] === 0, 'a room map moved sideways');
    return { dark: flags === DARK, visibility, lift: lift[2], objects: objects.map(o => objectOf(o.type, o.at)).filter(o => o !== undefined), surfaces };
}

/** Whether a used Map Station draws the room: Aether's alone, and none the game's map never shows. */
export const drawnByStation = ({ dark, visibility }: Pick<RoomMap, 'dark' | 'visibility'>): boolean => visibility === SHOWN.byStation && !dark;

/**
 * A room the player can be in: it has a name, and isn't one the game's map never shows that holds
 * nothing either (the rooms of the ending and of a cutscene's copy).
 */
export const isPlace = (name: string | undefined, map: RoomMap): boolean => name !== undefined && !(map.visibility === SHOWN.never && map.objects.length === 0);
