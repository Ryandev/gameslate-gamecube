#!/usr/bin/env node
/*
 * Runs tools/probes/prime-probe.cpp against PrimeDecomp's Metroid Prime decompilation
 * (PRIME_DECOMP) with clang (PRIME_CLANG, one with the PowerPC target) and prints what the Metroid
 * Prime pack's addresses rest on, as JSON: every probed offset, size and constant, and the globals
 * from the decomp's GM8E01_00 symbols.txt. plugin/metroid-prime/addresses.test.ts compares it with
 * plugin/metroid-prime/addresses.ts.
 *
 * The decomp's own CHECK_SIZEOFs run under clang (static_assert.hpp), so a struct packed otherwise
 * than the game's fails to compile; the one left out (CPlayer) is explained in the probe.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireLocalEnv } from '../local-env.mjs';
import { parseDtkSymbols, parseProbeLongs } from './tww-probe.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROBE = path.join(HERE, 'prime-probe.cpp');
/* the decomp's own include folders (configure.py's cflags_retro), in its order */
const INCLUDES = ['include', 'extern/sdk/include', 'extern/sdk/libc', 'extern/zlib-1.1.3', 'extern/musyx/include', 'extern/rstl/include'];
/* configure.py's VERSION and RSTL_VERSION for GM8E01_00 (GameVersions.h: VERSION_GM8E_00) */
const DEFINES = ['VERSION=1', 'RSTL_VERSION=1', 'PRIME1', 'NONMATCHING=0', 'NDEBUG=1', 'MUSY_TARGET=MUSY_TARGET_DOLPHIN', 'CLANGD=1'];
/* the C++ library's <new>, which the headers include for placement new alone */
const NEW_STUB = '#pragma once\ninline void* operator new(__SIZE_TYPE__, void* at) { return at; }\n';
const SYMBOLS_FILE = 'config/GM8E01_00/symbols.txt';
const GAME_STATE = 'gpGameState';
/* TOneStatic<CStateManager>'s storage: a function's static, so its name carries a number of the
 * compiler's; it is the one of CStateManager's size */
const STATE_MANAGER = /^sAllocSpace\$\d+$/;

/** A probe's assembly, compiled with clang against a decomp of the engine's headers. */
export function compileProbe({ probe, decomp, clang, includes, defines }) {
    const stubs = fs.mkdtempSync(path.join(os.tmpdir(), 'prime-probe-'));
    const out = path.join(stubs, 'probe.s');
    try {
        fs.writeFileSync(path.join(stubs, 'new'), NEW_STUB);
        execFileSync(
            clang,
            [
                '--target=powerpc-eabi',
                '-x',
                'c++',
                '-std=c++11',
                '-fno-exceptions',
                '-fno-rtti',
                '-nostdinc',
                '-nostdinc++',
                ...defines.map(d => `-D${d}`),
                /* private fields are probed by name; access doesn't move a field here */
                '-Dprivate=public',
                '-Dprotected=public',
                '-w',
                `-I${stubs}`,
                ...includes.map(d => `-I${path.join(decomp, d)}`),
                '-S',
                '-o',
                out,
                probe,
            ],
            { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' },
        );
        return fs.readFileSync(out, 'utf8');
    } finally {
        fs.rmSync(stubs, { recursive: true, force: true });
    }
}

export function runPrimeProbe() {
    const decomp = requireLocalEnv('PRIME_DECOMP', "Metroid Prime's decompilation, for the address probe");
    const clang = requireLocalEnv('PRIME_CLANG', 'a clang with the PowerPC target, for the probe');
    const probed = parseProbeLongs(compileProbe({ probe: PROBE, decomp, clang, includes: INCLUDES, defines: DEFINES }));
    const symbols = parseDtkSymbols(fs.readFileSync(path.join(decomp, SYMBOLS_FILE), 'utf8'));
    const gameState = symbols.get(GAME_STATE);
    if (!gameState) throw new Error(`${GAME_STATE} isn't in ${SYMBOLS_FILE}`);
    const managers = [...symbols].filter(([name, s]) => STATE_MANAGER.test(name) && s.size === probed.size_CStateManager);
    if (managers.length !== 1) throw new Error(`${managers.length} statics of CStateManager's size in ${SYMBOLS_FILE}, not one`);
    return { probed, globals: { gpGameState: gameState, stateManager: managers[0][1] } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(`${JSON.stringify(runPrimeProbe(), null, 2)}\n`);
