import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { state } from '../fixtures/fake-state.js';
import { PAINTED_LATER, WORLD_PLACES } from '../guide/world.js';
import { PIN_RULES } from '../guide/map-pictures.js';
import { ROOMS } from '../rooms.js';
import { addedBy, readMarks, worldLayer } from './world-map.js';

const TABLE = 0x80377918;
const ROWS = 93;
const size = { width: 600, height: 400 };
/* a big mark for each place, a hundred to the left and as many up, one step after another; then small ones */
const words = Array.from({ length: ROWS }, (_, i) => [((-100 & 0xffff) << 16) | 100, ((i < WORLD_PLACES.length ? 1 : 0) << 24) | (i * 10), i]).flat();
const marks = readMarks({ u32: at => (words[(at - TABLE) / 4] ?? 0) >>> 0, text: i => WORLD_PLACES[i % WORLD_PLACES.length]?.area ?? '' });

describe('the painted map of the world', () => {
    it('TTYD-57: each place is marked where the journal has it, and opens there', () => {
        expect(marks.size).toBe(WORLD_PLACES.length);
        const { landmarks, placeNames } = worldLayer(marks, size);
        const pins = landmarks.filter(p => p.kind !== 'calibration');
        expect(pins[0]).toMatchObject({ label: 'Rogueport', opensPlace: 'gor_01', world: [200, 0, 100], standsFor: expect.arrayContaining(['gor_02', 'yuu_00']) });
        expect(pins.map(p => p.label)).toEqual(placeNames?.map(n => n.label));
        expect(new Set(pins.map(p => p.label)).size).toBe(WORLD_PLACES.length);
    });

    it('TTYD-57: no mark before the story has come to its place, not even a question mark', () => {
        const pins = worldLayer(marks, size).landmarks.filter(p => p.hiddenWhen);
        expect(pins).toHaveLength(WORLD_PLACES.length);
        const shown = (story: number) => pins.filter(p => p.hiddenWhen && evaluate(p.hiddenWhen, state(story)) !== 'met').length;
        expect([shown(0), shown(9), shown(10), shown(200)]).toEqual([1, 1, 2, WORLD_PLACES.length]);
    });

    it('TTYD-57: a place without a mark on the disc stops the build', () => {
        expect(() => worldLayer(new Map(), size)).toThrow('no mark for gor');
    });

    it('TTYD-57: every room belongs to one place, but for the train, which moves, and Bowser’s own', () => {
        const all = WORLD_PLACES.flatMap(p => [p.opens, ...p.rooms]);
        expect(new Set(all).size).toBe(all.length);
        expect([...new Set(ROOMS.map(r => r.id).filter(id => !all.includes(id)).map(id => id.slice(0, 3)))].sort()).toEqual(['kpa', 'rsh']);
    });

    it('TTYD-57: what the journal paints later is cut out of its picture, specks far from it left behind', () => {
        const paper = { width: 64, height: 32, pixels: new Uint8Array(64 * 32 * 4).fill(200) };
        const later = { ...paper, pixels: Uint8Array.from(paper.pixels) };
        const paint = (x: number, y: number): void => later.pixels.set([0, 0, 255, 255], (y * 64 + x) * 4);
        for (let x = 6; x < 20; x++) for (let y = 4; y < 14; y++) paint(x, y);
        paint(60, 30);
        const cut = addedBy(paper, later);
        expect([cut.width, cut.height, ...cut.pixels.subarray(0, 4)]).toEqual([14, 10, 0, 0, 255, 255]);
        expect(PAINTED_LATER.every(([area]) => PIN_RULES.some(r => r.icon === `world-${area}`))).toBe(true);
    });
});
