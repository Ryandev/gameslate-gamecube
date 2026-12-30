/*! Derived from zeldaret/tww (CC0-1.0): the BMG layout of f_op_msg_mng.cpp (mesg_header, mesg_info, mesg_data) and f_op_msg_mng.h (JMSMesgEntry_c) */
import { Bytes } from '@mabelguide/sdk';

/*
 * BMG, JSystem's message file (The Wind Waker's res/Msg/bmgres.arc holds zel_00.bmg): a 0x20-byte
 * file header ("MESGbmg1"), then blocks, each an 8-byte header (magic, size) and its body. INF1
 * lists the messages (an entry per message: its text's offset into DAT1, then its number), DAT1
 * holds their text, each ending in a 0. A text's control codes start with 0x1A and carry their
 * own length in the next byte.
 *
 * Read on the player's PC only, to check the pack's own tables against the game's (a gated test):
 * the text it returns is the publisher's and is never committed.
 */

const FILE_MAGIC = 'MESGbmg1';
const FILE_HEADER_BYTES = 0x20;
const BLOCK_HEADER_BYTES = 8;
const BLOCK_COUNT_AT = 0xc;
const INF_COUNT_AT = 0x8;
const INF_ENTRY_SIZE_AT = 0xa;
const INF_ENTRIES_AT = 0x10;
const ENTRY_TEXT_AT = 0x0;
const ENTRY_NUMBER_AT = 0x4;
const MIN_ENTRY_BYTES = 6;
const CONTROL = 0x1a;
const NEWLINE = 0x0a;

/** Each message's text by its number, control codes dropped and lines split. */
export type BmgMessages = ReadonlyMap<number, readonly string[]>;

function blocksOf(bytes: Bytes): Map<string, Bytes> {
    const blocks = new Map<string, Bytes>();
    let at = FILE_HEADER_BYTES;
    /* the header's count, not the file's end: padding may follow the last block */
    for (let n = bytes.readUInt32BE(BLOCK_COUNT_AT); n > 0; n--) {
        if (at + BLOCK_HEADER_BYTES > bytes.length) throw new Error(`bmg: block at 0x${at.toString(16)} runs past the file`);
        const magic = bytes.toString('latin1', at, at + 4);
        const size = bytes.readUInt32BE(at + 4);
        if (size < BLOCK_HEADER_BYTES || at + size > bytes.length)
            throw new Error(`bmg: block ${magic} at 0x${at.toString(16)} runs past the file`);
        if (blocks.has(magic)) throw new Error(`bmg: two ${magic} blocks`);
        blocks.set(magic, bytes.subarray(at, at + size));
        at += size;
    }
    return blocks;
}

function linesAt(data: Bytes, at: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (let i = at; ; ) {
        if (i >= data.length) throw new Error(`bmg: a text at 0x${at.toString(16)} has no end`);
        const c = data.readUInt8(i);
        if (c === 0) break;
        if (c === CONTROL) {
            const len = data.readUInt8(i + 1);
            if (len < 2) throw new Error(`bmg: a control code at 0x${i.toString(16)} is ${len} bytes`);
            i += len;
            continue;
        }
        if (c === NEWLINE) {
            lines.push(line);
            line = '';
        } else line += String.fromCharCode(c);
        i++;
    }
    lines.push(line);
    return lines;
}

/** The messages of a BMG file, by number. */
export function readBmg(file: Uint8Array): BmgMessages {
    const bytes = new Bytes(file);
    if (bytes.length < FILE_HEADER_BYTES || bytes.toString('latin1', 0, 8) !== FILE_MAGIC)
        throw new Error('bmg: not a MESGbmg1 file');
    const blocks = blocksOf(bytes);
    const inf = blocks.get('INF1');
    const dat = blocks.get('DAT1');
    if (!inf || !dat) throw new Error('bmg: no INF1 or DAT1 block');
    const count = inf.readUInt16BE(INF_COUNT_AT);
    const entryBytes = inf.readUInt16BE(INF_ENTRY_SIZE_AT);
    if (entryBytes < MIN_ENTRY_BYTES || INF_ENTRIES_AT + count * entryBytes > inf.length)
        throw new Error(`bmg: ${count} entries of ${entryBytes} bytes don't fit INF1`);
    const text = dat.subarray(BLOCK_HEADER_BYTES);
    const out = new Map<number, string[]>();
    for (let i = 0; i < count; i++) {
        const e = INF_ENTRIES_AT + i * entryBytes;
        const textAt = inf.readUInt32BE(e + ENTRY_TEXT_AT);
        /* as the game's getMessage: an entry with no text is skipped */
        if (textAt === 0) continue;
        out.set(inf.readUInt16BE(e + ENTRY_NUMBER_AT), linesAt(text, textAt));
    }
    return out;
}
