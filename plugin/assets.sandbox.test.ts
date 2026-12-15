import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPlugin } from '@gameslate/sdk/build';
import { AssetSandbox, InputSet, loadQuickJs, readPluginManifest } from '@gameslate/sdk/host';
import { expect, it } from 'vitest';
import { buildStageDisc, square, wall } from './wind-waker/fixtures/fake-stage.js';

/* islands stand above the sea's surface (y = 1), which the maps leave as sea */
const ISLAND_Y = 200;

/* Building the bundle and starting the sandbox ran past vitest's 5 s default under load in
 * gameslate-n64 (2026-12-06): this test gets room for its own work. */
const BUILD_AND_SANDBOX_TIMEOUT_MS = 30_000;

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
            buildStageDisc('GZLE01.00', {
                sea: {
                    44: {
                        tris: [...square(-205000, 295000, -195000, 305000, ISLAND_Y), wall(-200000, 296000, 0)],
                        exits: [{ stage: 'Obshop', room: 0 }],
                    },
                },
            }),
        );
        const inputs = new InputSet([discPath], gameDir);
        const sandbox = new AssetSandbox(await loadQuickJs(), {
            name: 'gamecube',
            code: fs.readFileSync(path.join(out, assetsFile), 'utf8'),
            inputs,
            log: () => {},
        });
        try {
            expect(sandbox.games()).toEqual(['wind-waker']);
            expect(sandbox.list('wind-waker', 'folder').assets.map(a => a.id)).toEqual([
                'icons',
                'map.outset-island',
                'map.the-great-sea',
            ]);
            const { outputs } = sandbox.build('wind-waker', 'map.outset-island');
            expect(outputs.map(o => `${o.kind}:${o.id}`)).toEqual([
                'floorplan:outset-island',
                'floorplan:outset-island.chart',
                'location:outset-island',
            ]);
        } finally {
            sandbox.dispose();
            inputs.close();
        }
    },
    BUILD_AND_SANDBOX_TIMEOUT_MS,
);
