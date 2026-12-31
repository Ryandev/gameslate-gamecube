import { guard } from '@mabelguide/sdk';
import { call, put, read, scratch, take } from './wasm.js';

/*
 * What the games' archives are packed with: raw DEFLATE after zlib's header in the first, chunks of
 * LZO1X in the second. A world unpacks some 75 MB, so the module does it (tools/wasm/metroid-rooms.as).
 */

/* what either answers, by its number */
const FAULTS = [
    undefined,
    'a packed stream ends early',
    'a packed stream unpacks past its size',
    'a packed copy from before its stream',
    'a packed chunk runs off its resource',
    'a packed stream with a code that can’t be',
    'a packed stream with a bad plain block',
] as const;

/** Undoes a packing in the module, where the bytes stay: `how` is its export. */
function undo(how: 'unpack' | 'inflate', packed: Uint8Array, size: number): number {
    const out = take(size);
    const answer = scratch(() => call(how, put(packed), packed.length, out, size));
    guard(answer === 0, () => FAULTS[answer] ?? `a packed stream failed with ${answer}`);
    return out;
}

/** Undoes a packing, in the module (where the bytes stay) or out of it. */
export interface Unpacker {
    readonly inModule: (packed: Uint8Array, size: number) => number;
    readonly bytes: (packed: Uint8Array, size: number) => Uint8Array;
}
const unpackerOf = (inModule: Unpacker['inModule']): Unpacker => ({ inModule, bytes: (packed, size) => scratch(() => read(inModule(packed, size), size)) });

const ZLIB_HEADER_BYTES = 2;
export const INFLATE = unpackerOf((packed, size) => undo('inflate', packed.subarray(ZLIB_HEADER_BYTES), size));
/** Chunks, each a 16-bit size and an LZO stream, or plain bytes where the size is negative. */
export const LZO_CHUNKS = unpackerOf((packed, size) => undo('unpack', packed, size));
