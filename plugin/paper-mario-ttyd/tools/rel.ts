import { Bytes, guard } from '@mabelguide/sdk';

/*
 * An area's program file (a GameCube REL): its bytes, and where each pointer in it leads, inside
 * the file or to the main program. The layout is the console's own, written down publicly
 * (github.com/LLCOOLT/ttyd's docs, MIT; wiki.tockdom.com's REL page).
 */

const SECTION_BYTES = 8;
const IMPORT_BYTES = 8;
const RELOCATION_BYTES = 8;
const EXECUTABLE = 1;

const POINTER = 1;
const LOW_HALF = 4;
const BRANCH = 10;
const SKIP = 201;
const SECTION = 202;
const END = 203;

/** Where a pointer leads: a place in this file, or an address in the main program. */
export interface Target {
    readonly at: number;
    readonly own: boolean;
}

export interface Rel {
    readonly bytes: Bytes;
    /** the words that are pointers, by their place in the file */
    readonly pointers: ReadonlyMap<number, Target>;
    /** each address the code makes up of two halves, by its lower half's place */
    readonly made: ReadonlyMap<number, Target>;
    /** every place in the file something points at */
    readonly starts: ReadonlySet<number>;
    /** each jump the code makes to a function */
    readonly calls: ReadonlyMap<number, Target>;
}

export function readRel(data: Uint8Array): Rel {
    const bytes = new Bytes(data);
    guard(data.length > 0x48, 'an area program shorter than its header');
    const u32 = (at: number): number => bytes.readUInt32BE(at);
    const self = u32(0);
    const sections = Array.from({ length: u32(0xc) }, (_, i) => u32(u32(0x10) + i * SECTION_BYTES));
    const place = (section: number, offset: number): number => ((sections[section] ?? 0) & ~EXECUTABLE) + offset;
    const [pointers, made, calls] = [new Map<number, Target>(), new Map<number, Target>(), new Map<number, Target>()];
    const lists = new Map([[POINTER, pointers], [LOW_HALF, made], [BRANCH, calls]]);
    for (let i = 0; i < u32(0x2c) / IMPORT_BYTES; i++) {
        const [module, first] = [u32(u32(0x28) + i * IMPORT_BYTES), u32(u32(0x28) + i * IMPORT_BYTES + 4)];
        /* another area's program: none of ours points into one */
        if (module !== 0 && module !== self) continue;
        let at = 0;
        for (let p = first; ; p += RELOCATION_BYTES) {
            guard(p + RELOCATION_BYTES <= data.length, 'an area program whose pointers never end');
            const kind = bytes.readUInt8(p + 2);
            const section = bytes.readUInt8(p + 3);
            if (kind === END) break;
            if (kind === SECTION) {
                at = place(section, 0);
                continue;
            }
            at += bytes.readUInt16BE(p);
            if (kind === SKIP) continue;
            lists.get(kind)?.set(at, { own: module === self, at: module === self ? place(section, u32(p + 4)) : u32(p + 4) });
        }
    }
    const starts = new Set([...pointers.values(), ...made.values()].filter(t => t.own).map(t => t.at));
    return { bytes, pointers, made, starts, calls };
}

/** The text at a place in the file: the game's own short names. */
export function textAt({ bytes }: Rel, at: number): string {
    const end = bytes.indexOf(0, at);
    guard(end >= at, 'a name that never ends');
    return bytes.toString('latin1', at, end);
}
