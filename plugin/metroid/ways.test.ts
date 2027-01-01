import type { NavArea, NavLink } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from './cursor.js';
import { doorLeads, nearestDock, navsOf, waysOff, type DoorThere, type Lock, type RoomWays } from './ways.js';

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

    it('a portal goes from where it stands to the same spot of the other half, and there is no way by the doorway the halves are joined at', () => {
        const mark: Vec3 = [30, 0, 40];
        const portal = linksOf([room(0, { docks: [dock(at, 1)], portals: [mark] }), room(1, { dark: true, docks: [dock(at, 0)], portals: [mark] })], [[0], [1]]);
        expect(portal.map(l => [l.kind, l.a, l.dest, l.toLayer])).toEqual([['teleport', [30, 40], [30, 40], 'here-1'], ['teleport', [30, 40], [30, 40], 'here-0']]);
    });

    it('a room she only comes out in has no way back', () => {
        const rooms = [room(0, { docks: [dock(at, 1)], portals: [at] }), room(1, { dark: true, docks: [dock(at, 0)] })];
        expect(linksOf(rooms, [[0], [1]]).map(l => l.toLayer)).toEqual(['here-1']);
    });

    it('a portal no doorway joins to the other half is no way, and its mark opens the floor of the one at its own spot; two rooms at once are refused', () => {
        const alone = [room(0, { portals: [at] }), room(1, { dark: true, portals: [[12, 0, 20]] }), room(2, { dark: true, portals: [[90, 0, 20]] })];
        expect(linksOf(alone, [[0], [1], [2]])).toEqual([]);
        expect(waysOff([0, 1, 2].map(i => ({ id: `here-${i}`, rooms: [i] })), new Map(alone.map(r => [r.index, r]))).portal(0)).toBe('here-1');
        expect(() => linksOf([room(0, { docks: [dock(at, 1), dock(at, 2)], portals: [at] }), room(1, { dark: true, docks: [dock(at, 0)] }), room(2, { dark: true, docks: [dock(at, 0)] })], [[0], [1, 2]])).toThrow(/lead to rooms 1 and 2/);
        /* one with no portal of its own may be joined to several: she only comes out there */
        expect(linksOf([room(0, { docks: [dock(at, 1), dock(at, 2)] }), room(1, { dark: true, docks: [dock(at, 0)] }), room(2, { dark: true, docks: [dock(at, 0)] })], [[0], [1, 2]])).toEqual([]);
    });

    it('an elevator of the same world sets her down where the other end is', () => {
        const there: Vec3 = [90, 0, 80];
        expect(linksOf([room(0, { lifts: [{ at, to: 1, dest: there }] }), room(1, {})], [[0, 1]])).toMatchObject([{ kind: 'lift', a: [10, 20], dest: [90, 80] }]);
    });

    it('leaves out a doorway to a room the map hasn’t, as a cutscene’s copy is', () => {
        expect(linksOf([room(0, { docks: [dock(at, 7)] })], [[0]])).toEqual([]);
    });

    it('refuses a doorway whose other end isn’t there, and a room without ground', () => {
        expect(() => linksOf([room(0, { docks: [dock(at, 1, 3)] }), room(1, {})], [[0, 1]])).toThrow(/room 1 has no doorway 3/);
        expect(() => navsOf('here', [{ id: 'a', rooms: [0] }], new Map([[0, room(0, {})]]), new Map())).toThrow(/room 0 has no ground/);
    });

    describe('where the ways off a floor lead', () => {
        const far: Vec3 = [90, 0, 80];
        const FLOORS = [{ id: 'up', rooms: [0, 1] }, { id: 'down', rooms: [2, 3] }, { id: 'dark', rooms: [4] }];
        const NAMES = [{ id: 'up', name: 'Level 1' }, { id: 'down', name: 'Level 2' }];
        const off = (docks: RoomWays['docks'], of: Partial<RoomWays> = {}) => waysOff(FLOORS, new Map([room(0, { docks, ...of }), room(1, {}), room(2, {}), room(3, {}), room(4, { dark: true })].map(r => [r.index, r])));

        it('a door to a room on the same drawing opens nothing and is no way out; one to another floor opens it by its name', () => {
            const ways = off([dock(at, 1), dock(far, 2)]);
            expect(doorLeads(ways.door(0, at), NAMES)).toEqual({ kind: 'poi', says: '', opens: {} });
            expect(doorLeads(ways.door(0, far), NAMES)).toEqual({ kind: 'exit', says: ', to Level 2', opens: { opensFloor: 'down' } });
            /* a door that stands at no doorway leads nowhere the disc says */
            expect(ways.door(0, [50, 0, 50])).toBeUndefined();
        });

        it('of two ways from a room to one floor neither takes the tag away', () => {
            expect(doorLeads(off([dock(at, 2), dock(far, 3)]).door(0, at), NAMES)).toEqual({ kind: 'exit', says: ', to Level 2', opens: {} });
            expect(off([dock(at, 2)], { lifts: [{ at: far, to: 3, dest: far }] }).door(0, at)?.isOnlyWay).toBe(false);
        });

        it('a portal and an elevator open theirs, and a doorway joined to the other half is no door there', () => {
            const ways = off([dock(at, 4)], { portals: [far], lifts: [{ at: far, to: 2, dest: far }] });
            expect([ways.portal(0), ways.lift(0), ways.door(0, at), ways.portal(1), ways.lift(1)]).toEqual(['dark', 'down', undefined, undefined, undefined]);
        });
    });

    it('finds the doorway nearest a gate', () => {
        expect(nearestDock({ docks: [dock([0, 0, 0], 1), dock([9, 0, 0], 2)] }, [6, 0, 0])).toBe(1);
        expect(() => nearestDock({ docks: [] }, at)).toThrow(/no doorway/);
    });
});
