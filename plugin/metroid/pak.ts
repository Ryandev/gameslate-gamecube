/*! Derived from PrimeDecomp/prime (CC0-1.0): the PAK layout as its CPakFile reads it */
import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';
import type { ByteRange } from '../gamecube/disc.js';
import { Cursor } from './cursor.js';
import type { Unpacker } from './rooms/unpack.js';
import { put } from './rooms/wasm.js';

/*
 * A PAK archive of a Metroid Prime disc, one a world: named resources, then the resource table
 * ({compressed, type, id, size, offset}, 20 bytes each). A compressed resource is its unpacked size
 * and its packed bytes: a zlib stream in the first game, LZO in the second. All big-endian.
 */
const PAK_VERSION = 0x00030005;

const fourCc = (type: number): string => String.fromCharCode(type >>> 24, (type >>> 16) & 0xff, (type >>> 8) & 0xff, type & 0xff);

export interface Pak {
    /** the ids of every resource of a type, in the archive's order */
    ids(type: string): number[];
    /** the id of a resource the archive has a name for: the ones the game asks for by name */
    named(type: string, name: string): number;
    read(type: string, id: number): Bytes;
    /** a resource unpacked in the plugin's WebAssembly module, where it stays: the drawing reads it there */
    inModule(type: string, id: number): { readonly at: number; readonly size: number };
    /** an unpacked resource to read by range (a room is megabytes, its script a few kilobytes) */
    open(type: string, id: number): ByteRange;
}

/* the names and the table; the disc's archives need under half of it */
const TABLE_BYTES = 0x200000;

export function openPak(file: ByteRange, unpacker: Unpacker): Pak {
    const c = new Cursor(new Bytes(file.read(0, Math.min(TABLE_BYTES, file.size))));
    const version = c.u32();
    guard(version === PAK_VERSION, () => `not a Metroid Prime PAK (version 0x${version.toString(16)})`);
    c.u32();
    const names = new Map(
        c.list(c.u32(), () => {
            const [type, id, length] = [fourCc(c.u32()), c.u32(), c.u32()];
            c.skip(length);
            return [`${type} ${c.bytes.toString('latin1', c.at - length, c.at)}`, id] as const;
        }),
    );
    const list = c.list(c.u32(), () => ({ compressed: c.u32() !== 0, type: fourCc(c.u32()), id: c.u32(), size: c.u32(), offset: c.u32() }));
    const entries = new Map(list.map(e => [`${e.type} ${e.id}`, e]));
    const entryOf = (type: string, id: number) => {
        const e = entries.get(`${type} ${id}`);
        guardNotNull(e, `the PAK has no ${type} 0x${id.toString(16)}`);
        guard(e.offset + e.size <= file.size, () => `${type} 0x${id.toString(16)} runs off its PAK`);
        return e;
    };
    /* a resource as the archive holds it, and its unpacked size when it is packed */
    const raw = (type: string, id: number): { bytes: Uint8Array; unpacked: number | undefined } => {
        const e = entryOf(type, id);
        const bytes = file.read(e.offset, e.size);
        return e.compressed ? { bytes: bytes.subarray(4), unpacked: new Bytes(bytes).readUInt32BE(0) } : { bytes, unpacked: undefined };
    };
    return {
        named: (type, name) => {
            const id = names.get(`${type} ${name}`);
            guardNotNull(id, () => `the PAK names no ${type} ${name}`);
            return id;
        },
        ids: type => [...entries.values()].filter(e => e.type === type).map(e => e.id),
        read: (type, id) => {
            const { bytes, unpacked: size } = raw(type, id);
            if (size === undefined) return new Bytes(bytes);
            const unpacked = unpacker.bytes(bytes, size);
            guard(unpacked.length === size, () => `${type} 0x${id.toString(16)} unpacked to ${unpacked.length} bytes, not ${size}`);
            return new Bytes(unpacked);
        },
        inModule: (type, id) => {
            const { bytes, unpacked: size } = raw(type, id);
            return size === undefined ? { at: put(bytes), size: bytes.length } : { at: unpacker.inModule(bytes, size), size };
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
