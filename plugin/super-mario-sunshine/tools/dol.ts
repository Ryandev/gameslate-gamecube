import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';

/*
 * A GameCube program (`main.dol`) read by the addresses its parts load at: 18 sections, their
 * places in the file (0x0), their addresses (0x48) and their sizes (0x90).
 */

const SECTIONS = 18;
const ADDRESSES_AT = 0x48;
const SIZES_AT = 0x90;
const HEADER_BYTES = 0x100;

export interface Dol {
    u32(address: number): number;
    /** the text a pointer names; undefined for a null pointer */
    text(address: number): string | undefined;
}

export function readDol(data: Uint8Array): Dol {
    guard(data.length >= HEADER_BYTES, 'a program with no header');
    const bytes = new Bytes(data);
    const sections = Array.from({ length: SECTIONS }, (_, i) => ({
        at: bytes.readUInt32BE(i * 4),
        address: bytes.readUInt32BE(ADDRESSES_AT + i * 4),
        size: bytes.readUInt32BE(SIZES_AT + i * 4),
    })).filter(s => s.size > 0);
    const place = (address: number): number => {
        const s = sections.find(k => address >= k.address && address < k.address + k.size);
        guardNotNull(s, () => `the program has nothing at 0x${address.toString(16)}`);
        return s.at + address - s.address;
    };
    return {
        u32: address => bytes.readUInt32BE(place(address)),
        text(address) {
            if (address === 0) return undefined;
            const start = place(address);
            const end = bytes.indexOf(0, start);
            guard(end >= 0, () => `the text at 0x${address.toString(16)} never ends`);
            return bytes.toString('latin1', start, end);
        },
    };
}
