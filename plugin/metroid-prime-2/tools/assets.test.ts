import type { InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PRIME2_WORLDS } from '../worlds.js';
import { prime2Extractor } from './assets.js';

/* a disc image that is its header alone: enough to list what Build makes */
const headed = (id: string): InputFile => {
    const bytes = new Uint8Array(0x440);
    bytes.set([...id].map(c => c.charCodeAt(0)));
    bytes.set([0xc2, 0x33, 0x9f, 0x3d], 0x1c);
    return { name: 'game.iso', size: bytes.length, read: (offset, length) => bytes.slice(offset, offset + length) };
};
const listed = (id: string) => prime2Extractor().listAssets([headed(id)], 'folder');

describe('what Build makes', () => {
    it('ECHOES-21: has each floor of each world as a part of its own, by its name', () => {
        const parts = listed('G2ME01').assets;
        const floors = parts.filter(a => a.id.startsWith('floor.'));
        expect(floors).toHaveLength(PRIME2_WORLDS.reduce((sum, w) => sum + w.floors.aether + w.floors.dark, 0));
        expect(new Set(parts.map(a => a.id)).size).toBe(parts.length);
        expect(floors.filter(a => a.locations?.includes('torvus-bog')).map(a => a.label)).toContain('Map: Torvus Bog, Aether 4');
    });

    it('makes nothing of another game’s disc, and says which it wants', () => {
        expect(listed('GM8E01')).toMatchObject({ assets: [], notes: [expect.stringContaining('G2ME01')] });
    });
});
