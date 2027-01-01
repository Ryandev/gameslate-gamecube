import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildArea, call, wall, type FakeCommand } from '../fixtures/fake-files.js';
import { state } from '../fixtures/fake-state.js';
import { flagSet } from '../flags.js';
import { KEY_LIES, KEYED_DOORS, whereKeyLies } from '../guide/locked-doors.js';
import { ROOM_THINGS } from '../guide/room-things.js';
import { KEY_ITEMS } from '../items.js';
import { ttydPack } from '../pack.js';
import { areaOf, ROOMS } from '../rooms.js';
import { toMap } from '../units.js';
import type { Joint } from './map-file.js';
import { lockPins, PUTS_LOCK } from './lock-pins.js';
import { readRel } from './rel.js';
import { roomThings } from './room-things.js';
import { plainPlace, roomScripts } from './scripts.js';

const flag = (no: number): number => -130000000 + no;
const fraction = (n: number): number => -230000000 + Math.round(n * 1024);
const SWITCH = 0x8006b488;
const SPRING = 0x8006a020;
const CHEST = 0x80067a4c;
const BIG_BLOCK = 0x80069638;
const SIDEWAYS = 0x2000;

const shapeAt = (name: string, hit: number): Joint => ({
    name, hit, parent: undefined, matrix: [], blend: 0, cull: 3, mode: 0,
    parts: () => [{ material: { name, colour: [255, 255, 255, 255], cornerColours: false, blend: 0, samplers: [], alpha: 255, combine: 0 }, count: 1, places: Float32Array.from(wall(10, 30, 0, 50, 20).slice(0, 3).flat()), colours: new Uint8Array(12), uvs: [] }],
});
const roomOf = (room: string, script: readonly FakeCommand[], walked: readonly Joint[] = []) => {
    const rel = readRel(buildArea({ rooms: { [room]: 'enter' }, scripts: { enter: script, check: [], open: [] } }));
    return { room, rel, script: roomScripts(rel).get(room) ?? 0, file: new Map(), drawn: walked, walked, pins: [] };
};
const lock = (name: string, key: number, no: number, at: readonly number[] = [590, 10, 0]): FakeCommand => call(PUTS_LOCK, name, key, ...at, 90, { own: 'check' }, { own: 'open' }, no);

describe('the doors that take a key', () => {
    it('TTYD-56: a padlock is marked where it hangs, says its key, and is gone by its own flag', () => {
        const [pin, ...more] = lockPins(roomOf('gon_04', [lock('lock', 13, flag(1488)), lock('lock', 13, flag(1488))]));
        expect(more).toEqual([]);
        expect(pin).toMatchObject({ label: 'Locked door', context: 'A key opens it. It is somewhere in this area.', category: 'locks', tint: 'yellow', spoilerFree: true, collectedBy: flagSet(1488) });
        expect(pin?.world.map(Math.round)).toEqual(toMap('gon_04', [590, 10, 0]).map(Math.round));
        /* its card says so from the first, and doesn't ask to be opened */
        expect(pin?.contextRevealWhen && evaluate(pin.contextRevealWhen, state(0))).toBe('met');
    });

    it('TTYD-56: a door is marked in the color of its key', () => {
        const pins = lockPins(roomOf('mri_03', [lock('mobj_lock00', 16, flag(2832)), lock('mobj_lock01', -30000000, flag(2834))]));
        expect(pins.map(p => [p.tint, p.context])).toEqual([['red', 'A key as red as the door opens it. It is somewhere in this area.'], ['blue', 'A key as blue as the door opens it. It is somewhere in this area.']]);
    });

    it('TTYD-56: a lock says its key is in this area only where it is', () => {
        const [shop] = lockPins(roomOf('usu_01', [lock('usu_00_lock', 21, flag(1926))]));
        expect(areaOf('usu_01')).not.toBe(areaOf(KEY_LIES[21] ?? ''));
        expect(shop?.context).toBe('A key opens it. It isn’t in this town: look along the way out of it.');
        for (const [key, room] of Object.entries(KEY_LIES)) {
            expect(whereKeyLies(room, Number(key))).toBe('It is somewhere in this area.');
            /* a lock of another area has words of its own, or stops the build */
            if (key === '21') continue;
            expect(() => whereKeyLies(areaOf(room) === 'Palace of Shadow' ? 'gor_00' : 'las_00', Number(key))).toThrow('not where its lock');
        }
    });

    it('TTYD-56: a lift the princess rides before him has no mark until Mario himself is there', () => {
        const pins = lockPins(roomOf('aji_01', [], ['A_ekagi1', 'A_kagi1', 'A_ekagi4'].map(name => shapeAt(name, 0))));
        expect(pins).toHaveLength(3);
        for (const { hiddenWhen } of pins) expect([0, 168, 264, 360, 361].map(n => hiddenWhen && evaluate(hiddenWhen, state(n)))).toEqual(['met', 'met', 'met', 'met', 'unmet']);
    });

    it('TTYD-56: a lock whose place is written with fractions is found, and one with no known key stops the build', () => {
        expect(plainPlace([fraction(-262.5), fraction(10), fraction(-250)], 0)).toEqual([-262.5, 10, -250]);
        expect(plainPlace([flag(3), 0, 0], 0)).toBeUndefined();
        expect(() => lockPins(roomOf('gon_04', [lock('lock', 999, flag(1))]))).toThrow('nothing is known of');
    });

    it('TTYD-56: a door without a padlock is open from its own step', () => {
        const eki = KEYED_DOORS.find(d => d.room === 'eki_00');
        const [pin] = lockPins(roomOf('eki_00', [], [shapeAt('a_suitti', 0)]));
        expect(pin).toMatchObject({ label: eki?.label, context: eki?.how });
        expect([320, 321].map(n => pin?.collectedBy && evaluate(pin.collectedBy, state(n)))).toEqual(['unmet', 'met']);
        /* a key's own name would keep the whole text back until he has it */
        expect(KEYED_DOORS.filter(d => KEY_ITEMS.some(k => d.how.includes(k.name)))).toEqual([]);
        expect(KEYED_DOORS.filter(d => !ROOMS.some(r => r.id === d.room))).toEqual([]);
    });
});

describe('what the chat knows of the room', () => {
    it('TTYD-59: says each thing to use, where it is and whether it was used', () => {
        const things = roomThings(roomOf('gon_04', [
            call(SWITCH, 'sw', 0, 100, 0, 20, { own: 'open' }, flag(70)),
            call(SPRING, 'sp', 0, 200, 0, 20),
            call(BIG_BLOCK, 'bl', 300, 0, 20, 0, flag(71), 'MOBJ_Lv2BigBlock'),
            lock('lock', 13, flag(1488)),
        ], [shapeAt('gap', SIDEWAYS), shapeAt('wall', 1)]));
        expect(things.map(t => [t.kind, t.usedWhen])).toEqual([['blue-switch', flagSet(70)], ['spring', undefined], ['stone-block', flagSet(71)], ['locked-door', flagSet(1488)], ['slit', undefined]]);
        expect(things[0]?.world).toEqual(toMap('gon_04', [100, 0, 20]).map(n => Math.round(n * 10) / 10));
        expect(ttydPack.catalogue.roomThings?.map(k => k.id)).toEqual(ROOM_THINGS.map(k => k.id));
    });

    it('TTYD-59: says nothing of a chest of the pit, which is on one floor of many', () => {
        const chest = call(CHEST, 'c', 0, 0, 0, 0, 0, 0, flag(60));
        expect(roomThings(roomOf('jon_00', [chest]))).toEqual([]);
        expect(roomThings(roomOf('gon_04', [chest]))).toHaveLength(1);
    });
});
