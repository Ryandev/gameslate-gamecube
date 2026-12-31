import type { InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PRIME_WORLDS } from '../worlds.js';
import { levelsNamed } from './area-map.js';
import { primeExtractor } from './assets.js';

/* a disc image that is its header alone: enough to list what Build makes */
const headed = (id: string): InputFile => {
    const bytes = new Uint8Array(0x440);
    bytes.set([...id].map(c => c.charCodeAt(0)));
    bytes.set([0xc2, 0x33, 0x9f, 0x3d], 0x1c);
    return { name: 'game.iso', size: bytes.length, read: (offset, length) => bytes.slice(offset, offset + length) };
};
const listed = (id: string) => primeExtractor().listAssets([headed(id)], 'folder');

describe('what Build makes', () => {
    it('PRIME-21: has each floor of each world as a part of its own, by its name', () => {
        const parts = listed('GM8E01').assets;
        const floors = parts.filter(a => a.id.startsWith('floor.'));
        expect(floors).toHaveLength(PRIME_WORLDS.reduce((sum, w) => sum + levelsNamed(w).length, 0));
        expect(new Set(parts.map(a => a.id)).size).toBe(parts.length);
        expect(floors.filter(a => a.locations?.includes('impact-crater')).map(a => a.label)).toContain('Map: Impact Crater, Level 3');
    });

    it('makes nothing of another game’s disc, and says which it wants', () => {
        expect(listed('G2ME01')).toMatchObject({ assets: [], notes: [expect.stringContaining('GM8E01')] });
    });
});
