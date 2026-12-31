import { expect, it } from 'vitest';
import { sampleBetween } from './sample.js';

/* two points beside each other: solid red, and blue half as solid */
const PAIR = { width: 2, height: 1, pixels: Uint8Array.from([200, 0, 0, 200, 0, 0, 100, 100]) };

it('mixes the points round a place by nearness and by how solid each is', () => {
    expect(sampleBetween(PAIR, 0, 0)).toEqual([200, 0, 0, 200]);
    const [r, g, b, a] = sampleBetween(PAIR, 0.5, 0);
    expect([r, g, b, a].map(Math.round)).toEqual([133, 0, 33, 150]);
});

it('fades to nothing past the edge, keeping the colour', () => {
    expect(sampleBetween(PAIR, -0.5, 0)).toEqual([200, 0, 0, 100]);
    expect(sampleBetween(PAIR, -2, 0)).toEqual([0, 0, 0, 0]);
});
