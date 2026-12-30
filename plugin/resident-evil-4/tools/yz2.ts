/*! Derived from adonis-singh/re4 (CC0-1.0): tools/motion/yz2.py, its description of the yz2 stream */
import { Bytes, guard } from '@mabelguide/sdk';
import { roomModule } from './wasm.js';

/*
 * yz2, the packing of Resident Evil 4's room archives: an adaptive range coder over a dictionary.
 * A text header gives the packed and the unpacked size in hex; the coded bytes start at the next
 * 32-byte boundary. A symbol is a byte, or names an earlier run that followed the same byte; the
 * decoder is in tools/wasm/room-pictures.as.
 */

const HEADER_MAX = 32;
const ALIGN = 0x20;
/* no archive of the game unpacks to more than a tenth of this */
const UNPACKED_MAX = 64 * 1024 * 1024;
const HEADER = /^\s*([0-9a-f]+)[^0-9a-f]\s*([0-9a-f]+)/i;
/* unpack()'s answers, by their number; 0 is none */
const FAULTS = ['', 'the packed bytes end early', 'a run of nothing, or past the end'];

export interface Yz2Header {
    readonly unpacked: number;
    /** where the coded bytes start */
    readonly start: number;
}

/** The header at `at`; undefined when the bytes there aren't packed. */
export function findYz2Header(data: Uint8Array): Yz2Header | undefined {
    const text = new Bytes(data).toString('latin1', 0, Math.min(HEADER_MAX, data.length));
    const m = HEADER.exec(text);
    const size = m?.[2];
    if (!m || size === undefined) return undefined;
    return { unpacked: parseInt(size, 16), start: (m[0].length + ALIGN) & ~(ALIGN - 1) };
}

/** Unpacks the stream at the start of `data`, in the plugin's WebAssembly module: a room took the
 * interpreter some five seconds, and its neighbours' as many each. */
export function unpackYz2(data: Uint8Array): Uint8Array {
    const header = findYz2Header(data);
    guard(header !== undefined, 'yz2: no header');
    guard(header.unpacked > 0 && header.unpacked <= UNPACKED_MAX, () => `yz2: ${header.unpacked} bytes unpacked`);
    const module = roomModule();
    const from = module.put(data.subarray(header.start));
    const out = module.take(header.unpacked);
    const fault = module.call('unpack', from, from + data.length - header.start, out, header.unpacked);
    guard(fault === 0, () => `yz2: ${FAULTS[fault] ?? fault}`);
    return module.read(out, header.unpacked);
}
