import fs from 'node:fs';
import path from 'node:path';
import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import {
    FIGURINE_EVENT_BYTES,
    figurineCollectedBy,
    figurinesMade,
    TWW_FIGURINE_COUNT,
    TWW_FIGURINES,
    TWW_GALLERY_HALLS,
} from './figurines.js';
import { findLocalEnv } from '../../tools/local-env.mjs';

const state = (set: number[]): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 1 },
    locationId: 'menus',
    position: null,
    objectives: {},
    flags: {},
    flagSets: { figurines: set },
});

describe('the figurine table', () => {
    it('TWW-33: lists every figurine once, numbered 0 to 133 in order, with a name of its own', () => {
        expect(TWW_FIGURINES.map(f => f.no)).toEqual(Array.from({ length: TWW_FIGURINE_COUNT }, (_, i) => i));
        expect(new Set(TWW_FIGURINES.map(f => f.name)).size).toBe(TWW_FIGURINE_COUNT);
    });

    /* l_CharaData's figRoom changes at these figurines (d_snap.cpp), 1 → figureA */
    it.each([
        ['figureC', 0x00, 0x0d],
        ['figureB', 0x0e, 0x28],
        ['figureA', 0x29, 0x40],
        ['figureF', 0x41, 0x52],
        ['figureG', 0x53, 0x60],
        ['figureE', 0x61, 0x73],
        ['figureD', 0x74, 0x85],
    ] as const)('TWW-33: %s holds figurines %i to %i', (hall, first, last) =>
        expect(TWW_FIGURINES.filter(f => f.hall === hall).map(f => f.no)).toEqual(
            Array.from({ length: last - first + 1 }, (_, i) => first + i),
        ));

    it('TWW-33: names each hall once', () =>
        expect(new Set(TWW_GALLERY_HALLS.map(h => h.name)).size).toBe(TWW_GALLERY_HALLS.length));

    it('has a register for every eight figurines, each a byte of its own', () => {
        expect(FIGURINE_EVENT_BYTES).toHaveLength(Math.ceil(TWW_FIGURINE_COUNT / 8));
        expect(new Set(FIGURINE_EVENT_BYTES).size).toBe(FIGURINE_EVENT_BYTES.length);
    });
});

describe('a figurine’s bit', () => {
    const empty = () => new Array<number>(FIGURINE_EVENT_BYTES.length).fill(0);

    it.each([
        [0x00, 0, 0x01],
        [0x07, 0, 0x80],
        [0x08, 1, 0x01],
        [0x50, 10, 0x01],
        [0x85, 16, 0x20],
    ] as const)('TWW-34: figurine %i is entry %i, mask %i', (no, entry, mask) => {
        const set = empty();
        expect(evaluate(figurineCollectedBy(no), state(set))).toBe('unmet');
        set[entry] = mask;
        expect(evaluate(figurineCollectedBy(no), state(set))).toBe('met');
        set[entry] = 0xff & ~mask;
        expect(evaluate(figurineCollectedBy(no), state(set))).toBe('unmet');
    });

    it('TWW-34: counts the made, leaving out the two bits past the last figurine', () => {
        const set = empty();
        set[0] = 0x81;
        set[16] = 0xff;
        expect(figurinesMade(set)).toBe(2 + 6);
    });

    it('refuses a set of the wrong length', () =>
        expect(() => figurinesMade([1, 2])).toThrow(/2 bytes, not 17/));
});

/* Needs zeldaret/tww (TWW_DECOMP in .env.local): the register list and the count, read from the
 * decomp's own source, as the probe can't reach a .cpp's statics. */
const decomp = findLocalEnv('TWW_DECOMP');
describe.runIf(decomp)('against the decomp', () => {
    it("TWW-34: reads the registers and the count d_a_obj_figure.cpp's isFigureGet reads", () => {
        const source = fs.readFileSync(path.join(decomp ?? '', 'src/d/actor/d_a_obj_figure.cpp'), 'utf8');
        const table = /static u16 l_figure_comp\[\] = \{([^}]*)\}/.exec(source)?.[1];
        if (table === undefined) throw new Error('no l_figure_comp in d_a_obj_figure.cpp');
        const bytes = [...table.matchAll(/UNK_([0-9A-F]{2})FF/g)].map(m => parseInt(m[1] ?? '', 16));
        expect(bytes).toEqual(FIGURINE_EVENT_BYTES);
        expect(/#define TOTAL_FIGURE_COUNT (0x[0-9A-Fa-f]+)/.exec(source)?.[1]).toBe(`0x${TWW_FIGURINE_COUNT.toString(16)}`);
    });
});
