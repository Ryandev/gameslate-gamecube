import { guard, guardNotNull, type Bytes } from '@mabelguide/sdk';
import { toMapAxes } from '../axes.js';
import { layerOf } from '../area-bits.js';
import { Cursor, type Vec3 } from '../cursor.js';
import type { PlacedThing } from '../rooms/room-file.js';
import type { Pak } from '../pak.js';
import { goesForGood, type LayerSwitch, type RoomLayer } from './layer-switches.js';

/*
 * The log book of either game, read from the player's disc: every scan that goes into it, by its place in
 * the list a save keeps, and everything in the rooms' scripts that Samus scans for it. What a thing is
 * scanned as stands among its properties, whose order each of some eighty kinds has of its own, so they are
 * searched for the ids of the log's scans; its health and its looks are looked for the same way.
 */

/** What a thing is drawn with: one look of a character's file, or a model. */
export interface Look {
    readonly file: number;
    readonly character?: number;
}

export interface LogPlace<WorldId extends string = string> {
    readonly world: WorldId;
    readonly room: number;
    /** in the map's axes */
    readonly at: Vec3;
    readonly health?: number | undefined;
    readonly look?: Look | undefined;
}

/** A scan as the disc tells of it, before its rooms are read. */
export interface LogScan<Group extends string = string> {
    readonly id: number;
    /** where its bit is */
    readonly place: number;
    readonly group: Group;
    /** the disc's own name for it, where it has one: what the guide's words go by. They go by the title else */
    readonly name?: string;
}

export interface LogEntry<Group extends string = string, WorldId extends string = string> extends LogScan<Group> {
    readonly title: string;
    /** what the guide's words for it go by */
    readonly key: string;
    readonly places: readonly LogPlace<WorldId>[];
    /** the game takes all that is scanned for it away for good, sooner or later */
    readonly goes: boolean;
}

/** Tells two forms of one title apart: the one met first is in the lower room. */
export const firstRoom = ({ places }: LogEntry): number => places[0]?.room ?? 0;

/** The scans a world's save file (SAVW) lists, each with its kind: both games' start alike. */
export function parseSavedScans(bytes: Bytes): { readonly id: number; readonly kind: number }[] {
    /* a magic, a version and the rooms' count; then the cinematics, the relays, the layers and the doors */
    const c = new Cursor(bytes, 12);
    for (const words of [1, 1, 2, 1]) c.skip(4 * words * c.u32());
    return c.list(c.u32(), () => ({ id: c.u32(), kind: c.u32() }));
}

/** The places of a list of scans, as the game sorts it: by id, each once. */
export const placesOf = (ids: Iterable<number>): Map<number, number> => new Map([...new Set(ids)].sort((a, b) => a - b).map((id, place) => [id, place]));

/** Ids to look for, with which two bytes one may start: nearly every word is passed over by those alone. */
export interface Wanted {
    readonly has: (id: number) => boolean;
    readonly starts: Uint8Array;
}
export function wanted(ids: Iterable<number>): Wanted {
    const all = new Set(ids);
    const starts = new Uint8Array(0x10000);
    for (const id of all) starts[id >>> 16] = 1;
    return { has: id => all.has(id), starts };
}

/** Every one of the ids among some bytes, where it stands. Nothing says an id starts on a whole word. */
export function findIds({ data }: Bytes, { has, starts }: Wanted): { readonly id: number; readonly at: number }[] {
    const found: { id: number; at: number }[] = [];
    let start = data[0] ?? 0;
    for (let i = 1; i + 2 < data.length; i++) {
        start = ((start << 8) | (data[i] ?? 0)) & 0xffff;
        if (starts[start] === 0) continue;
        const id = ((start << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0)) >>> 0;
        if (has(id)) found.push({ id, at: i - 1 });
    }
    return found;
}

/** An object of a room's script. */
export interface ScannedThing {
    /** its id in its room, its layer among its bits */
    readonly id: number;
    /** in the game's axes */
    readonly at: () => Vec3;
    /** how it stands there: for a thing that is drawn, as no other has a turn and a size */
    readonly stands: () => Pick<PlacedThing, 'at' | 'turn' | 'size'>;
    readonly properties: readonly Bytes[];
    readonly health: () => number | undefined;
}

/** The files of one world's archive, by what they hold. */
export interface ArchiveFiles {
    readonly pak: Pak;
    readonly characters: Wanted;
    readonly models: Wanted;
    readonly skins: Wanted;
    readonly texts: Wanted;
}
export const filesIn = (pak: Pak): ArchiveFiles => ({ pak, characters: wanted(pak.ids('ANCS')), models: wanted(pak.ids('CMDL')), skins: wanted(pak.ids('CSKR')), texts: wanted(pak.ids('STRG')) });

/** What a thing's properties name as its looks. */
export function lookOf(properties: readonly Bytes[], { characters, models }: ArchiveFiles): Look | undefined {
    const first = (properties: readonly Bytes[], files: Wanted) =>
        properties.flatMap(bytes => findIds(bytes, files).map(({ id, at }) => ({ id, bytes, at })))[0];
    const character = first(properties, characters);
    if (character) return { file: character.id, character: new Cursor(character.bytes, character.at + 4).u32() };
    const model = first(properties, models);
    return model && { file: model.id };
}

/** The model of one of a character file's looks: a record of its number, its version, a name, then the model, its skin and its bones. */
export function modelOfLook({ pak, models, skins }: ArchiveFiles, { file, character }: Look): number {
    if (character === undefined) return file;
    const bytes = pak.read('ANCS', file);
    for (const { at } of findIds(bytes, wanted([character]))) {
        const nameEnd = bytes.indexOf(0, at + 6);
        if (nameEnd < 0 || nameEnd + 9 > bytes.length) continue;
        const model = bytes.readUInt32BE(nameEnd + 1);
        if (models.has(model) && skins.has(bytes.readUInt32BE(nameEnd + 5))) return model;
    }
    throw new Error(`no look ${character} in the characters 0x${file.toString(16)}`);
}

/** The text a scan shows, a string table. */
export function textOf({ pak, texts }: ArchiveFiles, scan: number): Bytes {
    const found = findIds(pak.read('SCAN', scan), texts)[0];
    guardNotNull(found, () => `scan 0x${scan.toString(16)} has no text`);
    return pak.read('STRG', found.id);
}

/** A string without the marks of its colours and its breaks. */
export const plainText = (text: string): string =>
    text
        .replace(/&[^;]*;/g, '')
        .replace(/''/g, '"')
        .replace(/\s+/g, ' ')
        .trim();

/** A room's script, as far as the log book goes. */
export interface ScannedRoom {
    /** what scripts name it by */
    readonly key: number;
    readonly startsOn: (layer: number) => boolean;
    readonly things: readonly ScannedThing[];
    readonly switches: readonly LayerSwitch[];
}

/** One world's part of the log. */
export interface WorldLog<WorldId extends string> {
    readonly world: WorldId;
    /** each scan's title, of those whose files are in the world's archive */
    readonly titles: ReadonlyMap<number, string>;
    readonly places: ReadonlyMap<number, readonly LogPlace<WorldId>[]>;
    /** the layers each scan's things are on */
    readonly layers: ReadonlyMap<number, readonly RoomLayer[]>;
    readonly switches: readonly LayerSwitch[];
}

/** What of the log is scanned in a world's rooms. */
export function readWorldLog<WorldId extends string>(
    world: WorldId,
    files: ArchiveFiles,
    { scans, rooms, titleOf }: { readonly scans: ReadonlyMap<number, LogScan>; readonly rooms: Iterable<ScannedRoom>; readonly titleOf: (scan: LogScan) => string },
): WorldLog<WorldId> {
    const places = new Map<number, LogPlace<WorldId>[]>();
    const layers = new Map<number, RoomLayer[]>();
    const switches: LayerSwitch[] = [];
    const logged = wanted(scans.keys());
    let room = 0;
    for (const { key, startsOn, things, switches: turned } of rooms) {
        for (const s of turned) switches.push(s);
        for (const { id: thing, at, properties, health } of things) {
            const ids = new Set(properties.flatMap(bytes => findIds(bytes, logged).map(f => f.id)));
            if (ids.size === 0) continue;
            const place = { world, room, at: toMapAxes(at()), health: health(), look: lookOf(properties, files) };
            const layer = { room: key, layer: layerOf(thing), startsOn: startsOn(layerOf(thing)) };
            for (const id of ids) {
                places.set(id, [...(places.get(id) ?? []), place]);
                layers.set(id, [...(layers.get(id) ?? []), layer]);
            }
        }
        room++;
    }
    const titles = new Map(files.pak.ids('SCAN').flatMap(id => {
        const scan = scans.get(id);
        return scan ? [[id, titleOf(scan)] as const] : [];
    }));
    return { world, titles, places, layers, switches };
}

/** The whole log, in the worlds' order, then the list's. */
export function joinLog<Group extends string, WorldId extends string>(scans: ReadonlyMap<number, LogScan<Group>>, worlds: readonly WorldLog<WorldId>[]): LogEntry<Group, WorldId>[] {
    const switches = worlds.flatMap(w => w.switches);
    const entries = [...scans.values()].map((scan): LogEntry<Group, WorldId> => {
        const places = worlds.flatMap(w => w.places.get(scan.id) ?? []);
        const title = worlds.flatMap(w => w.titles.get(scan.id) ?? [])[0];
        guard(places.length > 0, () => `nothing is scanned as 0x${scan.id.toString(16)}`);
        guardNotNull(title, () => `scan 0x${scan.id.toString(16)} has no title`);
        return { ...scan, title, key: scan.name ?? title, places, goes: goesForGood(worlds.flatMap(w => w.layers.get(scan.id) ?? []), switches) };
    });
    const order = (e: LogEntry<Group, WorldId>) => worlds.findIndex(w => w.world === e.places[0]?.world);
    return entries.sort((a, b) => order(a) - order(b) || a.place - b.place);
}
