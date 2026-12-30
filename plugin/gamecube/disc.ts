import { Bytes, guard, guardNotNull, type InputFile } from '@mabelguide/sdk';

/*
 * A GameCube disc image (a plain .iso/.gcm: Dolphin's compressed RVZ, GCZ and WIA aren't read):
 * the header names the game (its six-character id at 0x0, its revision at 0x7) and points at the
 * file system table (FST, its offset at 0x424 and size at 0x428). The FST is 12-byte entries, a
 * directory's (flag 1) naming its parent and the index past its last child, a file's its disc
 * offset and size, then the name table. Entry 0 is the root, its "next" the entry count.
 */

const HEADER_BYTES = 0x440;
const MAGIC_AT = 0x1c;
const GC_MAGIC = 0xc2339f3d;
const FST_OFFSET_AT = 0x424;
const FST_SIZE_AT = 0x428;
const ENTRY_BYTES = 12;
/* the largest FST a disc of 1.4 GB holds comfortably; past it the header is garbage */
const FST_MAX_BYTES = 4 * 1024 * 1024;

export interface DiscFile {
    readonly offset: number;
    readonly size: number;
}

export interface GcDisc {
    /** the header's id and revision, as the core pins a build: `GZLE01.00` */
    readonly buildId: string;
    /** every file by its path from the root, as the disc spells it (`files/res/Stage/sea/Room1.arc`
     * reads as `res/Stage/sea/Room1.arc`: the root has no name) */
    readonly files: ReadonlyMap<string, DiscFile>;
    read(path: string): Uint8Array;
    /** the file to read by range: an archive of a hundred megabytes, of which a map needs little */
    open(path: string): ByteRange;
}

/** Bytes read by range, from the file's own start. */
export interface ByteRange {
    readonly size: number;
    read(offset: number, length: number): Uint8Array;
}

/** The header's build id; undefined when the file isn't a plain GameCube disc image (a player's
 * folder holds saves, other consoles' images and Dolphin's compressed formats beside one). */
export function findBuildId(file: InputFile): string | undefined {
    if (file.size < HEADER_BYTES) return undefined;
    const header = new Bytes(file.read(0, HEADER_BYTES));
    if (header.readUInt32BE(MAGIC_AT) !== GC_MAGIC) return undefined;
    const id = header.toString('latin1', 0, 6);
    const revision = header.readUInt8(7).toString(16).padStart(2, '0');
    return `${id}.${revision}`;
}

/** The header's build id; throws when the file isn't a plain GameCube disc image. */
export function readBuildId(file: InputFile): string {
    const id = findBuildId(file);
    if (id === undefined) throw new Error(`${file.name} is not a GameCube disc image (a plain .iso)`);
    return id;
}

function readFst(file: InputFile): Map<string, DiscFile> {
    const header = new Bytes(file.read(0, HEADER_BYTES));
    const at = header.readUInt32BE(FST_OFFSET_AT);
    const size = header.readUInt32BE(FST_SIZE_AT);
    if (size < ENTRY_BYTES || size > FST_MAX_BYTES || at + size > file.size) {
        throw new Error(`${file.name}'s file table (${size} bytes at ${at}) is out of bounds`);
    }
    const fst = new Bytes(file.read(at, size));
    const count = fst.readUInt32BE(8);
    const namesAt = count * ENTRY_BYTES;
    if (count < 1 || namesAt > size) throw new Error(`${file.name}'s file table lists ${count} entries`);
    const nameOf = (i: number): string => {
        const start = namesAt + (fst.readUInt32BE(i * ENTRY_BYTES) & 0xffffff);
        const end = fst.indexOf(0, start);
        if (end < 0) throw new Error(`${file.name}'s file table has an unended name`);
        return fst.toString('latin1', start, end);
    };
    const files = new Map<string, DiscFile>();
    /* each directory's children run from the entry after it to its "next" index */
    const walk = (first: number, end: number, prefix: string): void => {
        for (let i = first; i < end; ) {
            const e = i * ENTRY_BYTES;
            const isDir = fst.readUInt8(e) === 1;
            const second = fst.readUInt32BE(e + 4);
            const third = fst.readUInt32BE(e + 8);
            if (!isDir) {
                if (second + third > file.size) throw new Error(`${file.name}: a file runs off the disc`);
                files.set(`${prefix}${nameOf(i)}`, { offset: second, size: third });
                i++;
                continue;
            }
            if (third <= i || third > end) throw new Error(`${file.name}'s file table nests badly`);
            walk(i + 1, third, `${prefix}${nameOf(i)}/`);
            i = third;
        }
    };
    walk(1, count, '');
    return files;
}

/** The disc's file system, read once; files are read by range when asked for. */
export function openGcDisc(file: InputFile): GcDisc {
    const buildId = readBuildId(file);
    const files = readFst(file);
    const open = (path: string): ByteRange => {
        const at = files.get(path);
        guardNotNull(at, `the disc has no ${path}`);
        return {
            size: at.size,
            read(offset, length) {
                guard(offset >= 0 && length >= 0 && offset + length <= at.size, () => `${path}: ${length} bytes at ${offset} run off its ${at.size}`);
                return file.read(at.offset + offset, length);
            },
        };
    };
    return {
        buildId,
        files,
        open,
        read(path: string): Uint8Array {
            const all = open(path);
            return all.read(0, all.size);
        },
    };
}
