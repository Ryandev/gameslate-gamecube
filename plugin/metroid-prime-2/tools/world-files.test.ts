import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { SHOWN } from '../../metroid/room-map.js';
import { findMapStation, readPickups, readTeleporters, readStanding } from './script.js';
import { drawnByStation, firstString, isPlace, parseMlvl, parseSavedRelays, type RoomMap } from './world-files.js';
import { withMetroidModule } from '../../testing/wasm.js';

withMetroidModule();

/* the disc's files, made up here byte by byte: nothing of the game's */
const u16 = (n: number): number[] => [(n >> 8) & 0xff, n & 0xff];
const u32 = (...list: number[]): number[] => list.flatMap(n => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
const f32 = (...list: number[]): number[] => list.flatMap(n => [...new Uint8Array(new Float32Array([n]).buffer)].reverse());
const ascii = (s: string): number[] => [...s].map(c => c.charCodeAt(0));
const bytes = (list: readonly number[]) => new Bytes(new Uint8Array(list));
const padded = (list: readonly number[], to = 32): number[] => [...list, ...Array.from({ length: (to - (list.length % to)) % to }, () => 0)];

describe('a string table', () => {
    const words = (s: string) => [...ascii(s).flatMap(u16), 0, 0];

    it('gives its first string, in either version', () => {
        const strings = [...u32(8, 14), ...words('Aa'), ...words('B')];
        expect(firstString(bytes([...u32(0x87654321, 0, 1, 2), ...ascii('ENGL'), ...u32(0), ...u32(strings.length), ...strings]))).toBe('Aa');
        /* version 1: a size a language, and the strings' own names before them */
        expect(firstString(bytes([...u32(0x87654321, 1, 1, 2), ...ascii('ENGL'), ...u32(0, strings.length), ...u32(0, 5), 1, 2, 3, 4, 5, ...strings]))).toBe('Aa');
    });

    it('refuses a version it has not seen', () => expect(() => firstString(bytes(u32(0x87654321, 2, 0, 0, 0, 0)))).toThrow(/version 2/));
});

describe('a world', () => {
    const room = (nameId: number, areaId: number, name: string) => [
        ...u32(nameId), ...f32(1, 0, 0, 10, 0, 1, 0, 20, 0, 0, 1, 30), ...f32(0, 0, 0, 1, 1, 1), ...u32(areaId, 99),
        /* attached rooms, dependencies, their offsets */
        ...u32(1), ...u16(1), ...u32(1, 5, 5), ...u32(0), ...u32(1, 0),
        /* a dock with one connection and one corner */
        ...u32(1, 1, 1, 0, 1), ...f32(1, 2, 3),
        ...u32(1), ...ascii('Code\0'), ...u32(1, 0), ...ascii(`${name}\0`),
    ];
    const world = (version: number) => bytes([...u32(0xdeafbabe, version, 11, 12, 0, 13, 0), ...u32(2), ...room(21, 31, 'one'), ...room(22, 32, 'two'), ...u32(77, 0), ...ascii('music\0'), ...u32(2, 40, 0, 0b101, 40, 1 << 3, 0)]);

    it('gives its rooms in order, both names, its save and its maps', () => {
        expect(parseMlvl(world(23))).toMatchObject({ nameId: 11, darkNameId: 12, saveId: 13, mapId: 77, rooms: [{ nameId: 21, areaId: 31 }, { nameId: 22, areaId: 32 }] });
        expect(parseMlvl(world(23)).rooms[0]?.transform[1]).toEqual([0, 1, 0, 20]);
        expect(parseMlvl(world(23)).rooms[0]?.docks).toEqual([{ to: [{ room: 1, dock: 0 }], at: [1, 2, 3] }]);
    });
    it('says which layers of a room’s script are on as a game begins', () => {
        const on = parseMlvl(world(23)).rooms.map(r => Array.from({ length: 40 }, (_, i) => i).filter(i => r.startsOn(i)));
        expect(on).toEqual([[0, 2], [35]]);
    });
    it("refuses the first game's", () => expect(() => parseMlvl(world(17))).toThrow(/version 17/));
    it('gives the relays a save keeps, past the cinematics', () => expect(parseSavedRelays(bytes(u32(0xc001d00d, 5, 9, 1, 8, 2, 0x10, 0x20)))).toEqual([0x10, 0x20]));

    it.each([
        ['a room', 'A', SHOWN.byStation, 0, true],
        ['one its map never shows, with a door', 'A', SHOWN.never, 1, true],
        ["a cutscene's copy", 'A', SHOWN.never, 0, false],
        ['one without a name', undefined, SHOWN.byStation, 1, false],
    ])('%s is a place or not', (_, name, visibility, doors, expected) => {
        const map: RoomMap = { dark: false, visibility, lift: 0, surfaces: [], objects: Array.from({ length: doors }, () => ({ kind: 'door', opens: 'any', at: [0, 0, 0] })) };
        expect(isPlace(name, map)).toBe(expected);
    });
});

describe('ECHOES-02: a used Map Station', () => {
    it.each([
        [false, SHOWN.byStation, true],
        [true, SHOWN.byStation, false],
        [false, SHOWN.byVisit, false],
        [false, SHOWN.never, false],
    ])('draws a room (dark: %s, shown by rule %s): %s', (dark, visibility, drawn) => expect(drawnByStation({ dark, visibility })).toBe(drawn));
});

describe("a room's script", () => {
    const property = (id: number, value: readonly number[]) => [...u32(id), ...u16(value.length), ...value];
    const props = (...list: number[][]) => [...u16(list.length), ...list.flat()];
    const link = (message: string, target: number) => [...ascii('ZERO'), ...ascii(message), ...u32(target)];
    const object = (kind: string, id: number, links: number[][], properties: number[]) => {
        const body = [...u32(id), ...u16(links.length), ...links.flat(), ...u32(0xffffffff), ...u16(properties.length), ...properties];
        return [...ascii(kind), ...u16(body.length), ...body];
    };
    const layer = (...objects: number[][]) => [...ascii('SCLY'), 0, 0, 0, 0, 1, 0, ...u32(objects.length), ...objects.flat()];
    const editor = (...at: number[]) => property(0x255a4580, props(property(0x494e414d, ascii('x\0')), property(0x5846524d, f32(...at, 0, 0, 0, 1, 1, 1))));
    const pickup = (id: number, item: number, ...more: number[][]) => object('PCKP', id, [], props(editor(1, 2, 3), property(0xa02ef0c4, u32(item)), ...more));

    const first = layer(
        pickup(0x30010, 42),
        pickup(0x30011, 44, property(0x28c71b54, u32(5)), property(0xc27ffa8f, u32(0xabc))),
        object('MRLY', 0x30020, [link('DCTV', 0x30010), link('ACTV', 0x30011)], props()),
        object('TEL1', 0x30030, [], props(property(0x31ec14bc, u32(0xabc)), property(0xe0c17804, u32(0xdef)))),
    );
    /* the pickup's relay on another layer names it by the room and object alone */
    const second = layer(object('MRLY', 0x4030021, [link('DCTV', 0x4030011)], props()), object('MRLY', 0x4030022, [link('DCTV', 0x4030012)], props()));
    /* what the second makes once its fight is won */
    const made = [...ascii('SCGN'), 1, 1, ...u32(1), ...pickup(0x4030012, 18)];

    /* a piece's place, whether it is there at the start, its model and what stops her */
    const placed = (id: number, { active = 1, collision = 8, kind = 'PLAT' } = {}) =>
        object(kind, id, [], props(property(0x255a4580, props(property(0x5846524d, f32(1, 2, 3, 0, 0, 90, 1, 1, 2)), property(0x41435456, [active]))), property(0xc27ffa8f, u32(7)), property(0x0fc966dc, u32(collision))));
    /* a section of shapes in a block of its own, then every script in one, plain or as an LZO chunk of plain bytes */
    const roomOf = (packed: boolean, layers = { first, second }) => {
        const shapes = padded([9, 9, 9]);
        const scripts = [...layers.first, ...layers.second, ...made];
        const stored = [...u16(0x10000 - scripts.length), ...scripts];
        /* a packed block ends where its lines end */
        const block = packed ? [...Array.from({ length: padded(stored).length - stored.length }, () => 0), ...stored] : padded(scripts);
        const header = new Array<number>(128).fill(0);
        const put = (at: number, n: number) => header.splice(at, 4, ...u32(n));
        put(0, 0xdeadbeef);
        put(60, 2);
        put(64, 4);
        put(72, 1);
        put(76, 3);
        put(112, 2);
        const file = new Uint8Array([
            ...header,
            ...padded(u32(3, layers.first.length, layers.second.length, made.length)),
            ...padded([...u32(64, 3, 0, 1), ...u32(4096, scripts.length, packed ? stored.length : 0, 3)]),
            ...shapes,
            ...block,
        ]);
        return { size: file.length, read: (at: number, n: number) => file.slice(at, at + n) };
    };

    it.each([
        ['plain', false],
        ['packed', true],
    ])('gives each pickup its place, item, room for it and relay (%s)', (_, packed) => {
        expect(readPickups(roomOf(packed))).toEqual([
            { id: 0x30010, at: [1, 2, 3], item: 42, capacity: 1, model: undefined, relays: [0x30020] },
            { id: 0x30011, at: [1, 2, 3], item: 44, capacity: 5, model: 0xabc, relays: [0x4030021] },
            { id: 0x4030012, at: [1, 2, 3], item: 18, capacity: 1, model: undefined, relays: [0x4030022] },
        ]);
        expect(readTeleporters(roomOf(packed))).toEqual([{ world: 0xabc, area: 0xdef }]);
    });

    it('ECHOES-25: has its Map Station where the script has what gives the map', () => {
        const special = (id: number, does: number, ...at: number[]) => object('SPFN', id, [], props(editor(...at), property(0x95f8d644, u32(does))));
        const station = layer(special(0x30040, 5, 9, 9, 9), special(0x30041, 6, 1, 2, 3));
        expect(findMapStation(roomOf(false, { first: station, second }))).toEqual([1, 2, 3]);
        expect(findMapStation(roomOf(false))).toBeUndefined();
    });

    it('ECHOES-20: gives the things that stand for good: there at the start, on a layer that is on, and never taken out', () => {
        const first = layer(
            placed(0x30001),
            placed(0x30002, { active: 0 }),
            placed(0x30003),
            placed(0x30004, { kind: 'ACTR', collision: 0xffffffff }),
            object('SRLY', 0x30005, [link('ACTV', 0x30001)], props()),
        );
        /* what takes one out names it without its layer */
        const second = layer(placed(0x4030006), object('SRLY', 0x4030007, [link('DECR', 0x30003)], props()));
        const standing = (on: readonly number[]) => readStanding(roomOf(false, { first, second }), l => on.includes(l));
        const thing = { model: 7, collision: { file: 8 }, at: [1, 2, 3], turn: [0, 0, 90], size: [1, 1, 2] };
        expect(standing([0])).toEqual([thing, { ...thing, collision: undefined }]);
        expect(standing([0, 1])).toHaveLength(3);
        expect(standing([])).toEqual([]);
    });
});
