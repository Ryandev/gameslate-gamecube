import { describe, expect, it } from 'vitest';
import { buildCodes, buildGrid, creature, item, loadsText, pellet, placesText, waterText, waysText } from '../fixtures/fake-files-2.js';
import { readGrid, readWater } from './collision.js';
import { readLoads, readPlaces, readWays } from './places.js';

const kindsOf = (...things: readonly string[]) => readPlaces(placesText(things.map(thing => ({ thing, at: [0, 0, 0] })))).map(p => p.thing);

describe('what an area places', () => {
    it('PIKTWO-17: each thing where it stands, its two spots added', () => {
        expect(readPlaces(placesText([{ thing: item('onyn', 1, 0), at: [10, 20, 30], off: [1, 2, 3] }]))).toEqual([{ thing: { kind: 'onion', which: 1, landed: false }, at: [11, 22, 33] }]);
    });

    it('PIKTWO-17: Onions, caves, gates, bridges, weights and clogs; plants with berries, mould and patches to clear', () => {
        expect(kindsOf(item('onyn', 4, 1), item('cave', 'a.txt', 'b.txt', '{f_03}'), item('gate', 500, 1), item('gate', 500, 0), item('dgat', 500), item('brdg', 2), item('dwfl', 30, 1, 0), item('dwfl', 1, 1, 1), item('barl', 0), item('plnt', 0))).toEqual([
            { kind: 'onion', which: 4, landed: true },
            { kind: 'cave', code: 'f_03' },
            { kind: 'gate', electric: false, black: true },
            { kind: 'gate', electric: false, black: false },
            { kind: 'gate', electric: true, black: false },
            { kind: 'bridge', shape: 2 },
            { kind: 'weight', pikmin: 30, seesaw: false },
            { kind: 'weight', pikmin: 1, seesaw: true },
            { kind: 'clog' },
            { kind: 'plant', berries: 'spicy' },
        ]);
        expect(kindsOf(item('plnt', 1), item('plnt', 2), item('rock'), item('weed', 50, 0), item('weed', 50, 1), item('ujam', 1))).toEqual([{ kind: 'plant', berries: 'bitter' }, { kind: 'plant', berries: 'either' }, { kind: 'mould' }, { kind: 'patch', of: 'pebbles' }, { kind: 'patch', of: 'grass' }]);
        expect(() => kindsOf(item('plnt', 3))).toThrow('none of 3');
    });

    it('PIKTWO-17: a treasure lying there, and one a creature has, in either of the words the disc tells creatures in', () => {
        expect(kindsOf(pellet(3, 142), pellet(4, 11), pellet(0, 5), creature(0x0305), creature(0x0402, '{0004}'), creature(0), '{piki} {0000} 1')).toEqual([
            { kind: 'treasure', list: 'treasure', index: 142 },
            { kind: 'treasure', list: 'kit', index: 11 },
            { kind: 'creature', foe: 7, holds: { list: 'treasure', index: 5 } },
            { kind: 'creature', foe: 7, holds: { list: 'kit', index: 2 } },
            { kind: 'creature', foe: 7 },
        ]);
        expect(() => kindsOf(creature(0x0305, '{0009}'))).toThrow('unknown');
    });

    it('PIKTWO-17: what is left after those a list counts is not there in the game; a list cut short is no list', () => {
        const one = { thing: item('barl', 0), at: [0, 0, 0] } as const;
        expect(readPlaces(placesText([one], [one, one]))).toHaveLength(1);
        expect(() => readPlaces(placesText([one, one]).slice(0, -2))).toThrow('brace');
        expect(() => readPlaces(placesText([one]).replace('\n1 #', '\n2 #'))).toThrow('holds 1');
    });

    it('PIKTWO-18: how many carry a thing, how many find room, how much of it is in the ground, and what it is worth', () => {
        expect(readLoads(loadsText([{ min: 5, max: 10 }, { min: 1, max: 3, depth: 20 }, { min: 101, max: 200, depth: 40 }, { min: 128, max: 128, pokos: 3000 }]))).toEqual([
            { least: 5, most: 10, pokos: 50, buried: 'no' },
            { least: 1, most: 3, pokos: 50, buried: 'partly' },
            { least: 101, most: 200, pokos: 50, buried: 'whole' },
            /* the game itself makes a thousand of this one */
            { least: 1000, most: 128, pokos: 3000, buried: 'no' },
        ]);
    });

    it('PIKTWO-19: the ways an area is carried along, however many each leads to', () => {
        expect(readWays(waysText([[10, 20], [30, -40, 0, 0, 0]]))).toEqual([[10, 0, 20], [30, 0, -40]]);
    });
});

describe('the ground', () => {
    it('PIKTWO-19: its triangles, with how much each looks up, and whether whoever steps on it slides off', () => {
        const made = [{ from: [0, 0], to: [10, 20], y: 5 }, { from: [0, 0], to: [1, 1], y: 0, up: 0.25, slip: 1 }, { from: [0, 0], to: [1, 1], y: 0, slip: 2 }] as const;
        const ground = readGrid(buildGrid(made), buildCodes(made));
        expect(ground.map(t => t.slips)).toEqual([false, false, false, false, true, true]);
        expect(() => readGrid(buildGrid(made), buildCodes(made.slice(1)))).toThrow('has a code');
        expect(ground.map(t => t.up)).toEqual([1, 1, 0.25, 0.25, 1, 1]);
        expect(ground[0]).toMatchObject({ a: { x: 0, y: 5, z: 0 }, b: { x: 0, y: 5, z: 20 }, c: { x: 10, y: 5, z: 20 } });
    });

    it('PIKTWO-19: its water, box by box', () => {
        expect(readWater(waterText([[[0, -50, 0], [10, 5, 20]]]))).toEqual([{ min: { x: 0, y: -50, z: 0 }, max: { x: 10, y: 5, z: 20 } }]);
        expect(readWater(waterText([]))).toEqual([]);
        expect(() => readWater('0 2 1 2 3 4 5 6')).toThrow('12 numbers');
    });
});
