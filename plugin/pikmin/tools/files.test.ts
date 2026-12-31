import { describe, expect, it } from 'vitest';
import { writer } from '../../gamecube/fixtures/fake-disc.js';
import { buildGen, buildLoads, buildMod, FAKE_DAYS } from '../fixtures/fake-files.js';
import { readGen } from './gen.js';
import { readMod, SURFACE } from './mod.js';
import { FileReader } from './reader.js';
import { readDays, readLoads, readWaypoints } from './tables.js';

describe('what an area places', () => {
    it('PIKMIN-13: each thing with where it stands, its two spots added', () => {
        const { start, generators } = readGen(
            buildGen([
                { name: 'next', thing: { item: 'goal', colour: 2 }, at: [1, 2, 3], off: [10, 20, 30] },
                { thing: { pellet: 'uf07' }, at: [4, 5, 6] },
                { thing: { creature: 7, holds: 'un03' }, at: [0, 0, 0] },
                { thing: { boss: 3, carries: 29, colour: 2 }, at: [0, 0, 0] },
                { thing: { work: 'move stone', shape: 'x', to: [7, 8, 9], pushers: 15 }, at: [0, 0, 0] },
                { thing: { work: 'bridge', shape: 'bridge 4' }, at: [0, 0, 0] },
            ]),
        );
        expect(start).toEqual([1, 2, 3]);
        expect(generators.map(g => g.thing)).toEqual([
            { kind: 'item', item: 'goal', colour: 2 },
            { kind: 'pellet', pellet: 'uf07' },
            { kind: 'creature', type: 7, pellet: 'un03' },
            { kind: 'boss', boss: 3, colour: 2, carries: 29 },
            { kind: 'work', work: 'move stone', shape: 'x', to: [7, 8, 9], pushers: 15 },
            { kind: 'work', work: 'bridge', shape: 'bridge 4', to: undefined, pushers: 10 },
        ]);
        expect(generators[0]).toMatchObject({ name: 'next', at: [11, 22, 33] });
    });

    it('PIKMIN-13: a kind the game does not know is passed over, and one with none to make is no thing', () => {
        const { generators } = readGen(buildGen([{ thing: { unknown: 'zzzz' }, at: [0, 0, 0] }, { thing: { pellet: 'ust1' }, at: [0, 0, 0], count: 0 }, { thing: { pellet: 'ust2' }, at: [0, 0, 0] }]));
        expect(generators.map(g => g.thing)).toEqual([{ kind: 'other', id: 'zzzz' }, { kind: 'pellet', pellet: 'ust2' }]);
    });

    it('a file cut short fails loud', () => {
        const file = buildGen([{ thing: { pellet: 'ust1' }, at: [0, 0, 0] }]);
        expect(() => readGen(file.subarray(0, file.length - 8))).toThrow('runs off');
        expect(() => new FileReader(new Uint8Array(3)).u32()).toThrow('runs off');
    });
});

describe('the lists beside the levels', () => {
    it('PIKMIN-14: how many carry each thing, in the game’s own order', () => {
        const loads = [{ id: 'ust5', least: 20, most: 40 }, { id: 'un04', least: 30, most: 50 }];
        expect(readLoads(buildLoads(loads))).toEqual(loads);
    });

    it('PIKMIN-15: which days a file counts for; the challenge, which has the same numbers, adds none', () => {
        const days = readDays(writer().ascii(`${FAKE_DAYS}new_map\nid 0\ngenfile challenge.gen 0 9\n`).done());
        expect([...days]).toEqual([[0, [{ file: 'early.gen', first: 1, last: 3 }]], [1, []]]);
    });
});

describe('a level’s model', () => {
    it('PIKMIN-16: its triangles stand where the part they hang on puts them', () => {
        const model = readMod(buildMod({ moved: [1000, 5, 0] }));
        expect(model.triangles).toHaveLength(2);
        expect(model.triangles[0]?.v[0]).toMatchObject({ x: 900, y: 5, z: -100 });
        expect(model.texture(0).image).toMatchObject({ width: 4, height: 4 });
        expect([...model.texture(0).image.pixels.slice(0, 4)]).toEqual([255, 0, 0, 255]);
    });

    it('PIKMIN-17: what is walked on, and what it is made of', () => {
        const { collision } = readMod(buildMod({ squares: [{ from: [0, 0], to: [1, 1], y: 7, surface: SURFACE.WATER }, { from: [0, 0], to: [1, 1], y: 9, steep: true }] }));
        expect(collision.map(c => c.surface)).toEqual([SURFACE.WATER, SURFACE.WATER, 0, 0]);
        expect(collision[0]).toMatchObject({ a: { x: 0, y: 7, z: 0 }, up: 1 });
        expect(collision[2]?.up).toBeCloseTo(0.1);
    });

    it('the spots its paths join come after it', () => {
        expect(readWaypoints(readMod(buildMod({ paths: [[-1.5, 2], [30, -4]] })).trailer)).toEqual([[-1.5, 2], [30, -4]]);
    });
});
