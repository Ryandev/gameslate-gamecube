import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { withMetroidModule } from '../../testing/wasm.js';
import type { RoomFile, RoomFormat } from './room-file.js';
import { CORNER_VALUES, readRoomModel } from './room-model.js';

/* A room made by hand: one material, whose surface texture is placed by its first coordinates. */

const FORMAT: RoomFormat = { groupBytes: 4, afterModel: 0, collision: { materialBytes: 4, hasExtraList: false, holds: () => true, isFlipped: () => false } };
const TEXTURE = 0x1234;
/* position by two bytes, and the first coordinates by two bytes */
const PLACE_AND_COORDINATES = 3 | (3 << 8);
/* a stage that is a texture and nothing else, as the game's words have it */
const STAGE_ALONE = 15 | (12 << 5) | (8 << 10) | (15 << 15);
/* coordinates 0 made of the vertex's first (source 4) */
const FIRST_COORDINATES = 4 << 4;
const LIST_AT = 64;
const TRIANGLES = 0x90;
const STRIP = 0x98;
const FAN = 0xa0;

const words = (...values: number[]): Bytes => {
    const v = new DataView(new ArrayBuffer(values.length * 4));
    values.forEach((n, i) => v.setUint32(i * 4, n));
    return new Bytes(new Uint8Array(v.buffer));
};
const floats = (...values: number[]): Bytes => {
    const v = new DataView(new ArrayBuffer(values.length * 4));
    values.forEach((n, i) => v.setFloat32(i * 4, n));
    return new Bytes(new Uint8Array(v.buffer));
};

const material = [0, 1, 0, PLACE_AND_COORDINATES, 0, 0, 0, 1, STAGE_ALONE, 0, 0, 0, 0, 0, 1, FIRST_COORDINATES];
const MATERIALS = words(1, TEXTURE, 1, material.length * 4, ...material);

/** Lists of corners, each corner its place's number and its coordinates' the same. */
function surface(...lists: readonly (readonly [command: number, corners: readonly number[]])[]): Bytes {
    const list = lists.flatMap(([command, corners]) => [command, 0, corners.length, ...corners.flatMap(c => [0, c, 0, c])]);
    const out = new Uint8Array(LIST_AT + list.length);
    new DataView(out.buffer).setUint32(16, list.length);
    out.set(list, LIST_AT);
    return new Bytes(out);
}

/* a square's corners the way round that faces the sky, and a fifth beside them */
const PLACES = floats(0, 0, 5, 1, 0, 5, 1, 1, 5, 0, 1, 5, 2, 0.5, 6);
const COORDINATES = floats(0, 0, 10, 0, 10, 10, 0, 10, 20, 5);

const roomOf = (...surfaces: Bytes[]): RoomFile => {
    const none = words(0);
    const sections = [MATERIALS, none, PLACES, none, none, COORDINATES, none, words(surfaces.length), ...surfaces];
    return { format: FORMAT, models: 1, collision: 0, lamps: 0, section: i => sections[i] ?? expect.unreachable(`there is no section ${i}`) };
};

describe("a room's shapes", () => {
    withMetroidModule();

    /** Each triangle as its corners' x and y. */
    const drawn = (...surfaces: Bytes[]): number[][][] => {
        const { corners, of } = readRoomModel(roomOf(...surfaces));
        return Array.from(of, (_, t) => [0, 1, 2].map(k => [...corners.subarray((t * 3 + k) * CORNER_VALUES, (t * 3 + k) * CORNER_VALUES + 2)]));
    };

    it('PRIME-18, ECHOES-18: a corner has its place, its height and its texture’s coordinates; no light and no glow here', () => {
        const { corners, materials } = readRoomModel(roomOf(surface([TRIANGLES, [0, 1, 2]])));
        expect([...corners.subarray(CORNER_VALUES, 2 * CORNER_VALUES)]).toEqual([1, 0, 5, 0, 0, 10, 0, 0, 0]);
        expect(materials[0]).toMatchObject({ look: 'solid', surface: { texture: TEXTURE, coordinates: 0 } });
    });

    it('PRIME-18, ECHOES-18: what faces down is left out, so a ceiling hides no floor', () => {
        expect(drawn(surface([TRIANGLES, [0, 2, 1]]))).toEqual([]);
        expect(drawn(surface([TRIANGLES, [0, 2, 1, 0, 1, 2]]))).toHaveLength(1);
    });

    it('a strip turns every other triangle, a fan goes round its first corner, and lists and surfaces follow each other', () => {
        const [a, b, c, d, e] = [[0, 0], [1, 0], [1, 1], [0, 1], [2, 0.5]];
        expect(drawn(surface([STRIP, [0, 1, 3, 2]]))).toEqual([[a, b, d], [b, c, d]].map(t => t.map(p => p ?? [])));
        expect(drawn(surface([FAN, [0, 1, 2, 3]]))).toEqual([[a, b, c], [a, c, d]]);
        expect(drawn(surface([TRIANGLES, [0, 1, 2]], [TRIANGLES, [1, 4, 2]]), surface([TRIANGLES, [0, 2, 3]]))).toEqual([[a, b, c], [b, e, c], [a, c, d]]);
    });

    it('refuses a list it doesn’t know, and one that runs off its surface', () => {
        expect(() => drawn(surface([TRIANGLES, [0, 1, 2]]), surface([0xb0, [0, 1]]))).toThrow(/surface 1 draws with a list/);
        const short = surface([TRIANGLES, [0, 1, 2]]);
        new DataView(short.data.buffer).setUint8(LIST_AT + 2, 9);
        expect(() => drawn(short)).toThrow(/surface 0 draws with a list/);
    });
});
