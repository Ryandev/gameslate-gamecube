import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkCatalogue, spoilerProblems } from '@mabelguide/sdk';
import { buildPlugin } from '@mabelguide/sdk/build';
import { inspectPlugin, loadQuickJs, readPluginManifest } from '@mabelguide/sdk/host';
import { expect, it } from 'vitest';
import { toldFromTheStart } from './testing/told.js';
import { fakePrimeMem1, fakePrimeMemory } from './metroid-prime/fixtures/fake-prime.js';
import { fakePrime2Mem1, fakePrime2Memory } from './metroid-prime-2/fixtures/fake-prime2.js';
import { SHOWN_BY_THEN } from './super-mario-sunshine/shown-by-then.js';
import { fakeTwwMem1, fakeTwwMemory } from './wind-waker/fixtures/fake-tww.js';

/*
 * A clock that never moves: this test isn't about the sandbox's time budgets, and on the real
 * clock a load or poll slow on a loaded machine was cut off as over its budget (2026-12-18).
 * The core holds each budget with its own test. The plugin's code here must end by itself.
 */
const stillClock = (): number => 0;

/*
 * Building the bundle and loading it in QuickJS took 4.1-4.4 s for mabelguide-n64 at a load average
 * of 30-50, and ran past vitest's 5 s default twice at about 27 (2026-12-06): this test gets room
 * for its own work, not a raised global default.
 * With four games in it, 30 s ran out beside other checks (2026-12-31).
 */
const BUILD_AND_SANDBOX_TIMEOUT_MS = 120_000;

/* The plugin as the core runs it: built, checked and loaded in the core's own sandbox. */
it(
    'TWW-01, TWW-02, TWW-03: reads Wind Waker in the sandbox',
    async () => {
        const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gamecube-'));
        await buildPlugin({
            srcDir: path.resolve(__dirname),
            outDir: out,
            testedWith: ['test'],
        });
        const read = readPluginManifest(out);
        if ('problem' in read) throw new Error(read.problem);
        const plugin = inspectPlugin(await loadQuickJs(), out, read.manifest, {
            coreVersion: 'test',
            log: () => {},
            now: stillClock,
        });
        if (typeof plugin === 'string') throw new Error(plugin);
        const memory = fakeTwwMemory(fakeTwwMem1({
            stage: 'sea',
            stayNo: 11,
            maxLife: 12,
            life: 11,
            items: { 12: 0x27 },
            arrows: 39,
            arrowsMax: 60,
        }));
        const state = plugin.live.sources[0]?.createSession(memory)?.poll();
        expect(state).toMatchObject({
            phase: 'in_stage',
            locationId: 'windfall-island',
            counters: { hearts: 2.75, heartsMax: 3, arrows: 39 },
        });
        /* PRIME-01: the same, for Metroid Prime */
        const prime = plugin.live.sources.find(s => s.gameId === 'metroid-prime');
        expect(prime?.createSession(fakePrimeMemory(fakePrimeMem1({ health: 1383.5 })))?.poll()).toMatchObject({
            phase: 'in_stage',
            locationId: 'phendrana-drifts',
            counters: { energy: 1384 },
        });
        /* ECHOES-04: and for Metroid Prime 2 */
        const prime2 = plugin.live.sources.find(s => s.gameId === 'metroid-prime-2');
        expect(prime2?.createSession(fakePrime2Memory(fakePrime2Mem1({ health: 283.5 })))?.poll()).toMatchObject({
            phase: 'in_stage',
            counters: { energy: 284 },
        });
        /* the pack contract: every condition, slot and counter names something the catalogue has */
        for (const pack of plugin.live.packs) expect(checkCatalogue(pack.catalogue)).toEqual([]);
        /* always-drawn text (a chip, a title) names nothing the pack gates with revealWhen: the core's
         * spoiler level would hold the gated thing back and the text would give it away */
        for (const pack of plugin.live.packs) {
            const allowedNames = pack.id === 'super-mario-sunshine' ? SHOWN_BY_THEN : toldFromTheStart(pack.catalogue);
            expect(spoilerProblems(pack.catalogue, { allowedNames })).toEqual([]);
        }
    },
    BUILD_AND_SANDBOX_TIMEOUT_MS,
);
