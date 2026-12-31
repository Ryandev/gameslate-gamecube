import { guardNotNull } from '@mabelguide/sdk';
import { ASSET_LIMITS, WasmInstances } from '@mabelguide/sdk/host';
import { beforeAll } from 'vitest';
import { compileModule, MODULES } from '../../tools/build-wasm.mjs';

/*
 * The plugin's WebAssembly for tests outside the sandbox: a module compiled from its source, and run
 * by the core's own host.
 */

const CALL_MS = 60_000;

function withModule(file: string): void {
    beforeAll(async () => {
        const module = MODULES.find(m => m.file === file);
        guardNotNull(module, `no module ${file}`);
        const instances = new WasmInstances(
            {
                modules: [{ file, bytes: await compileModule(module.source) }],
                functions: () => ({}),
                maxMemoryBytes: ASSET_LIMITS.wasmMemoryBytes,
                maxReadBytes: ASSET_LIMITS.maxReadBytes,
            },
            () => undefined,
        );
        Reflect.set(globalThis, '__gsWasm', {
            call: (called: string, fn: string, ...args: number[]) => instances.call(called, fn, args, CALL_MS),
            read: (file: string, ptr: number, length: number) => instances.read(file, ptr, length, CALL_MS),
            write: (file: string, ptr: number, bytes: ArrayBuffer) => {
                instances.write(file, ptr, new Uint8Array(bytes), CALL_MS);
            },
            memoryBytes: (file: string) => instances.memoryBytes(file, CALL_MS),
        });
    });
}

/** Gives the tests of this file the module that makes Resident Evil 4's pictures and meshes, as asset code has it. */
export const withRoomModule = (): void => withModule('room-pictures.wasm');

/** Gives the tests of this file the module both Metroid Primes' rooms are drawn with, as asset code has it. */
export const withMetroidModule = (): void => withModule('metroid-rooms.wasm');
