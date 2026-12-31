#!/usr/bin/env node
/*
 * The plugin's WebAssembly, built from its source in tools/wasm/ (AssemblyScript) into plugin/wasm/,
 * which is git-ignored: `mabel-plugin build` copies it into the bundle and pins its sha256 in
 * the manifest.
 *
 *   yarn build:wasm                          build it (`yarn build` and `yarn check` do)
 *   node tools/build-wasm.mjs --check <dir>  fail unless the built plugin in <dir> ships exactly
 *                                            what the source makes with the locked compiler
 *                                            (a stale or altered module, not a bad compiler)
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import asc from 'assemblyscript/asc';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Each module: its name in plugin/wasm/ and in the built plugin, and its source in tools/wasm/. */
export const MODULES = [
    { file: 'metroid-rooms.wasm', source: 'metroid-rooms.as' },
    { file: 'room-pictures.wasm', source: 'room-pictures.as' },
];
/* the name the compiler knows a source by: it takes only .ts, and a .ts file here would be typechecked as TypeScript */
const ENTRY = 'module.ts';
/* what a module's memory may grow to, 512 MB: the biggest takes about half */
const MEMORY_PAGES = 8192;

/** A module's bytes, compiled in memory from its source (a name in tools/wasm/, or a path): the same source always makes the same bytes. */
export async function compileModule(source) {
    const text = fs.readFileSync(path.resolve(ROOT, 'tools/wasm', source), 'utf8');
    let made = null;
    const { error, stderr } = await asc.main(
        [
            ENTRY,
            '--outFile=out.wasm',
            '-O3',
            '--runtime=stub',
            '--importMemory',
            '--initialMemory=32',
            `--maximumMemory=${MEMORY_PAGES}`,
            '--use=abort=',
        ],
        {
            readFile: name => (name === ENTRY ? text : null),
            writeFile: (_name, bytes) => {
                made = Uint8Array.from(bytes);
            },
            listFiles: () => [],
        },
    );
    if (error || !made) throw new Error(`${source} didn't compile: ${stderr.toString()}`);
    return made;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** Why the plugin built in `dir` doesn't ship `expected` as the module, or null. */
export function shippedProblem(dir, module, expected) {
    const file = path.join(dir, module.file);
    if (!fs.existsSync(file)) return `${dir} ships no ${module.file}`;
    if (!fs.readFileSync(file).equals(expected))
        return `${file} isn't what tools/wasm/${module.source} makes: run yarn build`;
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const pinned = manifest.wasm?.find(w => w.file === module.file)?.sha256;
    return pinned === sha256(expected) ? null : `${dir}/manifest.json pins another ${module.file}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [flag, dir] = process.argv.slice(2);
    const made = await Promise.all(MODULES.map(async module => ({ module, bytes: await compileModule(module.source) })));
    if (flag === '--check' && dir) {
        for (const { module, bytes } of made) {
            const problem = shippedProblem(path.resolve(dir), module, bytes);
            if (problem) {
                console.error(problem);
                process.exit(1);
            }
            console.log(`${dir} ships ${module.file} as its source makes it (sha256 ${sha256(bytes)})`);
        }
    } else if (flag === undefined) {
        const out = path.join(ROOT, 'plugin/wasm');
        fs.mkdirSync(out, { recursive: true });
        for (const { module, bytes } of made) {
            fs.writeFileSync(path.join(out, module.file), bytes);
            console.log(`plugin/wasm/${module.file}: ${bytes.length} bytes`);
        }
    } else {
        console.error('usage: node tools/build-wasm.mjs [--check <built plugin folder>]');
        process.exit(2);
    }
}
