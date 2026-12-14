import { describe, expect, it } from 'vitest';
import { buildRarc, yaz0Literal } from './fixtures/fake-disc.js';
import { getArchiveFile, parseRarc, readArchive } from './rarc.js';

const enc = (text: string) => Uint8Array.from(text, c => c.charCodeAt(0));
const files = new Map([
    ['dzb/room.dzb', enc('collision')],
    ['dzr/room.dzr', enc('chunks!')],
    ['top.bin', enc('t')],
]);

describe('RARC archives', () => {
    it('lists every file under its folder path, lower-cased, skipping . and ..', () => {
        const got = parseRarc(buildRarc('room', files));
        expect([...got.keys()].sort()).toEqual(['dzb/room.dzb', 'dzr/room.dzr', 'top.bin']);
        expect(String.fromCharCode(...getArchiveFile(got, 'dzr/room.dzr'))).toBe('chunks!');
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
