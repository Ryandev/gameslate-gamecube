import type { DtkSymbol } from './tww-probe.mjs';

export function runPrime2Probe(): {
    globals: Record<string, DtkSymbol>;
    probed: Record<string, number>;
};
