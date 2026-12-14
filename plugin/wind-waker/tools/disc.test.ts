import fs from 'node:fs';
import { isValidAssetOutput, type InputFile, type MapLayer } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { findLocalEnv } from '../../../tools/local-env.mjs';
import { readBuildId } from '../../gamecube/disc.js';
import { TWW_SEA_ROOMS, TWW_STAGES } from '../stages.js';
import { TWW_DISC_BUILD, twwExtractor } from './assets.js';
import { SECTOR_SPAN } from './maps.js';

/*
 * The extractor on the player's own disc image (TWW_DISC, the US disc's first revision): skipped
 * unless it's set, as the disc never leaves the PC it's on. It checks what the hand-made tests
 * can't: that the real stage archives parse, that the seabed rule leaves islands, and that every
 * exit the game's own rooms list resolves to a place. It asserts shapes, never the disc's numbers
 * (data-licensing.md: traced data stays local).
 */

const discPath = findLocalEnv('TWW_DISC');
/* each map is built in this test, as the cog's job builds them one by one: room for a loaded PC */
const WHOLE_DISC_TIMEOUT_MS = 300_000;

function openInput(file: string): InputFile {
    const fd = fs.openSync(file, 'r');
    return {
        name: 'ww.iso',
        size: fs.fstatSync(fd).size,
        read(offset, length) {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    };
}

const layersOf = (outputs: ReturnType<ReturnType<typeof twwExtractor>['buildAsset']>): MapLayer[] =>
    outputs.flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []) : []));

/* the world span a layer's affine frames across the canvas's 790 units of height or 840 of width */
const framedSpan = (layer: MapLayer | undefined): number => 840 / (layer?.affine[0] ?? Infinity);

describe.runIf(discPath)('on the player’s disc image', () => {
    /* opened by the first test: the describe's body runs even when it's skipped */
    let opened: InputFile | undefined;
    const disc = (): InputFile => (opened ??= openInput(discPath ?? ''));
    const extractor = twwExtractor();

    it('is the build the pack reads', () => {
        expect(readBuildId(disc())).toBe(TWW_DISC_BUILD);
    });

    it("draws Outset's and Windfall's islands, each well inside its sector, with their exits named", () => {
        for (const id of ['outset-island', 'windfall-island']) {
            const outputs = extractor.buildAsset(`map.${id}`, [disc()]);
            expect(outputs.every(isValidAssetOutput)).toBe(true);
            const [island, chart] = layersOf(outputs);
            expect(island?.id).toBe(id);
            expect(chart?.id).toBe(`${id}.chart`);
            expect(island?.rooms).toEqual([TWW_SEA_ROOMS.indexOf(id === 'outset-island' ? 'Outset Island' : 'Windfall Island') + 1]);
            /* the sea's own plane spans the whole sector; without it the island is far smaller */
            expect(framedSpan(island)).toBeLessThan(SECTOR_SPAN / 2);
            expect(island?.landmarks.filter(l => l.kind === 'exit').length).toBeGreaterThan(0);
        }
    });

    it(
        'TWW-07, TWW-08: builds every map it lists, each one the core takes, its exits named for places',
        () => {
            const list = extractor.listAssets([disc()], 'files');
            expect(list.assets.length).toBeGreaterThan(TWW_SEA_ROOMS.length);
            const places = new Set(['The Great Sea', ...Object.values(TWW_STAGES), ...TWW_SEA_ROOMS].map(p => `To ${p}`));
            for (const asset of list.assets) {
                const outputs = extractor.buildAsset(asset.id, [disc()]);
                expect(outputs.length, asset.id).toBeGreaterThan(0);
                expect(outputs.every(isValidAssetOutput), asset.id).toBe(true);
                /* every exit leads to a place the pack names */
                for (const pin of layersOf(outputs).flatMap(l => l.landmarks).filter(l => l.kind === 'exit')) {
                    expect(places.has(pin.label), `${asset.id}: ${pin.label}`).toBe(true);
                }
            }
        },
        WHOLE_DISC_TIMEOUT_MS,
    );
});
