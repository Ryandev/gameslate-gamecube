import { describe, expect, it } from 'vitest';
import {
    buildAreas, buildCollision, buildCollisionList, buildDas, buildFurniture, buildMessages, buildModel, buildParts, buildPeople, buildTextures, doorArea, itemArea, type FakeFloor,
} from '../fixtures/fake-room.js';
import { packYz2 } from '../fixtures/pack-yz2.js';
import { withRoomModule } from '../../testing/wasm.js';
import { findPart, openDas, readParts } from './archive.js';
import { readAreas, readFurniture } from './areas.js';
import { readCollision, stopsPlayer } from './collision.js';
import { readModel } from './model.js';
import { readMessages } from './names.js';
import { readPeople } from './people.js';
import { readTpl } from './tpl.js';
import { decodeTexture, GX_TF, imageBytes } from '../../gamecube/bti.js';
import { writer } from '../../gamecube/fixtures/fake-disc.js';

withRoomModule();

describe('an archive', () => {
    const body = buildParts([['SMD', Uint8Array.of(1, 2)], ['AEV', Uint8Array.of(3)], ['SMD', Uint8Array.of(4, 5, 6)]]);

    it('lists its parts, and finds the first or a later one of a tag', () => {
        const parts = readParts(body);
        expect(parts.map(p => p.tag)).toEqual(['SMD', 'AEV', 'SMD']);
        expect([...(findPart(parts, 'SMD') ?? [])]).toEqual([1, 2]);
        expect([...(findPart(parts, 'SMD', 1) ?? [])]).toEqual([4, 5, 6]);
        expect(findPart(parts, 'SAT')).toBeUndefined();
    });

    it('opens packed or as it is', () => {
        const packed = packYz2([...body].map(byte => ({ byte })), body.length);
        for (const file of [buildDas(body), buildDas(packed)]) expect(openDas(file).map(p => [p.tag, ...p.data])).toEqual([['SMD', 1, 2], ['AEV', 3], ['SMD', 4, 5, 6]]);
    });

    it('refuses a list that runs off its end', () => {
        expect(() => readParts(body.subarray(0, body.length - 4))).toThrow(/part 1/);
        expect(() => readParts(new Uint8Array(64))).toThrow(/0 parts/);
    });
});

describe('the collision', () => {
    const floor: FakeFloor = { points: [[0, 0, 0], [1, 0, 0], [0, 0, 1]] };
    const wall: FakeFloor = { kind: 'wall', points: [[0, 0, 0], [0, 5, 0], [0, 0, 1]], attributes: 0x00400000 };
    const slope: FakeFloor = { kind: 'slope', points: [[0, 0, 0], [1, 1, 0], [0, 0, 1]], attributes: 0x1 };

    it('says each triangle’s kind, corners and whom it stops', () => {
        const all = readCollision(buildCollision([wall, slope, floor]));
        expect(all.map(t => t.kind)).toEqual(['floor', 'slope', 'wall']);
        expect(all[2]?.points).toEqual(wall.points);
        expect(all.map(stopsPlayer)).toEqual([true, true, false]);
    });

    it('takes the first file of a list: the rest are pieces that move', () => {
        expect(readCollision(buildCollisionList([buildCollision([floor]), buildCollision([wall, wall])]))).toHaveLength(1);
    });
});

describe('the areas', () => {
    it('reads a door: where it is, where it leads and where it lets out', () => {
        expect(readAreas(buildAreas('AEV', [doorArea(0x20b, [100, -200], [7, 8, 9], 4)]))).toEqual([
            { kind: 'door', no: 4, at: [100, 0, -200], to: 0x20b, arrives: [7, 8, 9], lock: 2, keyFlag: 9 },
        ]);
    });

    it('reads an item: where it stands, what it is and both its flags', () => {
        const [item] = readAreas(buildAreas('ITA', [itemArea({ item: 0x57, stands: [1, 2, 3], no: 6, takenFlag: 0x21, roomFlag: 0x43, shotDown: true })]));
        expect(item).toMatchObject({ kind: 'item', no: 6, stands: [1, 2, 3], item: 0x57, count: 10, takenFlag: 0x21, roomFlag: 0x43, shotDown: true });
    });

    it('takes the middle of a four-sided area, on its floor, and leaves out what only a script uses', () => {
        const corners = [[0, 0], [10, 0], [10, 40], [0, 40]] as const;
        expect(readAreas(buildAreas('AEV', [{ kind: 8, corners, floor: 3 }, { kind: 5, corners }, { kind: 0x10, corners, floor: 3, no: 2 }]))).toEqual([
            { kind: 'typewriter', no: 0, at: [5, 3, 20] },
            { kind: 'ladder', no: 2, at: [5, 3, 20] },
        ]);
    });

    it('refuses another file and a count past its end', () => {
        const file = buildAreas('AEV', [doorArea(1, [0, 0], [0, 0, 0])]);
        expect(() => readAreas(file.subarray(0, 0x40))).toThrow(/1 areas/);
        expect(() => readAreas(new Uint8Array(32))).toThrow(/a list of areas/);
    });

    it('reads the furniture', () => {
        expect(readFurniture(buildFurniture([{ model: 26, no: 3, at: [4, 5, 6] }]))).toEqual([{ model: 26, no: 3, turn: [0, 1, 0], at: [4, 5, 6] }]);
    });
});

describe('a model', () => {
    const at = [[0, 0, 0], [8, 0, 0], [8, 0, 8], [0, 0, 8]] as const;
    const drawn = (op: number) => readModel(buildModel([{ texture: 1, op, corners: at.map(p => ({ at: p })) }], 2))[0]?.triangles.map(t => t.map(c => [c.x, c.z]));

    it('reads a square as two triangles, however it is drawn, at the model’s own scale', () => {
        expect(drawn(0x80)).toEqual([[[0, 0], [2, 0], [2, 2]], [[0, 0], [2, 2], [0, 2]]]);
        expect(drawn(0x98)).toEqual([[[0, 0], [2, 0], [2, 2]], [[2, 2], [2, 0], [0, 2]]]);
        expect(drawn(0x90)).toEqual([[[0, 0], [2, 0], [2, 2]]]);
        expect(() => drawn(0xa8)).toThrow(/command 0xa8/);
    });

    it('takes a corner’s alpha only where the model says its corners fade', () => {
        const alphas = (alpha?: number) => readModel(buildModel([{ texture: 0, corners: at.slice(0, 3).map(p => ({ at: p, ...(alpha === undefined ? {} : { alpha }) })) }]))[0]?.triangles[0]?.map(c => c.a);
        expect(alphas(40)).toEqual([40, 40, 40]);
        /* the colours are there, their alpha 0, and mean nothing */
        expect(alphas()).toEqual([255, 255, 255]);
    });

    it('says which texture each part takes, and which its clearness is from', () => {
        const corners = [{ at: at[0], uv: [0.5, 2] as const }, { at: at[1] }, { at: at[2] }];
        const parts = readModel(buildModel([{ texture: 3, corners }, { texture: 4, alphaTexture: 7, corners }]));
        expect(parts.map(p => [p.texture, p.alphaTexture])).toEqual([[3, undefined], [4, 7]]);
        expect(parts[1]?.triangles[0]?.[0]).toMatchObject({ u: 0.5, v: 2 });
    });
});

it('reads a list of textures, each when it is asked for', () => {
    const list = readTpl(buildTextures([[1, 2, 3, 4], [50, 60, 70, 255]]));
    const image = list[1]?.();
    expect([image?.width, image?.height, ...(image?.pixels.subarray(0, 4) ?? [])]).toEqual([4, 4, 50, 60, 70, 255]);
    expect(() => readTpl(new Uint8Array(32))).toThrow(/version/);
});

it('REFOUR-06: reads names in the game’s letters, and leaves out its commands', () => {
    /* "Red9", then "(S) 1" with a colour command before it, then an apostrophe */
    const [a, b, c] = readMessages(buildMessages([[0xb8, 0xc5, 0xc4, 0x8c], [0x06, 0x98, 0xb9, 0x99, 0x80, 0x84], [0xa7, 0x123, 0xd3]]));
    expect([a, b, c]).toEqual(['Red9', '(S) 1', 'A’s']);
});

it('REFOUR-07, REFOUR-28: reads who is in a list, by their number there, and whom a script sets later', () => {
    const people = [{ kind: 0x18, room: 0x10e, at: [-500, 20, 900] as const }, { kind: 0x12, room: 0x10e, at: [0, 0, 0] as const }, { kind: 0x15, type: 4, carries: 0x10000000, begins: 0x35, manner: 3, room: 0x200, at: [0, 0, 0] as const, unused: true }, { kind: 0, room: 0, at: [0, 0, 0] as const }];
    expect(readPeople(buildPeople(people))).toEqual([
        { entry: 0, isSet: true, kind: 0x18, type: 0, carries: 0, begins: 0, manner: 0, room: 0x10e, at: [-500, 20, 900] },
        { entry: 1, isSet: true, kind: 0x12, type: 0, carries: 0, begins: 0, manner: 0, room: 0x10e, at: [0, 0, 0] },
        { entry: 2, isSet: false, kind: 0x15, type: 4, carries: 0x10000000, begins: 0x35, manner: 3, room: 0x200, at: [0, 0, 0] },
    ]);
});

it.each([['4-bit greys', GX_TF.I4], ['compressed', GX_TF.CMPR]])('REFOUR-02: a texture of %s is what the plugin’s own decoder makes of it', (_, format) => {
    /* 24 x 12: its last row of tiles is half used; the bytes are any, so blocks of both kinds come */
    const [width, height, dataAt] = [24, 12, 0x40];
    const image = Uint8Array.from({ length: imageBytes(format, width, height) }, (_, i) => (i * 151 + (i >> 3) * 67) & 0xff);
    const list = writer().u32(0x0020af30).u32(1).u32(12).u32(20).u32(0).u16(height).u16(width).u32(format).u32(dataAt).pad(dataAt).raw(image).done();
    const header = { format, width, height, imageOffset: dataAt, paletteCount: 0, paletteFormat: 0, paletteOffset: 0 };
    const made = readTpl(list)[0]?.();
    expect(made).toEqual(decodeTexture(list, 0, header));
    expect(new Set(made?.pixels).size).toBeGreaterThan(10);
});
