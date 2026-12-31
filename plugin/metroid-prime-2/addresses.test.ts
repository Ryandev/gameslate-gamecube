import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../tools/local-env.mjs';
import { runPrime2Probe } from '../../tools/probes/prime2-probe.mjs';
import { PRIME2_CONSTANTS, PRIME2_OFFSETS, PRIME2_SIZES, PRIME2_SYMBOLS } from './addresses.js';

/* Needs the decomp and a PowerPC clang (PRIME2_DECOMP, PRIME2_CLANG in .env.local): run it before a
 * change to addresses.ts. The probe compiles in a few seconds; the room is for a loaded machine. */
const PROBE_TIMEOUT_MS = 60_000;
describe.runIf(findLocalEnv('PRIME2_DECOMP') && findLocalEnv('PRIME2_CLANG'))('against the decomp', () => {
    it(
        'addresses.ts says what the probe and symbols.txt say',
        () => {
            const { probed, globals } = runPrime2Probe();
            for (const [name, at] of Object.entries(PRIME2_SYMBOLS)) expect(globals[name]?.address, name).toBe(at);
            for (const [type, size] of Object.entries(PRIME2_SIZES)) expect(probed[`size_${type}`], type).toBe(size);
            for (const [field, off] of Object.entries(PRIME2_OFFSETS)) expect(probed[`off_${field}`], field).toBe(off);
            for (const [name, value] of Object.entries(PRIME2_CONSTANTS)) expect(probed[`const_${name}`], name).toBe(value);
            /* the game's static is as big as the probe packed the struct */
            expect(globals['stateManager']?.size).toBe(PRIME2_SIZES.CStateManager);
        },
        PROBE_TIMEOUT_MS,
    );
});
