import { describe, expect, it } from 'vitest';
import { findBuildId, openGcDisc, readBuildId } from './disc.js';
import { buildDisc, inputFile } from './fixtures/fake-disc.js';

const bytes = (...b: number[]) => Uint8Array.from(b);

describe('GameCube disc images', () => {
    const image = buildDisc(
        'GZLE01.00',
        new Map([
            ['res/Stage/sea/Room1.arc', bytes(1, 2, 3)],
            ['res/Stage/sea/Stage.arc', bytes(4)],
            ['res/Stage/A_mori/Room0.arc', bytes(5, 6)],
            ['opening.bnr', bytes(7)],
        ]),
    );

    it('reads the build id from the header', () => {
        expect(readBuildId(inputFile('game.iso', image))).toBe('GZLE01.00');
        const rev2 = buildDisc('GZLE01.02', new Map([['a.bin', bytes(1)]]));
        expect(readBuildId(inputFile('game.iso', rev2))).toBe('GZLE01.02');
    });

    it('walks the file table into paths, nested folders and all, and reads a file by range', () => {
        const disc = openGcDisc(inputFile('game.iso', image));
        expect([...disc.files.keys()].sort()).toEqual([
            'opening.bnr',
            'res/Stage/A_mori/Room0.arc',
            'res/Stage/sea/Room1.arc',
            'res/Stage/sea/Stage.arc',
        ]);
        expect([...disc.read('res/Stage/sea/Room1.arc')]).toEqual([1, 2, 3]);
        expect([...disc.read('res/Stage/A_mori/Room0.arc')]).toEqual([5, 6]);
        expect(() => disc.read('res/Stage/sea/Room2.arc')).toThrow(/no res\/Stage\/sea\/Room2.arc/);
    });

    /* the image with one u32 changed: in the header, or in the file table (entry n's field f) */
    const patched = (at: number, value: number): Uint8Array => {
        const out = image.slice();
        new DataView(out.buffer).setUint32(at, value);
        return out;
    };
    const fstAt = new DataView(image.buffer).getUint32(0x424);
    /* entries in the fixture's order: root, opening.bnr, res, Stage, A_mori, Room0.arc, sea, … */
    const entry = (n: number, field: number) => fstAt + n * 12 + field * 4;
    const open = (img: Uint8Array) => () => openGcDisc(inputFile('game.iso', img));

    it.each([
        ['a file table past the end', patched(0x428, image.length), /file table \(\d+ bytes at \d+\) is out of bounds/],
        ['no entries', patched(entry(0, 2), 0), /file table lists 0 entries/],
        ['a name with no end', patched(entry(1, 0), 0x00ffffff), /an unended name/],
        ['a folder whose next is itself', patched(entry(2, 2), 2), /file table nests badly/],
        ['a folder running past its parent', patched(entry(3, 2), 99), /file table nests badly/],
        ['a file running off the disc', patched(entry(1, 2), image.length), /a file runs off the disc/],
    ])('refuses %s', (_, img, message) => expect(open(img)).toThrow(message));

    it('refuses a file that is not a GameCube disc image', () => {
        const rvzLike = new Uint8Array(0x1000);
        rvzLike.set([0x52, 0x56, 0x5a, 0x01]);
        expect(() => readBuildId(inputFile('game.rvz', rvzLike))).toThrow(/not a GameCube disc image/);
        expect(() => readBuildId(inputFile('tiny.iso', new Uint8Array(16)))).toThrow(/not a GameCube/);
        expect(findBuildId(inputFile('game.rvz', rvzLike))).toBeUndefined();
    });
});
