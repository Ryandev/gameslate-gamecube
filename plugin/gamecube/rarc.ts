/*! Derived from zeldaret/tww (CC0-1.0): the RARC layout of JKRArchive.h (SArcHeader, SArcDataInfo, SDIDirEntry, SDIFileEntry) */
import { Bytes } from '@gameslate/sdk';
import { yaz0Decode } from './yaz0.js';

/*
 * RARC, JSystem's archive (a stage's Stage.arc, a room's Room<n>.arc): a 0x20-byte header, then
 * the data info, whose offsets count from its own start: directory nodes (0x10 bytes each),
 * file entries (0x14 each, "." and ".." among a node's), the name table, and the file data,
 * whose offsets count from the header's file_data_offset (also from the info's start).
 */

const MAGIC = 'RARC';
const INFO_START = 0x20;
const NODE_BYTES = 0x10;
const ENTRY_BYTES = 0x14;
const FLAG_DIRECTORY = 0x02;
const FLAG_COMPRESSED = 0x04;

/** An archive's files by path below its root (`dzb/room.dzb`), lower-cased. */
export type RarcFiles = ReadonlyMap<string, Uint8Array>;

/** A whole archive, Yaz0-compressed or not. */
export function readArchive(data: Uint8Array): RarcFiles {
    const magic = new Bytes(data).toString('latin1', 0, 4);
    return parseRarc(magic === 'Yaz0' ? yaz0Decode(data) : data);
}

interface Layout {
    bytes: Bytes;
    nodes: number;
    nodeAt: number;
    entries: number;
    entryAt: number;
    namesAt: number;
    dataAt: number;
}

function layoutOf(data: Uint8Array): Layout {
    const bytes = new Bytes(data);
    if (data.length < INFO_START + 0x1c || bytes.toString('latin1', 0, 4) !== MAGIC) {
        throw new Error('not a RARC archive');
    }
    if (bytes.readUInt32BE(4) !== data.length) {
        throw new Error(`RARC says ${bytes.readUInt32BE(4)} bytes, has ${data.length}`);
    }
    const l = {
        bytes,
        nodes: bytes.readUInt32BE(INFO_START),
        nodeAt: INFO_START + bytes.readUInt32BE(INFO_START + 0x4),
        entries: bytes.readUInt32BE(INFO_START + 0x8),
        entryAt: INFO_START + bytes.readUInt32BE(INFO_START + 0xc),
        namesAt: INFO_START + bytes.readUInt32BE(INFO_START + 0x14),
        dataAt: INFO_START + bytes.readUInt32BE(0xc),
    };
    const within = (what: string, end: number) => {
        if (end > data.length) throw new Error(`RARC ${what} run off the end (${end} of ${data.length} bytes)`);
    };
    within('nodes', l.nodeAt + l.nodes * NODE_BYTES);
    within('entries', l.entryAt + l.entries * ENTRY_BYTES);
    within('names', l.namesAt);
    within('file data', l.dataAt);
    return l;
}

function nameAt(l: Layout, offset: number): string {
    const start = l.namesAt + offset;
    const end = l.bytes.indexOf(0, start);
    if (end < 0) throw new Error('a RARC name runs off the end');
    return l.bytes.toString('latin1', start, end);
}

/* a file the archive marks compressed: Yaz0 (JSystem's other, Yay0, isn't decoded here) */
function unpack(name: string, raw: Uint8Array): Uint8Array {
    if (new Bytes(raw).toString('latin1', 0, 4) !== 'Yaz0') {
        throw new Error(`RARC file ${name} is compressed, but not with Yaz0`);
    }
    return yaz0Decode(raw);
}

/** The files of a RARC archive (not compressed as a whole); a file stored Yaz0 is decoded. */
export function parseRarc(data: Uint8Array): RarcFiles {
    const l = layoutOf(data);
    const files = new Map<string, Uint8Array>();
    const seen = new Set<number>();
    const walk = (node: number, prefix: string): void => {
        if (node >= l.nodes || seen.has(node)) throw new Error(`RARC node ${node} is bad or looped`);
        seen.add(node);
        const at = l.nodeAt + node * NODE_BYTES;
        const count = l.bytes.readUInt16BE(at + 0xa);
        const first = l.bytes.readUInt32BE(at + 0xc);
        if (first + count > l.entries) throw new Error(`RARC node ${node} lists past the entries`);
        for (let i = first; i < first + count; i++) {
            const e = l.entryAt + i * ENTRY_BYTES;
            const flagsAndName = l.bytes.readUInt32BE(e + 0x4);
            const name = nameAt(l, flagsAndName & 0xffffff);
            const flags = flagsAndName >>> 24;
            const offset = l.bytes.readUInt32BE(e + 0x8);
            if (flags & FLAG_DIRECTORY) {
                if (name !== '.' && name !== '..') walk(offset, `${prefix}${name.toLowerCase()}/`);
                continue;
            }
            const size = l.bytes.readUInt32BE(e + 0xc);
            const start = l.dataAt + offset;
            if (start + size > data.length) throw new Error(`RARC file ${name} runs off the end`);
            const raw = data.subarray(start, start + size);
            files.set(`${prefix}${name.toLowerCase()}`, flags & FLAG_COMPRESSED ? unpack(name, raw) : raw);
        }
    };
    walk(0, '');
    return files;
}

/** One file of an archive; throws naming it when the archive hasn't got it. */
export function getArchiveFile(files: RarcFiles, path: string): Uint8Array {
    const file = files.get(path);
    if (!file) throw new Error(`the archive has no ${path}`);
    return file;
}
