import { ASSET_LIMITS, WasmInstances } from '@mabelguide/sdk/host';
import { beforeAll } from 'vitest';
import { compileModule, MODULE } from '../../tools/build-wasm.mjs';

/*
 * The plugin's WebAssembly module for tests outside the sandbox: compiled from its source, and run
 * by the core's own host.
 */

const CALL_MS = 60_000;

/** Gives the tests of this file the module, as asset code has it. */
export function withRoomModule(): void {
    beforeAll(async () => {
        const instances = new WasmInstances(
            {
                modules: [{ file: MODULE, bytes: await compileModule() }],
                functions: () => ({}),
                maxMemoryBytes: ASSET_LIMITS.wasmMemoryBytes,
                maxReadBytes: ASSET_LIMITS.maxReadBytes,
            },
            () => undefined,
        );
        Reflect.set(globalThis, '__gsWasm', {
            call: (file: string, fn: string, ...args: number[]) => instances.call(file, fn, args, CALL_MS),
            read: (file: string, ptr: number, length: number) => instances.read(file, ptr, length, CALL_MS),
            write: (file: string, ptr: number, bytes: ArrayBuffer) => {
                instances.write(file, ptr, new Uint8Array(bytes), CALL_MS);
            },
            memoryBytes: (file: string) => instances.memoryBytes(file, CALL_MS),
        });
    });
}
