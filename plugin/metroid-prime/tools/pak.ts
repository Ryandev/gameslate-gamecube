/*! Derived from PrimeDecomp/prime (CC0-1.0): the MLVL and string-table layouts as its CWorld and CStringTable read them */
import { guard, type Bytes } from '@mabelguide/sdk';
import type { ByteRange } from '../../gamecube/disc.js';
import { INFLATE } from '../../metroid/rooms/unpack.js';
import { Cursor, type Affine3, type Vec3 } from '../../metroid/cursor.js';
import { openPak, type Pak } from '../../metroid/pak.js';
import type { WorldDock } from '../../metroid/ways.js';

/* A world's own files in this game's archives. */
const STRG_MAGIC = 0x87654321;
const MLVL_MAGIC = 0xdeafbabe;

/** One of this game's archives: its packed resources are zlib's. */
export const openPrimePak = (file: ByteRange): Pak => openPak(file, INFLATE);

/** A string of a string table, in its first language. */
export function stringOf(strg: Bytes, index: number): string {
    const c = new Cursor(strg);
    guard(c.u32() === STRG_MAGIC, 'not a string table');
    c.u32();
    const languages = c.u32();
    const count = c.u32();
    guard(index < count, () => `no string ${index} in a table of ${count}`);
    c.u32();
    const table = 16 + languages * 8 + c.u32() + 4;
    let at = table + strg.readUInt32BE(table + 4 * index);
    let text = '';
    for (let unit = strg.readUInt16BE(at); unit !== 0; unit = strg.readUInt16BE(at)) {
        text += String.fromCharCode(unit);
        at += 2;
    }
    return text;
}
/** A room's or a world's name: its table's first. */
export const firstString = (strg: Bytes): string => stringOf(strg, 0);

export interface WorldRoom {
    readonly nameId: number;
    readonly transform: Affine3;
    /** the room itself (MREA) */
    readonly areaId: number;
    /** what the scripts of any room name it by */
    readonly key: number;
    /** its doorways */
    readonly docks: readonly WorldDock[];
    /** whether a layer of its script is on as a game begins */
    readonly startsOn: (layer: number) => boolean;
}

/** A memory relay: once it is set, entering its target's room sends the target this message. */
export interface WorldRelay {
    readonly relay: number;
    readonly target: number;
    readonly message: number;
}

export interface WorldFile {
    readonly rooms: readonly WorldRoom[];
    readonly relays: readonly WorldRelay[];
    /** the SAVW: what of the world a save keeps */
    readonly saveId: number;
    /** the MAPW: each room's MAPA */
    readonly mapId: number;
}

/** Each room's layers that are on as a game begins, from past the world's own script, its sounds and its music. */
function readLayers(c: Cursor, rooms: number): Array<(layer: number) => boolean> {
    c.skip(1);
    const objects = c.u32();
    guard(objects === 0, 'a world with a script of its own');
    c.skip(8 * c.u32());
    const musicEnd = c.bytes.indexOf(0, c.at);
    guard(musicEnd >= 0, "a world's music has no end");
    c.at = musicEnd + 1;
    const count = c.u32();
    guard(count === rooms, () => `a world of ${rooms} rooms has the layers of ${count}`);
    return c.list(count, () => {
        c.skip(4);
        const [high, low] = [c.u32(), c.u32()];
        return layer => ((layer < 32 ? low >>> layer : high >>> (layer - 32)) & 1) === 1;
    });
}

/** A world's rooms (areas), in the order the game numbers them. */
export function parseMlvl(bytes: Bytes): WorldFile {
    const c = new Cursor(bytes);
    guard(c.u32() === MLVL_MAGIC, 'not a world (MLVL)');
    /* its version, its name; then its save file and the sky */
    c.skip(8);
    const saveId = c.u32();
    c.skip(4);
    const relays = c.list(c.u32(), () => {
        const entry = { relay: c.u32(), target: c.u32(), message: c.u16() };
        /* whether it's sent once the room is running too */
        c.skip(1);
        return entry;
    });
    const count = c.u32();
    c.u32();
    const rooms = c.list(count, () => {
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
            const middle = (axis: 0 | 1 | 2): number => corners.reduce((sum, p) => sum + p[axis], 0) / corners.length;
            return { to, at: [middle(0), middle(1), middle(2)] as const };
        });
        return { nameId, transform, areaId, key, docks };
    });
    const mapId = c.u32();
    const layers = readLayers(c, count);
    return { rooms: rooms.map((room, i) => ({ ...room, startsOn: (layer: number) => layers[i]?.(layer) ?? false })), relays, saveId, mapId };
}
