import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPlugin } from '@mabelguide/sdk/build';
import { AssetSandbox, InputSet, loadQuickJs, readPluginManifest } from '@mabelguide/sdk/host';
import { expect, it } from 'vitest';
import { levelsNamed } from './metroid-prime/tools/area-map.js';
import { PRIME_WORLDS } from './metroid-prime/worlds.js';
import { PRIME2_WORLDS } from './metroid-prime-2/worlds.js';
import { floorsNamed } from './metroid-prime-2/tools/area-map.js';
import { MODULES } from '../tools/build-wasm.mjs';
import { findLocalEnv } from '../tools/local-env.mjs';
import { buildStageDisc, floorModel, lightChunks, multEntry, paleEntry, SEA_POI_ROOMS, square, wall } from './wind-waker/fixtures/fake-stage.js';

/*
 * A clock that never moves: this test isn't about the sandbox's time budgets, and on the real
 * clock a load or poll slow on a loaded machine was cut off as over its budget (2026-12-18).
 * The core holds each budget with its own test. The plugin's code here must end by itself.
 */
const stillClock = (): number => 0;

/* islands stand above the sea's surface (y = 1), which the maps leave as sea */
const ISLAND_Y = 200;

/* Building the bundle and starting the sandbox ran past vitest's 5 s default under load in
 * mabelguide-n64 (2026-12-06): this test gets room for its own work. With four games
 * in the bundle, 30 s ran out beside other checks (2026-12-31). */
const BUILD_AND_SANDBOX_TIMEOUT_MS = 120_000;

/* The extractor as the core runs it: bundled, in the asset sandbox, reading a hand-made disc
 * image by range (no game data: buildStageDisc writes shapes this test chose). */
it(
    'lists and builds The Wind Waker maps in the sandbox from a disc image on disk',
    async () => {
        const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gamecube-assets-'));
        await buildPlugin({ srcDir: path.resolve(__dirname), outDir: out, testedWith: ['test'] });
        const read = readPluginManifest(out);
        if ('problem' in read) throw new Error(read.problem);
        const assetsFile = read.manifest.assets?.file;
        if (assetsFile === undefined) throw new Error('the build made no assets bundle');

        const gameDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gamecube-files-'));
        const discPath = path.join(gameDir, 'ww.iso');
        fs.writeFileSync(
            discPath,
            buildStageDisc(
                'GZLE01.00',
                {
                    sea: {
                        ...SEA_POI_ROOMS,
                        44: {
                            tris: [...square(-205000, 295000, -195000, 305000, ISLAND_Y), wall(-200000, 296000, 0), wall(-199000, 296000, 1)],
                            exits: [{ stage: 'Obshop', room: 0 }, { stage: 'A_mori', room: 0 }],
                            models: new Map([['bdl/model.bdl', floorModel(-5000, -5000, 5000, 5000, ISLAND_Y)]]),
                        },
                    },
                },
                { sea: { chunks: [...lightChunks([paleEntry([])], Array.from({ length: 50 }, () => 0)), { tag: 'MULT', entries: [multEntry(44, -200000, 300000, 0)] }] } },
            ),
        );
        const inputs = new InputSet([discPath], gameDir);
        const sandbox = new AssetSandbox(await loadQuickJs(), {
            name: 'gamecube',
            code: fs.readFileSync(path.join(out, assetsFile), 'utf8'),
            inputs,
            log: () => {},
            now: stillClock,
        });
        try {
            expect(sandbox.games()).toEqual(['wind-waker', 'metroid-prime', 'metroid-prime-2', 'resident-evil-4', 'super-mario-sunshine', 'paper-mario-ttyd', 'pikmin', 'pikmin-2']);
            expect(sandbox.list('wind-waker', 'folder').assets.map(a => a.id)).toEqual([
                'map.the-great-sea',
                'render.outset-island',
                'icons',
                'foes',
                'pictures.characters',
                'pictures.enemies',
                'figurines.the-great-sea-hall',
                'figurines.windfall-island-hall',
                'figurines.outset-island-hall',
                'figurines.bosses-hall',
                'figurines.enemies-hall',
                'figurines.dragon-roost-island-hall',
                'figurines.forest-haven-hall',
            ]);
            /* the whole sea and every sector's map, one asset */
            const { outputs } = sandbox.build('wind-waker', 'map.the-great-sea');
            expect(outputs.filter(o => o.kind === 'floorplan').map(o => o.id)).toEqual(['the-great-sea', 'outset-island']);
            expect(outputs.filter(o => o.kind === 'location').map(o => o.id)).toContain('outset-island');
            /* the textured map's whole path (J3D, TEV, render, atlas, mesh) runs in QuickJS too */
            const textured = sandbox.build('wind-waker', 'render.outset-island').outputs;
            expect(textured.map(o => `${o.kind}:${o.id}${o.kind === 'image' ? `:${o.purpose}` : ''}`)).toEqual([
                'image:outset-island:atlas',
                'mesh:outset-island',
                'image:outset-island:map',
            ]);
        } finally {
            sandbox.dispose();
            inputs.close();
        }
    },
    BUILD_AND_SANDBOX_TIMEOUT_MS,
);

/* PRIME-02, PRIME-04, ECHOES-01: on the player's own disc, since a hand-made one would only prove itself. The
 * sandbox has fewer globals than Node: a map built with TextEncoder passed every other test. */
const PRIME_DISCS = [
    { gameId: 'metroid-prime', disc: findLocalEnv('PRIME_DISC') ?? '', parts: PRIME_WORLDS.flatMap(w => [...levelsNamed(w).map(l => `floor.${l.id}`), `map.${w.id}`]) },
    { gameId: 'metroid-prime-2', disc: findLocalEnv('PRIME2_DISC') ?? '', parts: PRIME2_WORLDS.flatMap(w => [...floorsNamed(w).map(f => `floor.${f.id}`), `map.${w.id}`]) },
];
const PRIME_TIMEOUT_MS = 1_800_000;
it.runIf(PRIME_DISCS.some(d => d.disc)).each(PRIME_DISCS.filter(d => d.disc))(
    "builds every part of $gameId in the sandbox from the player's disc",
    async ({ gameId, disc, parts }) => {
        const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gamecube-assets-'));
        await buildPlugin({ srcDir: path.resolve(__dirname), outDir: out, testedWith: ['test'] });
        const read = readPluginManifest(out);
        if ('problem' in read) throw new Error(read.problem);
        const inputs = new InputSet([disc], path.dirname(disc));
        const sandbox = new AssetSandbox(await loadQuickJs(), {
            name: 'gamecube',
            code: fs.readFileSync(path.join(out, read.manifest.assets?.file ?? ''), 'utf8'),
            inputs,
            log: () => {},
            now: stillClock,
            wasm: MODULES.map(({ file }) => ({ file, bytes: fs.readFileSync(path.join(out, file)) })),
        });
        try {
            const { assets } = sandbox.list(gameId, 'folder');
            expect(assets.map(a => a.id)).toEqual([...parts, 'lists']);
            for (const { id } of assets) {
                const { outputs } = sandbox.build(gameId, id);
                expect(outputs.map(o => o.kind), id).toContain(id === 'lists' ? 'notes' : id.startsWith('map.') ? 'location' : 'mesh');
            }
        } finally {
            sandbox.dispose();
            inputs.close();
        }
    },
    PRIME_TIMEOUT_MS,
);
