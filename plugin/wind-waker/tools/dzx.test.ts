import { describe, expect, it } from 'vitest';
import { buildDzr } from '../fixtures/fake-stage.js';
import { parseExits } from './dzx.js';

describe('exit lists (SCLS)', () => {
    it('reads each destination in order, an eight-letter stage name and a room of -1 included', () => {
        const exits = parseExits(
            buildDzr([
                { stage: 'sea', room: 44 },
                { stage: 'Ojhous2', room: 0 },
                { stage: 'GanonL12', room: -1 },
            ]),
        );
        expect(exits).toEqual([
            { stage: 'sea', room: 44 },
            { stage: 'Ojhous2', room: 0 },
            { stage: 'GanonL12', room: -1 },
        ]);
    });

    it('has no exits when the file has no SCLS chunk, and refuses one that runs off the file', () => {
        const none = new Uint8Array([0, 0, 0, 0]);
        expect(parseExits(none)).toEqual([]);
        const dzr = buildDzr([{ stage: 'sea', room: 1 }]);
        expect(() => parseExits(dzr.subarray(0, dzr.length - 4))).toThrow(/SCLS: 1 entries/);
    });
});
