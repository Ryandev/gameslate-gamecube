import { describe, expect, it } from 'vitest';
import { buildRarc, yaz0Literal } from './fixtures/fake-disc.js';
import { getArchiveFile, parseRarc, readArchive } from './rarc.js';

const enc = (text: string) => Uint8Array.from(text, c => c.charCodeAt(0));
/* names in mixed case, as an archive may hold them */
const files = new Map([
    ['DZB/Room.DZB', enc('collision')],
    ['dzr/room.dzr', enc('chunks!')],
    ['Top.bin', enc('t')],
]);

/* the archive with its first sub-folder's entry pointed back at the root node */
function looped(arc: Uint8Array): Uint8Array {
    const out = arc.slice();
    const view = new DataView(out.buffer);
    const entries = view.getUint32(0x28);
    const entryAt = 0x20 + view.getUint32(0x2c);
    for (let i = 0; i < entries; i++) {
        const e = entryAt + i * 0x14;
        const flagsAndName = view.getUint32(e + 4);
        /* names 0 and 2 are "." and ".." */
        if (flagsAndName >>> 24 === 0x02 && (flagsAndName & 0xffffff) > 2) {
            view.setUint32(e + 8, 0);
            return out;
        }
    }
    throw new Error('the archive has no sub-folder');
}

describe('RARC archives', () => {
    it('lists every file under its folder path, lower-cased, skipping . and ..', () => {
        const got = parseRarc(buildRarc('room', files));
        expect([...got.keys()].sort()).toEqual(['dzb/room.dzb', 'dzr/room.dzr', 'top.bin']);
        expect(String.fromCharCode(...getArchiveFile(got, 'dzr/room.dzr'))).toBe('chunks!');
    });

    it('decodes a file stored Yaz0 inside the archive, and refuses one flagged so that is not', () => {
        const got = parseRarc(buildRarc('room', files, { compressed: new Set(['dzr/room.dzr']) }));
        expect(String.fromCharCode(...getArchiveFile(got, 'dzr/room.dzr'))).toBe('chunks!');
        expect(() => parseRarc(buildRarc('room', files, { rawFlagged: new Set(['dzr/room.dzr']) }))).toThrow(
            /room.dzr is compressed, but not with Yaz0/,
        );
    });

    it('refuses a folder that leads back to one already read', () =>
        expect(() => parseRarc(looped(buildRarc('room', files)))).toThrow(/node 0 is bad or looped/));

    it('refuses tables that run off the end', () => {
        const arc = buildRarc('room', files);
        const view = new DataView(arc.buffer);
        view.setUint32(0x28, 0x10000);
        expect(() => parseRarc(arc)).toThrow(/RARC entries run off the end/);
    });

    it('opens an archive compressed whole with Yaz0', () => {
        const got = readArchive(yaz0Literal(buildRarc('room', files)));
        expect(String.fromCharCode(...getArchiveFile(got, 'dzb/room.dzb'))).toBe('collision');
    });

    it('refuses what is not RARC, a size that disagrees, and a missing file', () => {
        expect(() => parseRarc(new Uint8Array(0x40))).toThrow(/not a RARC archive/);
        const arc = buildRarc('room', files);
        expect(() => parseRarc(arc.subarray(0, arc.length - 4))).toThrow(/RARC says/);
        expect(() => getArchiveFile(parseRarc(arc), 'dzs/stage.dzs')).toThrow(/no dzs\/stage.dzs/);
    });
});
