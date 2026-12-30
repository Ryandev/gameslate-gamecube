/*! Derived from maxutka3006/Godot-RE4GC-Importer (CC0-1.0): docs/formats.md, how a message file is laid out */
import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';
import type { GcDisc } from '../../gamecube/disc.js';
import { openDas } from './archive.js';

/*
 * The items' names, in the disc's own English. A message file holds one list of messages for each
 * language; a message is a row of 16-bit numbers, a letter each from 0x80 and commands under it.
 */

const CORE_FILE = 'etc/core.das';
/* the second message file of the game's shared archive names the items, by their numbers */
const ITEM_NAMES_NTH = 1;
const ENGLISH = 1;
const END = 1;
const FIRST_LETTER = 0x80;
const LONGEST = 100;
/* the letters of the game's English font, in its order, as far as the names use them */
const LETTERS = ' ??0123456789??&+-/?,.??()?????????????ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const APOSTROPHE = 0x123;

function letterOf(code: number): string {
    if (code < FIRST_LETTER) return '';
    return code === APOSTROPHE ? '’' : (LETTERS[code - FIRST_LETTER] ?? '?');
}

export function readMessages(file: Uint8Array): string[] {
    const b = new Bytes(file);
    const list = b.readUInt32BE(4 + ENGLISH * 4);
    const count = b.readUInt32BE(list + 4);
    guard(list + 8 + count * 4 <= file.length, () => `a list of ${count} messages`);
    return Array.from({ length: count }, (_, i) => {
        const at = list + b.readUInt32BE(list + 8 + i * 4);
        let text = '';
        for (let k = 0; k < LONGEST; k++) {
            const code = b.readUInt16BE(at + k * 2);
            if (code === END) break;
            text += letterOf(code);
        }
        return text.trim();
    });
}

/** Each item's name by its number. */
export function readItemNames(disc: GcDisc): string[] {
    const file = openDas(disc.read(CORE_FILE)).filter(p => p.tag === 'MDT')[ITEM_NAMES_NTH]?.data;
    guardNotNull(file, 'the disc names no items');
    return readMessages(file);
}
