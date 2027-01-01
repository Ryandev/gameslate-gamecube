import { describe, expect, it } from 'vitest';
import { openGcDisc } from '../../gamecube/disc.js';
import { readTpl } from '../../resident-evil-4/tools/tpl.js';
import { buildArea, buildMap, buildTextures, call, floor, ttydDisc, wall } from '../fixtures/fake-files.js';
import { readMapFile } from './map-file.js';
import { readItemNames } from './names.js';
import { readRel, textAt } from './rel.js';
import { callsFrom, putAway, roomScripts } from './scripts.js';

const numbers = (a: ArrayLike<number> | undefined): number[] => Array.from(a ?? [], n => Math.round(n * 100) / 100);

describe('a map file', () => {
    const map = readMapFile(
        buildMap({
            drawn: [{ name: 'house', at: [100, 0, 0], under: [{ name: 'front', strip: wall(0, 50, 0, 80, 10), colour: [9, 8, 7, 255], texture: 'brick', cull: 1 }] }],
            walked: [{ name: 'ground', strip: floor(-200, 200, 5, -30, 30) }],
            textures: ['grass', 'brick'],
        }),
    );

    it('TTYD-01: what is drawn apart from what is walked on, each shape under what it hangs from', () => {
        expect(map.drawn.map(j => [j.name, j.parent?.name, j.cull])).toEqual([['S', undefined, 3], ['house', 'S', 3], ['front', 'house', 1]]);
        expect(map.walked.map(j => j.name)).toEqual(['A', 'ground']);
        expect(map.textures).toEqual(['grass', 'brick']);
    });

    it('TTYD-01: its corners where the game puts them, moved with what it hangs from, in its colour and texture', () => {
        const part = map.drawn[2]?.parts()[0];
        expect(part?.count).toBe(2);
        expect(numbers(part?.places)).toEqual([100, 0, 10, 100, 80, 10, 150, 0, 10, 100, 80, 10, 150, 80, 10, 150, 0, 10]);
        expect(numbers(part?.colours).slice(0, 4)).toEqual([9, 8, 7, 255]);
        expect(part?.material.samplers.map(s => s.name)).toEqual(['brick']);
        expect(numbers(part?.uvs[0])).toEqual([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1]);
    });

    it('refuses a file that is not as long as it says', () => {
        expect(() => readMapFile(buildMap({ drawn: [], walked: [] }).subarray(0, 200))).toThrow(/200 bytes says/);
    });
});

describe('an area’s program', () => {
    const ITEM = 0x800aa400;
    const HIDE = 0x80038468;
    const SOLID = 0x80074664;
    const rel = readRel(
        buildArea({
            rooms: { aaa_00: 'first', aaa_01: 'second' },
            scripts: {
                first: [
                    [50, -30000000, { own: 'ways' }],
                    call(0x8007a50c),
                    call(HIDE, 1, 1, 'ship', 1),
                    call(HIDE, 1, 1, 'crane', 1),
                    call(HIDE, 1, 1, 'fog', 2),
                    [94, { own: 'child' }],
                    [30, -130000001],
                    call(HIDE, 1, 1, 'sometimes', 1),
                    [33],
                    [92, { own: 'bushes' }],
                ],
                child: [call(HIDE, 1, 0, 'crane', 1), call(SOLID, 'pier', 1, 0), call(SOLID, 'quay', 1, 1)],
                second: [call(ITEM, 'second room', 7)],
                shaken: [call(ITEM, 'from a bush', 8)],
            },
            tables: { bushes: ['shaken'] },
            exits: { ways: [['door', 'bbb_00']] },
        }),
    );
    const scripts = roomScripts(rel);

    it('TTYD-01: each room has its own script, the last one registered too', () => {
        const texts = (room: string): unknown[] => callsFrom(rel, scripts.get(room) ?? -1).filter(c => c.fn.at === ITEM).map(c => (typeof c.args[0] === 'object' ? textAt(rel, c.args[0].at) : undefined));
        expect([...scripts.keys()]).toEqual(['aaa_00', 'aaa_01']);
        expect(texts('aaa_01')).toEqual(['second room']);
        /* a bush's script is reached through the room's table of bushes */
        expect(texts('aaa_00')).toEqual(['from a bush']);
    });

    it('TTYD-06: says what each thing waits for, through the scripts it is started by, and nothing for what an ELSE does', () => {
        const [story, a, b] = [-170000000, -130000001, -130000002];
        const asks = readRel(
            buildArea({
                rooms: { aaa_00: 'first' },
                scripts: {
                    first: [
                        call(ITEM, 'always'),
                        [24, a, 1],
                        [29, story, 50],
                        call(ITEM, 'both'),
                        [33],
                        [94, { own: 'child' }],
                        [32],
                        call(ITEM, 'otherwise'),
                        [33],
                        [34, a],
                        [36, 1],
                        call(ITEM, 'one of many'),
                        [49],
                        [27, b, 1],
                        call(ITEM, 'another question'),
                        [33],
                        call(ITEM, 'after'),
                    ],
                    child: [[24, b, 1], call(ITEM, 'nested'), [33]],
                },
            }),
        );
        const one = { of: a, value: 1, orMore: false };
        const told = callsFrom(asks, roomScripts(asks).get('aaa_00') ?? -1).filter(c => c.fn.at === ITEM).map(c => [typeof c.args[0] === 'object' ? textAt(asks, c.args[0].at) : '', c.asked]);
        expect(told).toEqual([
            ['always', []],
            ['both', [one, { of: story, value: 50, orMore: true }]],
            ['otherwise', []],
            ['one of many', []],
            ['another question', []],
            ['after', []],
            ['nested', [one, { of: b, value: 1, orMore: false }]],
        ]);
    });

    it('TTYD-03: puts away what the room hides as it is entered, and not what it hides sometimes', () => {
        const away = putAway(rel, scripts.get('aaa_00') ?? -1);
        expect([...away.drawn]).toEqual(['ship']);
        expect([...away.walked]).toEqual(['pier']);
    });
});

describe('the small files', () => {
    it('a list of textures, each unpacked when asked for', () => {
        const [red, blue] = readTpl(buildTextures([0xf800, 0x001f]));
        expect([...(red?.().pixels.subarray(0, 4) ?? [])]).toEqual([255, 0, 0, 255]);
        expect(blue?.()).toMatchObject({ width: 4, height: 4 });
        expect([...(blue?.().pixels.subarray(60, 64) ?? [])]).toEqual([0, 0, 255, 255]);
        expect(() => readTpl(new Uint8Array(20))).toThrow(/version/);
    });

    it('TTYD-06: an item’s name is the disc’s own, less the marks that colour it', () => {
        const image = ttydDisc({}, { items: { 3: 'Odd Key', 125: '<col ff0000ff>Star Thing</col>' } });
        const names = readItemNames(openGcDisc(image), image);
        expect([names[0], names[3], names[125]]).toEqual(['', 'Odd Key', 'Star Thing']);
    });
});
