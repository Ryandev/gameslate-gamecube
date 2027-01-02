import { describe, expect, it } from 'vitest';
import { readFirstScreen } from './blo1.js';
import { buildFirstScreen } from './fixtures/fake-blo1.js';
import { drawPanes } from './pane-draw.js';

const SIDE = 16;
const blank = () => ({ width: SIDE, height: SIDE, pixels: new Uint8Array(SIDE * SIDE * 4) });
const grey = { width: 1, height: 1, pixels: Uint8Array.of(255, 255, 255, 255) };
const red = (image: ReturnType<typeof blank>, x: number, y: number): number => image.pixels[(y * SIDE + x) * 4] ?? 0;

describe('SUNSHINE-54: a screen’s file of the first kind', () => {
    it('lays each pane on the one it is in, and leaves a hidden one out with all on it', () => {
        const panes = readFirstScreen(buildFirstScreen([
            { name: 'ROOT', box: [2, 1, 12, 12], on: [{ name: 'a', box: [3, 4, 2, 2], picture: 'a.bti' }, { name: 'b', box: [0, 0, 2, 2], isHidden: true, on: [{ name: 'c', box: [0, 0, 2, 2], picture: 'a.bti' }] }] },
        ]));
        const image = blank();
        drawPanes(image, panes, () => grey);
        const lit = Array.from({ length: SIDE * SIDE }, (_, i) => i).filter(i => red(image, i % SIDE, Math.floor(i / SIDE)) > 0);
        expect(lit.map(i => [i % SIDE, Math.floor(i / SIDE)])).toEqual([[5, 5], [6, 5], [5, 6], [6, 6]]);
    });

    it('holds a pane by its middle without moving it or what is on it', () => {
        const at = (way: number) => {
            const image = blank();
            drawPanes(image, readFirstScreen(buildFirstScreen([{ name: 'p', box: [4, 4, 8, 8], held: [way, 255], picture: 'a.bti', tint: [0, 0], on: [{ name: 'q', box: [1, 2, 3, 3], picture: 'a.bti' }] }])), () => grey);
            return [...image.pixels];
        };
        expect(at(4)).toEqual(at(0));
        expect(at(4)[(6 * SIDE + 5) * 4]).toBe(255);
    });

    it('gives the texture its two colours and the pane its alpha', () => {
        const image = blank();
        drawPanes(image, readFirstScreen(buildFirstScreen([{ name: 'p', box: [0, 0, 4, 4], held: [0, 51], picture: 'a.bti', tint: [0x00ff0000, 0xff0000ff] }])), () => grey);
        expect([...image.pixels.subarray(0, 3)]).toEqual([51, 0, 0]);
    });

    it('refuses a file of the other kind', () => {
        expect(() => readFirstScreen(new Uint8Array(64))).toThrow('not a screen of the first kind');
    });
});
