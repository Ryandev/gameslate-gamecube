#!/usr/bin/env node
/*
 * Runs tools/probes/tww-probe.cpp against zeldaret/tww (TWW_DECOMP) with clang (TWW_CLANG, one
 * with the PowerPC target) and prints what the Wind Waker pack's addresses rest on, as JSON:
 * every probed offset, size and constant, and the globals from the decomp's GZLE01 symbols.txt.
 * plugin/wind-waker/addresses.test.ts compares it with plugin/wind-waker/addresses.ts.
 *
 * Headers the decomp generates at build time (res/…) get empty stubs in a temporary folder: a
 * layout that really needed one fails to compile rather than coming out wrong.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireLocalEnv } from '../local-env.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROBE = path.join(HERE, 'tww-probe.cpp');
/* the decomp's own include folders (configure.py's cflags_base), in its order */
const INCLUDES = [
    'include',
    'src',
    'libs/dolphin/include',
    'libs/JSystem/include',
    'libs/PowerPC_EABI_Support/MSL/MSL_C/MSL_Common/Include',
    'libs/PowerPC_EABI_Support/MSL/MSL_C/MSL_Common_Embedded/Math/Include',
    'libs/PowerPC_EABI_Support/MSL/MSL_C/PPC_EABI/Include',
    'libs/PowerPC_EABI_Support/MSL/MSL_C++/MSL_Common/Include',
    'libs/PowerPC_EABI_Support/Runtime/Inc',
];
/* configure.py's VERSION for GZLE01 (global.h: VERSION_USA) */
const VERSION_USA = 2;
const GLOBALS = ['g_dComIfG_gameInfo', 'g_Counter', 'mStayNo__20dStage_roomControl_c', 'g_fopAcTg_Queue', 'g_env_light'];
const MAX_STUBS = 50;

/** `name = .bss:0x803C4C08; // type:object size:0x1D1C8 …` lines of a dtk symbols.txt. */
export function parseDtkSymbols(text) {
    const out = new Map();
    const line = /^(\S+) = \.[a-z0-9_]+:0x([0-9A-Fa-f]+);(.*)$/;
    for (const l of text.split('\n')) {
        const m = line.exec(l);
        if (!m) continue;
        const size = /\bsize:0x([0-9A-Fa-f]+)/.exec(m[3]);
        out.set(m[1], {
            address: Number.parseInt(m[2], 16),
            size: size ? Number.parseInt(size[1], 16) : null,
        });
    }
    return out;
}

/** `.globl name` … `.long value` pairs of the probe's assembly. */
export function parseProbeLongs(asm) {
    const out = {};
    let current = null;
    for (const l of asm.split('\n')) {
        /* the probe's own names only: the headers define a few constants of their own */
        const label = /^((?:size|off|const)_[A-Za-z0-9_]*):/.exec(l);
        if (/^[A-Za-z_.$][^:]*:/.test(l)) current = label ? label[1] : null;
        const long = /^\s*\.long\s+(-?\d+)/.exec(l);
        if (long && current && !(current in out)) out[current] = Number(long[1]);
    }
    return out;
}

function compile(decomp, clang) {
    const stubs = fs.mkdtempSync(path.join(os.tmpdir(), 'tww-probe-'));
    const out = path.join(stubs, 'probe.s');
    try {
        for (let i = 0; i < MAX_STUBS; i++) {
            try {
                execFileSync(
                    clang,
                    [
                        '--target=powerpc-eabi',
                        '-x',
                        'c++',
                        '-std=c++98',
                        '-fno-exceptions',
                        '-fno-rtti',
                        '-nostdinc',
                        '-nostdinc++',
                        `-DVERSION=${VERSION_USA}`,
                        '-DNDEBUG=1',
                        /* private fields (dStage_startStage_c::mName) are probed by name; access
                         * doesn't move a field (no class here has a virtual base) */
                        '-Dprivate=public',
                        '-Dprotected=public',
                        '-w',
                        ...INCLUDES.map(d => `-I${path.join(decomp, d)}`),
                        `-I${stubs}`,
                        '-S',
                        '-o',
                        out,
                        PROBE,
                    ],
                    { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' },
                );
                return fs.readFileSync(out, 'utf8');
            } catch (e) {
                const missing = /'(res\/[^']+)' file not found/.exec(String(e.stderr ?? ''));
                if (!missing) throw new Error(`the probe didn't compile:\n${e.stderr ?? e}`);
                fs.mkdirSync(path.join(stubs, path.dirname(missing[1])), { recursive: true });
                fs.writeFileSync(path.join(stubs, missing[1]), '');
            }
        }
        throw new Error(`more than ${MAX_STUBS} generated headers missing`);
    } finally {
        fs.rmSync(stubs, { recursive: true, force: true });
    }
}

export function runProbe() {
    const decomp = requireLocalEnv('TWW_DECOMP', 'zeldaret/tww, for the address probe');
    const clang = requireLocalEnv('TWW_CLANG', 'a clang with the PowerPC target, for the probe');
    const probed = parseProbeLongs(compile(decomp, clang));
    const symbols = parseDtkSymbols(
        fs.readFileSync(path.join(decomp, 'config/GZLE01/symbols.txt'), 'utf8'),
    );
    const globals = {};
    for (const g of GLOBALS) {
        const s = symbols.get(g);
        if (!s) throw new Error(`${g} isn't in config/GZLE01/symbols.txt`);
        globals[g] = s;
    }
    const commit = execFileSync('git', ['-C', decomp, 'rev-parse', 'HEAD'], {
        encoding: 'utf8',
    }).trim();
    return { commit, globals, probed };
}

if (process.argv[1] === fileURLToPath(import.meta.url))
    process.stdout.write(`${JSON.stringify(runProbe(), null, 2)}\n`);
