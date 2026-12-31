#!/usr/bin/env node
/*
 * Runs tools/probes/prime2-probe.cpp against a decompilation of Metroid Prime 2: Echoes
 * (PRIME2_DECOMP) with clang (PRIME2_CLANG, one with the PowerPC target) and prints what that
 * pack's addresses rest on, as JSON: every probed offset, size and constant, and the globals from
 * the decomp's G2ME01 symbols.txt. plugin/metroid-prime-2/addresses.test.ts compares it with
 * plugin/metroid-prime-2/addresses.ts. The probe has clang check every size the decomp states.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireLocalEnv } from '../local-env.mjs';
import { compileProbe } from './prime-probe.mjs';
import { parseDtkSymbols, parseProbeLongs } from './tww-probe.mjs';

const PROBE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'prime2-probe.cpp');
/* the decomp's own include folders and version (configure.py's cflags_retro, for G2ME01) */
const INCLUDES = ['include', 'libc', 'extern/musyx/include'];
const DEFINES = ['BUILD_VERSION=0', 'VERSION=0', 'NDEBUG=1', 'MUSY_TARGET=MUSY_TARGET_DOLPHIN'];
const SYMBOLS_FILE = 'config/G2ME01/symbols.txt';
const GAME_STATE = 'gpGameState';
/* a function's static, so its name carries a number of the compiler's: known by its size */
const STATE_MANAGER = /^sAllocSpace\$\d+$/;

export function runPrime2Probe() {
    const decomp = requireLocalEnv('PRIME2_DECOMP', "Metroid Prime 2's decompilation, for the address probe");
    const clang = requireLocalEnv('PRIME2_CLANG', 'a clang with the PowerPC target, for the probe');
    const probed = parseProbeLongs(compileProbe({ probe: PROBE, decomp, clang, includes: INCLUDES, defines: DEFINES }));
    const symbols = parseDtkSymbols(fs.readFileSync(path.join(decomp, SYMBOLS_FILE), 'utf8'));
    const gameState = symbols.get(GAME_STATE);
    if (!gameState) throw new Error(`${GAME_STATE} isn't in ${SYMBOLS_FILE}`);
    const managers = [...symbols].filter(([name, s]) => STATE_MANAGER.test(name) && s.size === probed.size_CStateManager);
    if (managers.length !== 1) throw new Error(`${managers.length} statics of CStateManager's size in ${SYMBOLS_FILE}, not one`);
    return { probed, globals: { gpGameState: gameState, stateManager: managers[0][1] } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(`${JSON.stringify(runPrime2Probe(), null, 2)}\n`);
