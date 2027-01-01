import { cellViewFor, evaluate, goalPinMarked, goalPinVisible, isPinHidden, levelProblems, type GameState, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { packBits } from '../../metroid/area-bits.js';
import { pinCell, roomCell } from '../../metroid/cells.js';
import { HINTS_SET } from '../../metroid/hints.js';
import type { Vec3 } from '../../metroid/cursor.js';
import { HINT_COUNT, mappedSet, stationFlag, visitedSet } from '../source.js';
import { pickupsIn } from '../pickups.js';
import { PRIME2_WORLDS } from '../worlds.js';
import { STORY, storyPin } from '../guide/story.js';
import { FLAT } from '../../metroid/rooms/stacks.js';
import type { RoomWays } from '../../metroid/ways.js';
import { buildWorldMap, type PlacedObject, type PlacedRoom } from './area-map.js';

/* hand-made rooms, a flat triangle each */
const [world] = PRIME2_WORLDS;
if (!world) throw new Error('no world');
const room = (index: number, of: Partial<PlacedRoom> = {}): PlacedRoom => {
    const [x, y, z] = [index * 50, 0, index * 50];
    return {
        index,
        name: `Room ${index}`,
        dark: false,
        shownByStation: false,
        surfaces: [{ normal: [0, 1, 0], triangles: [[[x, y, z], [x + 40, y, z], [x, y, z + 40]]], outlines: [] }],
        objects: [],
        pickups: new Map(),
        ...of,
    };
};
const door = (opens: Extract<PlacedObject, { kind: 'door' }>['opens'], at: Vec3): PlacedObject => ({ kind: 'door', opens, at });

const NO_HINTS = Array.from({ length: HINT_COUNT }, () => 0);
const stateOf = (o: { hints?: readonly number[]; visited?: readonly number[]; mapped?: readonly number[]; station?: boolean; inventory?: string[] } = {}): GameState => {
    const set = (list: readonly number[] = []) => packBits(Array.from({ length: world.rooms }, (_, i) => list.includes(i)));
    return {
        phase: 'in_stage',
        provenance: { source: 'ram', asOf: 1 },
        locationId: world.id,
        position: null,
        objectives: {},
        inventory: o.inventory ?? [],
        flags: { [stationFlag(world.id)]: o.station ?? false },
        flagSets: { [HINTS_SET]: [...(o.hints ?? NO_HINTS)], [visitedSet(world.id)]: set(o.visited), [mappedSet(world.id)]: set(o.mapped) },
    };
};
const layersOf = (rooms: readonly PlacedRoom[], ways?: ReadonlyMap<number, RoomWays>): MapLayer[] => buildWorldMap(world, rooms, FLAT, ways).levels.map(l => l.layer);
/* an Aether room and a dark one, a portal in each */
const joined = (light: number, dark: number): ReadonlyMap<number, RoomWays> =>
    new Map([[light, dark], [dark, light]].map(([index = 0, to = 0]) => [index, { index, dark: index === dark, docks: [{ at: [0, 0, 0], to: [{ room: to, dock: 0 }] }], doors: [], portals: [[5, 0, 5]] }]));
const JOINED = joined(0, 1);

describe('ECHOES-01: Aether and Dark Aether', () => {
    const portal = (at: Vec3): PlacedObject => ({ kind: 'portal', at });
    const layers = layersOf([room(0, { objects: [portal([5, 0, 5])] }), room(2), room(1, { dark: true, objects: [portal([5, 0, 5])] })], JOINED);

    it('are maps of their own, each with its rooms, and the same place is the same spot on both', () => {
        expect(layers.map(l => [l.name, l.rooms])).toEqual([
            ['Aether', [0, 2]],
            ['Dark Aether', [1]],
        ]);
        const [light, dark] = layers;
        expect(light?.affine).toEqual(dark?.affine);
        const portals = layers.map(l => l.landmarks.filter(p => p.category === 'portals').at(-1));
        /* ECHOES-24: each goes by the half it opens */
        expect(portals.map(p => [p?.label, p?.opensFloor, p?.kind])).toEqual([['To Dark Aether', 'temple-grounds-dark', 'exit'], ['To Aether', 'temple-grounds-aether', 'exit']]);
        expect(portals[0]?.world).toEqual(portals[1]?.world);
    });
});

describe('ECHOES-02: a room', () => {
    const rooms = [room(0, { shownByStation: true }), room(1), room(2, { dark: true })];
    const shown = (state: GameState) => layersOf(rooms).flatMap(l => l.rooms.filter(i => cellViewFor(l, state, 'found')(roomCell(world.id, i)) === 'shown'));

    it.each([
        ['nothing yet', {}, []],
        ['visited', { visited: [1, 2] }, [1, 2]],
        ['mapped by the game', { mapped: [2] }, [2]],
        ['the station used', { station: true }, [0]],
    ])('is drawn once the game shows it: %s', (_, state, expected) => {
        expect(shown(stateOf(state))).toEqual(expected);
    });

    it('has no pins at all, not even a "?", short of Everything', () => {
        const [layer] = layersOf([room(0, { objects: [{ kind: 'save', at: [1, 0, 1] }] })]);
        const pin = layer?.landmarks.find(p => p.category === 'stations');
        expect(pin?.cell).toBe(pinCell(world.id, 0));
        const views = (['found', 'left', 'all'] as const).map(level => layer && cellViewFor(layer, stateOf(), level)(pin?.cell ?? ''));
        expect(views).toEqual(['withheld', 'withheld', 'shown']);
    });
});

describe('ECHOES-03: floors', () => {
    const { location, levels } = buildWorldMap(world, [room(0), room(1), room(2), room(3, { dark: true })], { depthOf: r => ({ 0: 2, 1: 1 })[r.index] ?? 0, isUnder: () => true });

    it("go from the top, a room under another on the next one down; a half of one floor has no number", () => {
        expect(levels.map(({ layer }) => [layer.id, layer.levels?.at(-1), layer.rooms])).toEqual([
            ['temple-grounds-aether-1', 'Aether 1', [2]],
            ['temple-grounds-aether-2', 'Aether 2', [1]],
            ['temple-grounds-aether-3', 'Aether 3', [0]],
            ['temple-grounds-dark', 'Dark Aether', [3]],
        ]);
        expect(levelProblems({ [world.id]: location })).toEqual([]);
    });
});

describe('doors and elevators', () => {
    it('ECHOES-24: a door of the other half at the same spot is another door', () => {
        const [light, dark] = layersOf([room(0, { objects: [door('any', [5, 0, 5])] }), room(1, { dark: true, objects: [door('missile', [5, 0, 5])] })]);
        const doors = (layer?: MapLayer) => layer?.landmarks.filter(p => p.id.startsWith('door_')).map(p => p.id);
        expect([doors(light), doors(dark)]).toEqual([['door_0_0'], ['door_1_0', 'door_1_0_open']]);
    });

    const pinsFor = (rooms: readonly PlacedRoom[], state: GameState) =>
        layersOf(rooms)
            .flatMap(l => l.landmarks)
            .filter(p => p.kind !== 'calibration' && !isPinHidden({ id: p.id, label: p.label, ...(p.hiddenWhen ? { hiddenWhen: p.hiddenWhen } : {}) }, [], state));

    it.each([
        ['missile', 'missile-launcher'],
        ['super-missile', 'super-missile'],
        ['seeker', 'seeker-launcher'],
        ['power-bomb', 'power-bomb'],
        ['dark', 'dark-beam'],
        ['light', 'light-beam'],
        ['annihilator', 'annihilator-beam'],
        ['violet', 'violet-translator'],
        ['amber', 'amber-translator'],
        ['emerald', 'emerald-translator'],
        ['cobalt', 'cobalt-translator'],
    ] as const)('ECHOES-13: a %s door or gate is in the way until Samus holds the %s', (opens, item) => {
        const rooms = [room(0, { objects: [door(opens, [9, 0, 9])] })];
        expect(pinsFor(rooms, stateOf({ visited: [0] })).map(p => p.category)).toEqual(['locked-doors']);
        expect(pinsFor(rooms, stateOf({ visited: [0], inventory: [item] })).map(p => p.category)).toEqual(['doors']);
    });

    it('ECHOES-24: says which world an elevator goes to, by the half it is in', () => {
        const lift: PlacedObject = { kind: 'lift', at: [1, 0, 1] };
        const pins = pinsFor([room(9, { objects: [lift] }), room(32, { dark: true, objects: [lift] })], stateOf());
        expect(pins.map(p => p.label)).toEqual(['Elevator to Great Temple', 'Elevator to Sky Temple']);
        /* a tap opens that world */
        expect(pins.map(p => p.area)).toEqual(['great-temple', 'great-temple']);
    });

    it('ECHOES-25: marks a Map Station where its room has one, by its room’s cell', () => {
        const pins = layersOf([room(0, { mapStation: [1, 0, 1] }), room(1)]).flatMap(l => l.landmarks).filter(p => p.label === 'Map Station');
        expect(pins).toMatchObject([{ id: 'map_0', category: 'stations', cell: pinCell(world.id, 0), context: 'In Room 0.' }]);
    });
});

describe('ECHOES-11, ECHOES-12: Dark Aether on the page', () => {
    const [light, dark] = layersOf([room(0, { objects: [{ kind: 'portal', at: [5, 0, 5] }] }), room(42, { dark: true })], joined(0, 42));
    const raised = (no: number) => NO_HINTS.map((state, i) => (i === no ? 1 : state));
    const told = (state: GameState) => dark?.revealWhen && evaluate(dark.revealWhen, state);

    it('its map is on no list of floors until the game shows a room of it, or sends her to one', () => {
        expect(light?.revealWhen).toBeUndefined();
        expect(told(stateOf({ visited: [0], station: true }))).toBe('unmet');
        expect(told(stateOf({ visited: [42] }))).toBe('met');
        expect(told(stateOf({ hints: raised(42) }))).toBe('met');
        expect(told(stateOf({ hints: raised(30) }))).toBe('unmet');
    });

    it('a portal is a portal and no more until she has been told of the other half or has been there, and one mark at any time', () => {
        const drawn = (state: GameState) =>
            light?.landmarks.filter(p => p.category === 'portals' && !isPinHidden({ id: p.id, label: p.label, ...(p.hiddenWhen ? { hiddenWhen: p.hiddenWhen } : {}) }, [], state)).map(p => [p.label, p.opensFloor, p.context]);
        const plain = [['Portal', undefined, 'In Room 0.']];
        const known = [['To Dark Aether', 'temple-grounds-dark', 'In Room 0.']];
        expect([stateOf(), stateOf({ visited: [0], station: true }), stateOf({ hints: raised(4) }), stateOf({ visited: [42] })].map(drawn)).toEqual([plain, plain, known, known]);
    });
});

describe('ECHOES-08: the mark of Next', () => {
    const marks = (rooms: readonly PlacedRoom[], state: GameState, pinId: string) =>
        layersOf(rooms)
            .flatMap(l => l.landmarks)
            .filter(p => goalPinVisible(p, { locationId: world.id, pinId }) && goalPinMarked(p, { locationId: world.id, pinId }))
            .filter(p => !isPinHidden({ id: p.id, label: p.label, ...(p.hiddenWhen ? { hiddenWhen: p.hiddenWhen } : {}) }, [], state));

    it('stands in a room the map does not show yet, by the room and not by what lies there', () => {
        const [hall] = STORY.filter(p => p.world === world.id && p.room === 7);
        if (!hall) throw new Error('no such place');
        const rooms = [room(0), room(7)];
        const found = marks(rooms, stateOf(), storyPin(hall));
        expect(found.map(p => [p.label, p.cell])).toEqual([['Room 7', undefined]]);
    });

    it('is the elevator itself once its room is shown', () => {
        const rooms = [room(24, { objects: [{ kind: 'lift', at: [1230, 0, 1210] }] })];
        const id = storyPin({ world: world.id, room: 24 });
        expect(marks(rooms, stateOf(), id).filter(p => p.cell === undefined).map(p => p.world)).toEqual([[1230, 0, 1210]]);
        expect(marks(rooms, stateOf({ visited: [24] }), id).map(p => p.label)).toEqual(['Elevator to Agon Wastes']);
    });
});

it('ECHOES-14: a pickup off its room on the page says so', () => {
    const [inside, outside] = pickupsIn(world.id).slice(0, 2);
    if (!inside || !outside) throw new Error('no pickups');
    const at = (p: { room: number; object: number }, off: number) => room(p.room, { pickups: new Map([[p.object, [p.room * 50 - off, 0, p.room * 50 + 5]]]) });
    const context = layersOf([at(inside, -5), at(outside, 60)]).flatMap(l => l.landmarks.flatMap(p => (p.id.startsWith('pickup-') ? [p.context] : [])));
    expect(context).toEqual([`In Room ${inside.room}.`, `In a part of Room ${outside.room} the game’s own map leaves out.`]);
});
