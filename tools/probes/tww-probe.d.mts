export interface DtkSymbol {
    address: number;
    size: number | null;
}
export function parseDtkSymbols(text: string): Map<string, DtkSymbol>;
export function parseProbeLongs(asm: string): Record<string, number>;
export function runProbe(): {
    commit: string;
    globals: Record<string, DtkSymbol>;
    probed: Record<string, number>;
};
