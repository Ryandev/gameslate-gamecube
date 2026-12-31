import { describe, expect, it } from 'vitest';
import { readGrid } from '../tools/collision.js';
import type { Vec } from '../tools/places.js';
import { buildCodes, buildGrid } from './fake-files-2.js';
import { isUnder, wayUp } from './rise.js';

const thrown = { far: 100, any: 50, yellow: 90 };
const flat = (x: number, wide: number, y: number, slip = 0) => ({ from: [x, 0], to: [x + wide, 100], y, slip }) as const;

/** Who gets up to what lies in the middle of a ledge, from ground beside it with a gap between. */
function upTo(height: number, gap = 20, between: readonly ReturnType<typeof flat>[] = []) {
    const made = [flat(0, 200, 0), ...between, flat(200 + gap, 200, height)];
    const thing: Vec = [300 + gap, height, 50];
    return wayUp({ collision: readGrid(buildGrid(made), buildCodes(made)), walked: [[50, 0, 50]], thrown })(thing);
}

describe('how a treasure on a height is got at', () => {
    it('PIKTWO-44: on foot, by any Pikmin, by yellow ones, or not by a throw', () => {
        expect([upTo(0, 0), upTo(55), upTo(65), upTo(105)]).toEqual(['walk', 'any', 'yellow', 'none']);
    });

    it('PIKTWO-44: a throw comes down nearer the higher it has to land, and never beyond its length', () => {
        expect([upTo(0, 90), upTo(58, 80), upTo(0, 120)]).toEqual(['any', 'yellow', 'none']);
    });

    it('PIKTWO-44: a slope nobody climbs is no ground, but what comes down on it slides to the ledge', () => {
        const slope = (rises: number) => Array.from({ length: 8 }, (_, i) => flat(230 + i * 10, 10, 40 + (8 - i) * rises, 2));
        expect(upTo(40, 110, slope(1))).toBe('any');
        expect(upTo(40, 110, slope(-1))).toBe('none');
    });

    it('PIKTWO-45: under water is below its surface, inside its shores', () => {
        const waters = [{ min: { x: 0, y: -50, z: 0 }, max: { x: 10, y: 0, z: 10 } }];
        expect([isUnder([5, -10, 5], waters), isUnder([5, 10, 5], waters), isUnder([15, -10, 5], waters)]).toEqual([true, false, false]);
    });
});
