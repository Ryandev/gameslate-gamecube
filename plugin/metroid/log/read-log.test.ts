import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { Pak } from '../pak.js';
import { filesIn, findIds, joinLog, modelOfLook, parseSavedScans, placesOf, plainText, readWorldLog, textOf, wanted, type LogScan, type ScannedRoom } from './read-log.js';

const bytesOf = (...list: (number | string)[]): Bytes =>
    new Bytes(
        new Uint8Array(
            list.flatMap(n => {
                if (typeof n === 'string') return [...n].map(c => c.charCodeAt(0)).concat(0);
                return [n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
            }),
        ),
    );
const [CHARACTER, MODEL, SKIN, TEXT] = [0xaa000001, 0xbb000002, 0xcc000003, 0xdd000004];
const [BEAST, LORE] = [0xf0000010, 0x00000020];

const files: Readonly<Record<string, Readonly<Record<number, Bytes>>>> = {
    /* a look is a number, a version in two bytes, a name, then its model and skin; the first is look 7's */
    ANCS: { [CHARACTER]: new Bytes(new Uint8Array([...bytesOf(7).data, 0, 1, ...bytesOf('first', 0xbb000009, SKIN).data, ...bytesOf(3).data, 0, 1, ...bytesOf('asked', MODEL, SKIN).data])) },
    CMDL: { [MODEL]: bytesOf(0), 0xbb000009: bytesOf(0) },
    CSKR: { [SKIN]: bytesOf(0) },
    STRG: { [TEXT]: bytesOf(0x1234) },
    SCAN: { [BEAST]: bytesOf(1, TEXT, 2), [LORE]: bytesOf(5) },
};
const pak: Pak = {
    ids: kind => Object.keys(files[kind] ?? {}).map(Number),
    named: () => expect.unreachable('nothing goes by a name'),
    inModule: () => expect.unreachable('nothing is drawn'),
    read: (kind, id) => files[kind]?.[id] ?? expect.unreachable(`no ${kind} ${id}`),
    open: () => expect.unreachable('nothing is read in part'),
};
const scan = (id: number, place: number, name?: string): LogScan => ({ id, place, group: 'creatures', ...(name ? { name } : {}) });

describe('PRIME-28, ECHOES-28: the log book as the disc has it', () => {
    it('finds an id wherever it stands, the last four bytes too', () => {
        const list = new Bytes(new Uint8Array([9, ...bytesOf(BEAST).data, 0xf0, 0x00, ...bytesOf(LORE).data]));
        expect(findIds(list, wanted([BEAST, LORE]))).toEqual([{ id: BEAST, at: 1 }, { id: LORE, at: 7 }]);
        expect(findIds(bytesOf(BEAST + 1), wanted([BEAST]))).toEqual([]);
        expect(findIds(new Bytes(new Uint8Array([0xf0])), wanted([BEAST]))).toEqual([]);
    });

    it('gives each scan once its place, by its id without a sign', () => {
        expect([...placesOf([BEAST, LORE, 0x7fffffff, LORE])]).toEqual([[LORE, 0], [0x7fffffff, 1], [BEAST, 2]]);
    });

    it('reads a world’s scans past its other lists', () => {
        const saved = bytesOf(0, 0, 0, /* cinematics */ 1, 11, /* relays */ 2, 21, 22, /* layers, two words each */ 1, 31, 32, /* doors */ 0, /* scans */ 2, BEAST, 3, LORE, 2);
        expect(parseSavedScans(saved)).toEqual([{ id: BEAST, kind: 3 }, { id: LORE, kind: 2 }]);
    });

    it('takes the look that was asked for, not the file’s first', () => {
        expect(modelOfLook(filesIn(pak), { file: CHARACTER, character: 3 })).toBe(MODEL);
        expect(modelOfLook(filesIn(pak), { file: MODEL })).toBe(MODEL);
        expect(() => modelOfLook(filesIn(pak), { file: CHARACTER, character: 5 })).toThrow('no look 5');
    });

    it('finds a scan’s text, and says which has none', () => {
        expect(textOf(filesIn(pak), BEAST).readUInt32BE(0)).toBe(0x1234);
        expect(() => textOf(filesIn(pak), LORE)).toThrow('has no text');
    });

    it('leaves out the marks in a text', () => expect(plainText('&just=center;Age of\n &push;Anxiety&pop; ')).toBe('Age of Anxiety'));

    const scans = new Map([[BEAST, scan(BEAST, 1, 'Ing 1')]]);
    const thing = (...words: number[]) => ({ id: 2 << 26, at: () => [1, 2, 3] as const, stands: () => expect.unreachable('nothing here is drawn'), properties: [bytesOf(...words)], health: () => 30 });
    const room = (things: ScannedRoom['things'], switches: ScannedRoom['switches'] = []): ScannedRoom => ({ key: 7, startsOn: layer => layer === 2, things, switches });
    const world = (switches: ScannedRoom['switches'] = []) => readWorldLog('ruins', filesIn(pak), { scans, rooms: [room([thing(1)]), room([thing(BEAST, CHARACTER, 3), thing(MODEL, BEAST)], switches)], titleOf: () => 'Ing' });

    it('knows the room of each thing she scans, its health and its looks, a character before a model', () => {
        const [entry] = joinLog(scans, [world()]);
        expect(entry).toMatchObject({ title: 'Ing', key: 'Ing 1', place: 1 });
        expect(entry?.places.map(p => [p.world, p.room, p.health, p.look])).toEqual([
            ['ruins', 1, 30, { file: CHARACTER, character: 3 }],
            ['ruins', 1, 30, { file: MODEL }],
        ]);
    });

    it('PRIME-29, ECHOES-29: says what is taken away for good', () => {
        expect(joinLog(scans, [world()])[0]?.goes).toBe(false);
        expect(joinLog(scans, [world([{ room: 7, layer: 2, on: false }])])[0]?.goes).toBe(true);
        /* by a switch in another world */
        const far = readWorldLog('snow', filesIn(pak), { scans, rooms: [room([], [{ room: 7, layer: 2, on: false }])], titleOf: () => 'Ing' });
        expect(joinLog(scans, [world(), far])[0]?.goes).toBe(true);
    });

    it('fails on a scan nothing in any room has', () => {
        expect(() => joinLog(new Map([...scans, [LORE, scan(LORE, 0)]]), [world()])).toThrow('nothing is scanned as 0x20');
    });
});
