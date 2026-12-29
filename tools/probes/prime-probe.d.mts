import type { DtkSymbol } from './tww-probe.mjs';

export function runPrimeProbe(): {
    globals: Record<string, DtkSymbol>;
    probed: Record<string, number>;
};
