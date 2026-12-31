import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { runPrimeProbe } from '../../tools/probes/prime-probe.mjs';
import { RSTL } from '../metroid/reader.js';
import { PRIME_CONSTANTS, PRIME_OFFSETS, PRIME_SIZES, PRIME_SYMBOLS } from './addresses.js';

/* Needs the decomp and a PowerPC clang (PRIME_DECOMP, PRIME_CLANG in .env.local): run it before a
 * change to addresses.ts. The probe compiles in a few seconds; the room is for a loaded machine. */
const PROBE_TIMEOUT_MS = 60_000;
describe.runIf(findLocalEnv('PRIME_DECOMP') && findLocalEnv('PRIME_CLANG'))('against the decomp', () => {
    it(
        'addresses.ts says what the probe and symbols.txt say',
        () => {
            const { probed, globals } = runPrimeProbe();
            for (const [name, at] of Object.entries(PRIME_SYMBOLS)) expect(globals[name]?.address, name).toBe(at);
            for (const [type, size] of Object.entries(PRIME_SIZES)) expect(probed[`size_${type}`], type).toBe(size);
            for (const [field, off] of Object.entries({ ...PRIME_OFFSETS, ...RSTL })) expect(probed[`off_${field}`], field).toBe(off);
            for (const [name, value] of Object.entries(PRIME_CONSTANTS)) expect(probed[`const_${name}`], name).toBe(value);
            /* the game's static is as big as the probe packed the struct */
            expect(globals['stateManager']?.size).toBe(PRIME_SIZES.CStateManager);
        },
        PROBE_TIMEOUT_MS,
    );
});
