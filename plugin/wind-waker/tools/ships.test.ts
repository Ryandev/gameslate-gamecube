import { describe, expect, it } from 'vitest';
import { buildDzb, square } from '../fixtures/fake-stage.js';
import { parseDzb } from './dzb.js';
import { EXIT_SUBMARINE, SHIP_COLLISION, submarineTypes } from './ships.js';

const deck = (exitId: number) => parseDzb(buildDzb(square(0, 0, 100, 100, 0, { exitId })));

describe('the sea’s ships', () => {
    it('takes as a submarine each kind whose own deck leads into the submarines, and no other', () => {
        const decks: Record<string, number> = { 'vikae.dzb': 0x3f, 'vtsp.dzb': 0x3e, 'vikah.dzb': EXIT_SUBMARINE, 'vsvsp.dzb': 0x3f };
        expect([...submarineTypes(file => deck(decks[file] ?? 0x3f))]).toEqual([2]);
    });

    it('reads kinds 1 and 3 from one collision, as _createHeap does', () => {
        expect(SHIP_COLLISION[1]).toBe(SHIP_COLLISION[3]);
        expect([...submarineTypes(file => deck(file === 'vtsp.dzb' ? EXIT_SUBMARINE : 0x3f))]).toEqual([1, 3]);
    });
});
