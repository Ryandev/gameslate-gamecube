import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    checkCatalogue,
    GameManifestSchema,
    spoilerProblems,
    type GamePack,
    type GameState,
} from '@mabelguide/sdk';
import { buildPlugin } from '@mabelguide/sdk/build';
import { inspectPlugin, loadQuickJs, readPluginManifest } from '@mabelguide/sdk/host';
import { unreadConditions } from '@mabelguide/sdk/testing';
import { expect, it } from 'vitest';
import { toldFromTheStart } from './testing/told.js';
import { fakePrimeMem1, fakePrimeMemory } from './metroid-prime/fixtures/fake-prime.js';
import { fakePrime2Mem1, fakePrime2Memory } from './metroid-prime-2/fixtures/fake-prime2.js';
import { SHOWN_BY_THEN as TTYD_NAMES } from './paper-mario-ttyd/guide/people.js';
import { PRIME_WORLDS } from './metroid-prime/worlds.js';
import { PRIME2_WORLDS } from './metroid-prime-2/worlds.js';
import { fakePikminMem1, fakePikminMemory } from './pikmin/fixtures/fake-pikmin.js';
import { pikminDisc } from './pikmin/fixtures/fake-files.js';
import { AREAS as PIKMIN_AREAS } from './pikmin/stages.js';
import { pinsOf as pikminPins } from './pikmin/tools/assets.js';
import { item, pellet, pikmin2Disc } from './pikmin-2/fixtures/fake-files-2.js';
import { fakePikmin2Mem1, fakePikmin2Memory } from './pikmin-2/fixtures/fake-pikmin-2.js';
import { AREAS as PIKMIN2_AREAS } from './pikmin-2/stages.js';
import { pinsOf as pinsOfPikmin2 } from './pikmin-2/tools/assets.js';
import { openGcDisc, type GcDisc } from './gamecube/disc.js';
import { SHOWN_BY_THEN as SUNSHINE_NAMES } from './super-mario-sunshine/shown-by-then.js';
import { fakeTwwMem1, fakeTwwMemory } from './wind-waker/fixtures/fake-tww.js';

/* names a text may say though a reveal gates them: each game's own test plays its story through */
const shownByThen: ReadonlyMap<string, readonly string[]> = new Map([['super-mario-sunshine', SUNSHINE_NAMES], ['paper-mario-ttyd', TTYD_NAMES]]);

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

/*
 * What a game's conditions ask, its places' too, that this state doesn't say (sdk 0.60.0). Such a
 * condition is `unknown`, not "no": a row reads "not tracked" for good, a pin meant to go stays,
 * and nothing else reports it. What only another moment sends goes in `sentElsewhere`, each with
 * its test there. `built`: the pins of the maps the game's Build makes, which no file here has.
 */
function unread(packs: readonly GamePack[], id: string, state: GameState | null | undefined, built: Readonly<Record<string, object>> = {}) {
    const pack = packs.find(p => p.id === id);
    if (!pack || state?.phase !== 'in_stage') throw new Error(`no pack, or no state in play: ${id}`);
    const file = path.join(__dirname, 'registry/games', id, 'manifest.json');
    /* a game with no places of its own has no such file */
    const { locations: places, sharedLayers = [] } = fs.existsSync(file)
        ? GameManifestSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')))
        : { locations: {} };
    return unreadConditions(pack.catalogue, state, { places: { ...places, ...built }, sharedLayers });
}

const discOf = (image: Uint8Array): GcDisc => openGcDisc({ name: 'made-up.iso', size: image.length, read: (at, bytes) => image.subarray(at, at + bytes) });

/** The pins of a made-up Pikmin 2 disc with one of each kind of thing, by the asset that holds them. */
function pikmin2PinsWith(gate: readonly [number, number]) {
    const disc = discOf(pikmin2Disc({
        placed: [
            { thing: item('gate', 1, 0), at: [gate[0], 0, gate[1]], keeps: 3 },
            { thing: item('cave', 0, 0, '{t_01}'), at: [100, 0, 100] },
            ...[0, 1, 2].flatMap(which => [0, 1].map(landed => ({ thing: item('onyn', which, landed), at: [which * 50, 0, landed * 50] as const }))),
            { thing: pellet(3, 47), at: [-100, 0, 50] },
        ],
    }));
    return Object.fromEntries(PIKMIN2_AREAS.map(a => [`pins of ${a.id}`, { pins: pinsOfPikmin2(disc, a) }]));
}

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
            /* a Joy Pendant held: what the bags don't hold has no count (bags.ts) */
            beast: [0x1f],
            beastNum: [0, 0, 0, 0, 0, 0, 0, 1],
        }));
        const state = plugin.live.sources[0]?.createSession(memory)?.poll();
        expect(state).toMatchObject({
            phase: 'in_stage',
            locationId: 'windfall-island',
            counters: { hearts: 2.75, heartsMax: 3, arrows: 39 },
        });
        /* PRIME-01: the same, for Metroid Prime. The game keeps every world of the disc from a new game on */
        const prime = plugin.live.sources.find(s => s.gameId === 'metroid-prime');
        const primeState = prime?.createSession(fakePrimeMemory(fakePrimeMem1({ health: 1383.5, worlds: PRIME_WORLDS.map(({ mlvl, rooms }) => ({ mlvl, areas: rooms })) })))?.poll();
        expect(primeState).toMatchObject({
            phase: 'in_stage',
            locationId: 'phendrana-drifts',
            counters: { energy: 1384 },
        });
        /* ECHOES-04: and for Metroid Prime 2 */
        const prime2 = plugin.live.sources.find(s => s.gameId === 'metroid-prime-2');
        const prime2State = prime2?.createSession(fakePrime2Memory(fakePrime2Mem1({ health: 283.5, worlds: PRIME2_WORLDS })))?.poll();
        expect(prime2State).toMatchObject({
            phase: 'in_stage',
            counters: { energy: 284 },
        });
        expect(unread(plugin.live.packs, 'wind-waker', state)).toEqual([]);
        expect(unread(plugin.live.packs, 'metroid-prime', primeState)).toEqual([]);
        expect(unread(plugin.live.packs, 'metroid-prime-2', prime2State)).toEqual([]);
        /* PIKMIN-40: and Pikmin, from a new game's first days: what he has not is told as not, never left out */
        const pikminState = plugin.live.sources.find(s => s.gameId === 'pikmin')?.createSession(fakePikminMemory(fakePikminMem1({})))?.poll();
        const pikminMaps = discOf(pikminDisc());
        expect(unread(plugin.live.packs, 'pikmin', pikminState, Object.fromEntries(PIKMIN_AREAS.map(a => [`pins of ${a.id}`, { pins: pikminPins(pikminMaps, a) }])))).toEqual([]);
        /* PIKTWO-32: and Pikmin 2, with a gate standing where he is */
        const gate = [10.5, -20.25] as const;
        const pikmin2State = plugin.live.sources.find(s => s.gameId === 'pikmin-2')?.createSession(fakePikmin2Memory(fakePikmin2Mem1({ course: 0, here: [{ kind: 'gate', at: gate }] })))?.poll();
        const pikmin2Pins = pikmin2PinsWith(gate);
        expect(JSON.stringify(pikmin2Pins)).toContain('"done-valley-of-repose_10_-20"');
        expect(unread(plugin.live.packs, 'pikmin-2', pikmin2State, pikmin2Pins)).toEqual([]);
        /* the pack contract: every condition, slot and counter names something the catalogue has */
        for (const pack of plugin.live.packs) expect(checkCatalogue(pack.catalogue)).toEqual([]);
        /* always-drawn text (a chip, a title) names nothing the pack gates with revealWhen: the core's
         * spoiler level would hold the gated thing back and the text would give it away */
        for (const pack of plugin.live.packs) {
            const allowedNames = shownByThen.get(pack.id) ?? toldFromTheStart(pack.catalogue);
            expect(spoilerProblems(pack.catalogue, { allowedNames })).toEqual([]);
        }
    },
    BUILD_AND_SANDBOX_TIMEOUT_MS,
);
