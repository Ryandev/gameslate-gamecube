/*! Derived from PrimeDecomp/prime (CC0-1.0): the PAK and MLVL layouts as its CPakFile and CWorld read them */
import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';
import { inflateRaw } from '../../inflate.js';
import type { ByteRange } from '../../gamecube/disc.js';
import type { Affine3 } from './mapa.js';

/*
 * A PAK archive of Metroid Prime's disc, one a world: named resources, then the resource table
 * ({compressed, type, id, size, offset}, 20 bytes each). A compressed resource is its unpacked size
 * and a zlib stream. All big-endian.
 */
const PAK_VERSION = 0x00030005;
const ZLIB_HEADER_BYTES = 2;
const STRG_MAGIC = 0x87654321;
const MLVL_MAGIC = 0xdeafbabe;

/** Reads big-endian values one after another. */
export class Cursor {
    constructor(
        readonly bytes: Bytes,
        public at = 0,
    ) {}
    u32(): number {
        this.at += 4;
        return this.bytes.readUInt32BE(this.at - 4);
    }
    u16(): number {
        this.at += 2;
        return this.bytes.readUInt16BE(this.at - 2);
    }
    f32(): number {
        this.at += 4;
        return this.bytes.readFloatBE(this.at - 4);
    }
    /** Past `bytes` more. (Never `at += u32()`: that adds to where it stood before the read.) */
    skip(bytes: number): void {
        this.at += bytes;
    }
    list<T>(count: number, read: () => T): T[] {
        /* no entry is under a byte, so a longer list is a misread count */
        guard(count <= this.bytes.length, () => `a list of ${count} can't fit in ${this.bytes.length} bytes`);
        return Array.from({ length: count }, read);
    }
    affine(): Affine3 {
        const row = (): [number, number, number, number] => [this.f32(), this.f32(), this.f32(), this.f32()];
        return [row(), row(), row()];
    }
}

const fourCc = (type: number): string => String.fromCharCode(type >>> 24, (type >>> 16) & 0xff, (type >>> 8) & 0xff, type & 0xff);

export interface Pak {
    /** the ids of every resource of a type, in the archive's order */
    ids(type: string): number[];
    read(type: string, id: number): Bytes;
    /** an unpacked resource to read by range (a room is megabytes, its script a few kilobytes) */
    open(type: string, id: number): ByteRange;
}

/* the names and the table; the disc's archives need under half of it */
const TABLE_BYTES = 0x200000;

export function openPak(file: ByteRange): Pak {
    const c = new Cursor(new Bytes(file.read(0, Math.min(TABLE_BYTES, file.size))));
    const version = c.u32();
    guard(version === PAK_VERSION, () => `not a Metroid Prime PAK (version 0x${version.toString(16)})`);
    c.u32();
    c.list(c.u32(), () => {
        c.skip(8);
        c.skip(c.u32());
    });
    const list = c.list(c.u32(), () => ({ compressed: c.u32() !== 0, type: fourCc(c.u32()), id: c.u32(), size: c.u32(), offset: c.u32() }));
    const entries = new Map(list.map(e => [`${e.type} ${e.id}`, e]));
    const entryOf = (type: string, id: number) => {
        const e = entries.get(`${type} ${id}`);
        guardNotNull(e, `the PAK has no ${type} 0x${id.toString(16)}`);
        guard(e.offset + e.size <= file.size, () => `${type} 0x${id.toString(16)} runs off its PAK`);
        return e;
    };
    return {
        ids: type => [...entries.values()].filter(e => e.type === type).map(e => e.id),
        read: (type, id) => {
            const e = entryOf(type, id);
            const raw = file.read(e.offset, e.size);
            if (!e.compressed) return new Bytes(raw);
            const size = new Bytes(raw).readUInt32BE(0);
            const unpacked = inflateRaw(raw.subarray(4 + ZLIB_HEADER_BYTES));
            guard(unpacked.length === size, () => `${type} 0x${id.toString(16)} unpacked to ${unpacked.length} bytes, not ${size}`);
            return new Bytes(unpacked);
        },
        open: (type, id) => {
            const e = entryOf(type, id);
            guard(!e.compressed, () => `${type} 0x${id.toString(16)} is packed, so it can't be read by range`);
            return {
                size: e.size,
                read(offset, length) {
                    guard(offset + length <= e.size, () => `${type} 0x${id.toString(16)}: ${length} bytes at ${offset} run off it`);
                    return file.read(e.offset + offset, length);
                },
            };
        },
    };
}

/** A string table's first string in its first language (a room's or a world's name). */
export function firstString(strg: Bytes): string {
    const c = new Cursor(strg);
    guard(c.u32() === STRG_MAGIC, 'not a string table');
    c.u32();
    const languages = c.u32();
    c.u32();
    c.u32();
    const table = 16 + languages * 8 + c.u32() + 4;
    let at = table + strg.readUInt32BE(table);
    let text = '';
    for (let unit = strg.readUInt16BE(at); unit !== 0; unit = strg.readUInt16BE(at)) {
        text += String.fromCharCode(unit);
        at += 2;
    }
    return text;
}

export interface WorldRoom {
    readonly nameId: number;
    readonly transform: Affine3;
    /** the room itself (MREA) */
    readonly areaId: number;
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
    /** the MAPW: each room's MAPA */
    readonly mapId: number;
}

/** A world's rooms (areas), in the order the game numbers them. */
export function parseMlvl(bytes: Bytes): WorldFile {
    const c = new Cursor(bytes);
    guard(c.u32() === MLVL_MAGIC, 'not a world (MLVL)');
    c.skip(16);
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
        c.skip(4);
        /* attached rooms, two dependency lists and their offsets */
        c.skip(2 * c.u32());
        c.skip(8 * c.u32());
        c.skip(8 * c.u32());
        c.skip(4 * c.u32());
        c.list(c.u32(), () => {
            c.skip(8 * c.u32());
            c.skip(12 * c.u32());
        });
        return { nameId, transform, areaId };
    });
    return { rooms, relays, mapId: c.u32() };
}

/** The MAPA of each room, in the world's order. */
export function parseMapw(bytes: Bytes): number[] {
    const c = new Cursor(bytes, 8);
    return c.list(c.u32(), () => c.u32());
}
