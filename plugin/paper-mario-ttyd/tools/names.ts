/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the item table (include/data/item_data.h) and how a message is looked up (src/driver/msgdrv.c) */
import { Bytes, guard, type InputFile } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';

/* What the disc's own English says of the items: the main program's table names each item's messages. */

const MESSAGES = 'msg/US/global.txt';
/* itemDataTable, and what one item takes of it */
const ITEM_TABLE = 0x803108a8;
const ITEM_BYTES = 0x28;
const ITEM_NAME_AT = 4;
/* the menu’s own words, which for a dish say how it is made */
const ITEM_TOLD_AT = 0xc;
const ITEM_ICON_AT = 0x20;
const ITEM_COUNT = 0x3520 / ITEM_BYTES;
const PROGRAM_PARTS = 18;
/* where the disc's own header says its main program starts */
const PROGRAM_AT = 0x420;
const PROGRAM_HEADER = 0x100;

/** The main program, which lies outside the disc's list of files. */
export function readProgram(image: InputFile): Uint8Array {
    const at = new Bytes(image.read(PROGRAM_AT, 4)).readUInt32BE(0);
    const head = new Bytes(image.read(at, PROGRAM_HEADER));
    const ends = Array.from({ length: PROGRAM_PARTS }, (_, i) => head.readUInt32BE(i * 4) + head.readUInt32BE(0x90 + i * 4));
    return image.read(at, ends.reduce((most, end) => Math.max(most, end), 0));
}

/** The main program's bytes, found by the address the game loads them at. */
export function programReader(dol: Uint8Array): { u32: (address: number) => number; text: (address: number) => string } {
    const b = new Bytes(dol);
    const parts = Array.from({ length: PROGRAM_PARTS }, (_, i) => ({ at: b.readUInt32BE(i * 4), address: b.readUInt32BE(0x48 + i * 4), size: b.readUInt32BE(0x90 + i * 4) }));
    const place = (address: number): number => {
        const part = parts.find(p => address >= p.address && address < p.address + p.size);
        guard(part !== undefined, () => `the program has nothing at 0x${address.toString(16)}`);
        return part.at + address - part.address;
    };
    return {
        u32: address => b.readUInt32BE(place(address)),
        text: address => b.toString('latin1', place(address), b.indexOf(0, place(address))),
    };
}

/** A message file: a tag, then its text, over and over, each ending in a 0. */
export function readMessages(file: Uint8Array): Map<string, string> {
    const parts = new Bytes(file).toString('latin1', 0, file.length).split('\0');
    const out = new Map<string, string>();
    for (let i = 0; i + 1 < parts.length; i += 2) out.set(parts[i] ?? '', parts[i + 1] ?? '');
    return out;
}

/** A message as plain text: its colours, pauses and pictures left out. */
export const plainText = (message: string): string => message.replace(/<[^>]*>/g, '').trim();

export interface DiscText {
    readonly program: ReturnType<typeof programReader>;
    /** a message by the address of its tag in the program; empty for none */
    readonly say: (tagAt: number) => string;
}

export function readText(disc: GcDisc, image: InputFile): DiscText {
    const program = programReader(readProgram(image));
    const messages = readMessages(disc.read(MESSAGES));
    return { program, say: tag => (tag === 0 ? '' : plainText(messages.get(program.text(tag)) ?? '')) };
}

export interface ItemText {
    /** empty for one the disc doesn't name */
    readonly name: string;
    readonly told: string;
    /** its picture's number in the disc's list of them */
    readonly icon: number;
}

/** What the disc says of each item, by its number. */
export function readItems({ program, say }: DiscText): ItemText[] {
    return Array.from({ length: ITEM_COUNT }, (_, i) => {
        const at = ITEM_TABLE + i * ITEM_BYTES;
        return { name: say(program.u32(at + ITEM_NAME_AT)), told: say(program.u32(at + ITEM_TOLD_AT)).replace(/\s+/g, ' '), icon: program.u32(at + ITEM_ICON_AT) >>> 16 };
    });
}

/** Each item's name by its number. */
export const readItemNames = (disc: GcDisc, image: InputFile): string[] => readItems(readText(disc, image)).map(i => i.name);
