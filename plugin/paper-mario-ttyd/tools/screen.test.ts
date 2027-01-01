import { expect, it } from 'vitest';
import { drawScreen, SCREEN_SIZE, trimmed } from './screen.js';

const square = (size: number, colour: readonly number[]) => ({ width: size, height: size, pixels: Uint8Array.from({ length: size * size * 4 }, (_, i) => colour[i % 4] ?? 0) });

it('TTYD-53: the screen is put together from the list’s pictures: each on its bottom edge, in the middle of its place', () => {
    const MARIO = 0x1ab;
    const screen = drawScreen(icon => square(4, icon === MARIO ? [255, 0, 0, 255] : [0, 0, 0, 0]));
    expect(screen).toMatchObject(SCREEN_SIZE);
    const red = Array.from({ length: screen.width * screen.height }, (_, i) => i).filter(i => screen.pixels[i * 4] === 255);
    expect([Math.min(...red.map(i => i % screen.width)), Math.max(...red.map(i => i % screen.width))]).toEqual([36, 39]);
    expect([red[0], red.at(-1)].map(i => Math.floor((i ?? 0) / screen.width))).toEqual([44, 47]);
});

it('TTYD-53: the logo loses its empty edge, and a picture with nothing in it is refused', () => {
    const logo = square(5, [0, 0, 0, 0]);
    for (const [x, y] of [[1, 2], [3, 3]] as const) logo.pixels.set([9, 9, 9, 255], (y * 5 + x) * 4);
    const cut = trimmed(logo);
    expect([cut.width, cut.height, cut.pixels[3], cut.pixels[7]]).toEqual([3, 2, 255, 0]);
    expect(() => trimmed(square(3, [1, 1, 1, 0]))).toThrow('empty');
});
