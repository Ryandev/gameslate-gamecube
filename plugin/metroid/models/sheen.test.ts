import { describe, expect, it } from 'vitest';
import { CORNER_VALUES, SHEEN, type Material, type RoomModel } from '../rooms/room-model.js';
import { withSheen } from './sheen.js';

/* x, y and the height towards the eye, then the light's, the surface's and the glow's places */
const corner = (x: number, y: number, z: number): number[] => [x, y, z, 9, 9, 9, 9, 9, 9];
const roof = (material: Material): RoomModel => ({
    materials: [material],
    /* two sides of a roof along y, and one flat */
    corners: Float32Array.from([...corner(-1, 0, 0), ...corner(0, 0, 1), ...corner(0, 1, 1), ...corner(1, 0, 0), ...corner(0, 0, 1), ...corner(0, 1, 1), ...corner(5, 5, 0), ...corner(6, 5, 0), ...corner(5, 6, 0)]),
    of: Uint16Array.of(0, 0, 0),
});
const paint = (coordinates: number) => ({ texture: 1, coordinates });
const placesOf = ({ corners }: RoomModel, at: number): number[][] => Array.from({ length: 9 }, (_, i) => [...corners.subarray(i * CORNER_VALUES + at, i * CORNER_VALUES + at + 2)].map(n => Math.round(n * 100) / 100));

describe('PRIME-28, ECHOES-28: what a thing mirrors', () => {
    it('is laid by which way each corner faces the eye, the sides that meet there together', () => {
        const made = withSheen(roof({ look: 'solid', light: undefined, surface: paint(SHEEN), glow: undefined }));
        const [left, ridge, , right, , , flat] = placesOf(made, 5);
        expect(left).toEqual([0.15, 0.5]);
        expect(right).toEqual([0.85, 0.5]);
        expect([ridge, flat]).toEqual([[0.5, 0.5], [0.5, 0.5]]);
        expect(placesOf(made, 7)[0]).toEqual([9, 9]);
    });

    it('leaves a texture with places of its own', () => {
        const given = roof({ look: 'solid', light: undefined, surface: paint(0), glow: paint(SHEEN) });
        const made = withSheen(given);
        expect(placesOf(made, 5)[0]).toEqual([9, 9]);
        expect(placesOf(made, 7)[0]).toEqual([0.15, 0.5]);
        expect(placesOf(given, 7)[0], 'the model it was given stays').toEqual([9, 9]);
    });
});
