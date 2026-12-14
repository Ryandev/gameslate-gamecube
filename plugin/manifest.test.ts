import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

/*
 * (The template's check that every game an assets module builds has an input left with
 * plugin/assets.ts: this plugin builds no assets yet. Bring both back with the first extractor.)
 *
 * What the manifest must agree with that `validate` and `support` can't see. They check the rest:
 * the builds the code reads (both ways), and `icons` against the pictures a pack shows.
 */
/* the parts read here; the build parses the whole file with PluginManifestSchema */
const manifest = z
    .object({
        version: z.string(),
        games: z.array(z.object({ id: z.string(), inputs: z.array(z.unknown()).default([]) })),
    })
    .parse(JSON.parse(fs.readFileSync(new URL('./manifest.json', import.meta.url), 'utf8')));
const pkg = z
    .object({ version: z.string() })
    .parse(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')));

describe('plugin manifest', () => {
    /* the release checks the tag against both, but only once the tag is pushed */
    it('carries the package version', () => {
        expect(manifest.version).toBe(pkg.version);
    });
});
