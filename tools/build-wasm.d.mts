export interface WasmModule {
    readonly file: string;
    readonly source: string;
}
export const MODULES: readonly WasmModule[];
export function compileModule(source: string): Promise<Uint8Array<ArrayBuffer>>;
export function shippedProblem(dir: string, module: WasmModule, expected: Uint8Array): string | null;
