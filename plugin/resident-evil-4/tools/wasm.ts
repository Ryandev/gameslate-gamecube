import { guard } from '@mabelguide/sdk';
import { wasmModule } from '@mabelguide/sdk/plugin';

/* The plugin's WebAssembly module (tools/wasm/room-pictures.as) and its buffers. */

const MODULE = 'room-pictures.wasm';
/* one read or write is at most this: the core refuses 64 MB, and the interpreter holds each whole */
const CHUNK_BYTES = 16 * 1024 * 1024;

export interface RoomModule {
    call(fn: string, ...args: number[]): number;
    /** a new buffer of so many bytes */
    take(bytes: number): number;
    /** a new buffer holding `bytes` */
    put(bytes: Uint8Array): number;
    write(at: number, bytes: Uint8Array): void;
    read(at: number, length: number): Uint8Array;
}

/** The module, its buffers all let go of. */
export function roomModule(): RoomModule {
    const wasm = wasmModule(MODULE);
    wasm.call('reset');
    /* spread-ok: an export's parameters, a dozen numbers */
    const call: RoomModule['call'] = (fn, ...args) => (wasm.call(fn, ...args) ?? 0) >>> 0;
    const take = (bytes: number): number => {
        const at = call('take', bytes);
        guard(at !== 0, () => `no room for ${bytes} bytes more`);
        return at;
    };
    const write = (at: number, bytes: Uint8Array): void => {
        for (let done = 0; done < bytes.length; done += CHUNK_BYTES) wasm.write(at + done, bytes.subarray(done, done + CHUNK_BYTES));
    };
    return {
        call,
        take,
        write,
        put: bytes => {
            const at = take(bytes.length);
            write(at, bytes);
            return at;
        },
        read: (at, length) => {
            const out = new Uint8Array(length);
            for (let done = 0; done < length; done += CHUNK_BYTES) out.set(wasm.read(at + done, Math.min(CHUNK_BYTES, length - done)), done);
            return out;
        },
    };
}
