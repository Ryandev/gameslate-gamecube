import type { NavArea, NavLink } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from './cursor.js';
import { nearestDock, navsOf, type DoorThere, type Lock, type RoomWays } from './ways.js';

/* rooms by hand, each a doorway wide apart */
const AREA: NavArea = { floor: 0, loops: [[0, 0, 1, 0, 1, 1]] };
const WHITE: Lock = { opens: { has: 'ice-beam' }, label: 'a white door' };
const SHIELD: Lock = { opens: { has: 'missile-launcher' }, label: 'a door behind a missile shield' };
const GATE: Lock = { opens: { has: 'violet-translator' }, label: 'a violet gate' };
const door = (at: Vec3, lock?: Lock, barsBothWays = false): DoorThere => ({ at, lock, barsBothWays });
const dock = (at: Vec3, room: number, far = 0) => ({ at, to: [{ room, dock: far }] });
const room = (index: number, of: Partial<RoomWays>): RoomWays => ({ index, docks: [], doors: [], ...of });

/** The links of hand-made rooms, on the floors given. */
function linksOf(rooms: readonly RoomWays[], floors: readonly (readonly number[])[]): NavLink[] {
    const made = navsOf('here', floors.map((of, i) => ({ id: `here-${i}`, rooms: of })), new Map(rooms.map(r => [r.index, r])), new Map(rooms.map(r => [r.index, AREA])));
    return made.flatMap(o => (o.kind === 'nav' ? o.graph.links : expect.unreachable('not a graph')));
}

describe('PRIME-24, ECHOES-24: the ways between rooms', () => {
    const at: Vec3 = [10, 0, 20];

    it('a doorway on one drawing is a link and opens nothing; one to a room on another floor opens that floor', () => {
        const rooms = [room(0, { docks: [dock(at, 1)], doors: [door(at)] }), room(1, { docks: [dock(at, 0)] })];
        expect(linksOf(rooms, [[0, 1]])).toEqual([
            { from: 0, to: 1, cell: 'pins_here_0', a: [10, 20], b: [10, 20], kind: 'door' },
            { from: 1, to: 0, cell: 'pins_here_1', a: [10, 20], b: [10, 20], kind: 'walk' },
        ]);
        expect(linksOf(rooms, [[0], [1]]).map(l => [l.from, l.to, l.toLayer])).toEqual([[0, 0, 'here-1'], [0, 0, 'here-0']]);
    });

    it('a door’s colour bars her own side alone, a shield both sides, and a door further off neither', () => {
        const between = (near: DoorThere) => linksOf([room(0, { docks: [dock(at, 1)], doors: [near] }), room(1, { docks: [dock(at, 0)] })], [[0, 1]]).map(l => [l.requires, l.requiresLabel]);
        expect(between(door(at, WHITE))).toEqual([[WHITE.opens, 'what opens a white door'], [undefined, undefined]]);
        expect(between(door([14, 0, 20], SHIELD, true))).toEqual([[SHIELD.opens, 'what opens a door behind a missile shield'], [SHIELD.opens, 'what opens a door behind a missile shield']]);
        expect(between(door([17, 0, 20], SHIELD, true))).toEqual([[undefined, undefined], [undefined, undefined]]);
    });

    it('asks for both of two locks, and for a gate from the room that lacks it too', () => {
        const rooms = [room(0, { docks: [dock(at, 1)], doors: [door(at, WHITE)], gates: new Map([[0, GATE]]) }), room(1, { docks: [dock(at, 0)] })];
        expect(linksOf(rooms, [[0, 1]]).map(l => [l.requires, l.requiresLabel])).toEqual([
            [{ all: [WHITE.opens, GATE.opens] }, 'what opens a white door and a violet gate'],
            [GATE.opens, 'what opens a violet gate'],
        ]);
    });

    it('a portal and an elevator of the same world set her down where the other end is', () => {
        const there: Vec3 = [90, 0, 80];
        const portal = linksOf([room(0, { docks: [dock(at, 1)] }), room(1, { dark: true, docks: [dock(there, 0)] })], [[0], [1]]);
        expect(portal.map(l => [l.kind, l.dest, l.toLayer])).toEqual([['teleport', [90, 80], 'here-1'], ['teleport', [10, 20], 'here-0']]);
        expect(linksOf([room(0, { lifts: [{ at, to: 1, dest: there }] }), room(1, {})], [[0, 1]])).toMatchObject([{ kind: 'lift', a: [10, 20], dest: [90, 80] }]);
    });

    it('leaves out a doorway to a room the map hasn’t, as a cutscene’s copy is', () => {
        expect(linksOf([room(0, { docks: [dock(at, 7)] })], [[0]])).toEqual([]);
    });

    it('refuses a doorway whose other end isn’t there, and a room without ground', () => {
        expect(() => linksOf([room(0, { docks: [dock(at, 1, 3)] }), room(1, {})], [[0, 1]])).toThrow(/room 1 has no doorway 3/);
        expect(() => navsOf('here', [{ id: 'a', rooms: [0] }], new Map([[0, room(0, {})]]), new Map())).toThrow(/room 0 has no ground/);
    });

    it('finds the doorway nearest a gate', () => {
        expect(nearestDock({ docks: [dock([0, 0, 0], 1), dock([9, 0, 0], 2)] }, [6, 0, 0])).toBe(1);
        expect(() => nearestDock({ docks: [] }, at)).toThrow(/no doorway/);
    });
});
