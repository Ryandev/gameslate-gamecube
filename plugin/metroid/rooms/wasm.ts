import { guard } from '@mabelguide/sdk';
import { wasmModule } from '@mabelguide/sdk/plugin';

/* The plugin's WebAssembly module (tools/wasm/metroid-rooms.as) and its buffers. */

const MODULE = 'metroid-rooms.wasm';
/* one read or write is at most this: the core refuses 64 MB, and the interpreter holds each whole */
const CHUNK_BYTES = 16 * 1024 * 1024;

export function call(fn: string, ...args: number[]): number {
    /* spread-ok: an export's parameters, a handful of numbers */
    return (wasmModule(MODULE).call(fn, ...args) ?? 0) >>> 0;
}

/** A new buffer of so many bytes, holding anything. */
export const take = (bytes: number): number => buffer('take', bytes);

/** A new buffer of so many bytes, all 0. */
export const blank = (bytes: number): number => buffer('blank', bytes);

function buffer(kind: 'take' | 'blank', bytes: number): number {
    const at = call(kind, bytes);
    guard(at !== 0, () => `no room for ${bytes} bytes more`);
    return at;
}

/** A new buffer holding `from`'s bytes. */
export function put(from: Uint8Array | Uint16Array | Float32Array | Float64Array | Int32Array): number {
    const bytes = new Uint8Array(from.buffer, from.byteOffset, from.byteLength);
    const at = take(bytes.length);
    const wasm = wasmModule(MODULE);
    for (let done = 0; done < bytes.length; done += CHUNK_BYTES) wasm.write(at + done, bytes.subarray(done, done + CHUNK_BYTES));
    return at;
}

export function read(at: number, length: number): Uint8Array {
    const wasm = wasmModule(MODULE);
    if (length <= CHUNK_BYTES) return wasm.read(at, length);
    const out = new Uint8Array(length);
    for (let done = 0; done < length; done += CHUNK_BYTES) out.set(wasm.read(at + done, Math.min(CHUNK_BYTES, length - done)), done);
    return out;
}

/** Runs `work`, then lets go of every buffer it took. */
export function scratch<T>(work: () => T): T {
    const from = call('here');
    try {
        return work();
    } finally {
        call('release', from);
    }
}
