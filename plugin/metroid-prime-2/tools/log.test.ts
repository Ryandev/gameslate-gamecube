import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { parseTree, titleIn } from './log.js';

describe('ECHOES-28: what a scan is called', () => {
    it.each([
        ['a creature', 'Morphology: Made-up Beast\nIt bites.', 'Beast 2', 'Made-up Beast'],
        ['a machine, its name in marks', "Mechanism: ''Tidy'' Class Drone\nIt sweeps.", 'Drone', '"Tidy" Class Drone'],
        ['a text, by what stands in brackets at its end', 'A wall with words on it. (The Long Wait)', 'Lore 2', 'The Long Wait'],
        ['a soldier’s log, by whose it is', 'Personal Log Entry: PVT A. Nobody\nDay one.', 'Trooper 1', 'PVT A. Nobody'],
        ['one with a comma there', 'Personal Log Entry, SGT B. Noone', 'Trooper 2', 'SGT B. Noone'],
        ['one that says no name', 'The first of nine.', 'Key 1 Clue', 'Key 1 Clue'],
    ])('%s', (_, says, name, title) => expect(titleIn([says], name)).toBe(title));

    it('finds whose log it is in a string after the first', () => expect(titleIn(['Put in the book.', 'Marines\nPersonal Log Entry, SGT B. Noone', 'Day one.'], 'Trooper 2')).toBe('SGT B. Noone'));
});

describe('ECHOES-28: the tree of scans', () => {
    const word = (n: number) => [n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
    const branch = (name: string, scan: number, parent: number) => [...word(1), ...[...name].map(c => c.charCodeAt(0)), 0, ...word(scan), ...word(parent)];
    const tree = (magic: number, ...branches: number[][]) => new Bytes(new Uint8Array([...word(magic), 0, 0, 0, branches.length, ...branches.flat()]));

    it('gives each branch its name, its scan and what it hangs on', () => {
        expect(parseTree(tree(0x48494552, branch('Logbook', 0xffffffff, 0xffffffff), branch('Beast', 7, 0)))).toEqual([
            { name: 'Logbook', scan: 0xffffffff, parent: 0xffffffff },
            { name: 'Beast', scan: 7, parent: 0 },
        ]);
    });

    it('fails on another file', () => expect(() => parseTree(tree(1))).toThrow('not the tree'));
});
