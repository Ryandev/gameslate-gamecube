import { cellViewFor, evaluate, isPinHidden, type GameState, type MapLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { ERRANDS, STORY, storyPin } from '../guide/story.js';
import { walkthrough } from '../guide/walkthrough.js';
import { areaBit } from '../../metroid/area-bits.js';
import type { Vec3 } from '../../metroid/cursor.js';
import { mappedSet, stationFlag, visitedSet } from '../source.js';
import { PRIME_PICKUPS } from '../pickups.js';
import { PRIME_WORLDS, type PrimeWorldId } from '../worlds.js';
import { pinCell, roomCell } from '../../metroid/cells.js';
import { buildWorldMap, doorPins, roomShown, worldTold, type PlacedRoom } from './area-map.js';
import type { DoorKind } from './mapa.js';

/* hand-made rooms: a door's two records, one in each room, a unit apart */
const [world] = PRIME_WORLDS;
if (!world) throw new Error('no world');
const room = (index: number, doors: ReadonlyArray<readonly [DoorKind, number]>): PlacedRoom => ({
    index,
    name: `Room ${index}`,
    shownByStation: false,
    surfaces: [],
    pickups: new Map(),
    objects: doors.map(([opens, x]) => ({ kind: 'door', opens, at: [x, 0, 0] })),
});

function stateOf(visited: readonly number[], inventory: string[]): GameState {
    const bytes = [0, 0, 0, 0];
    for (const i of visited) {
        const { index, mask } = areaBit(i);
        bytes[index] = (bytes[index] ?? 0) | mask;
    }
    return { phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: world?.id ?? '', position: null, objectives: {}, flags: {}, inventory, flagSets: { [visitedSet('space-pirate-frigate')]: bytes, [mappedSet('space-pirate-frigate')]: [0, 0, 0, 0] } };
}
const drawn = (rooms: readonly PlacedRoom[], state: GameState) =>
    doorPins(world, rooms).filter(p => !isPinHidden({ id: p.id, label: p.label, ...(p.hiddenWhen ? { hiddenWhen: p.hiddenWhen } : {}) }, [], state)).map(p => `${p.id} ${p.category}`);

describe('PRIME-05: a door', () => {
    const wave = [room(0, [['wave', 10]]), room(1, [['wave', 11]])];

    it.each([
        ['neither room', [], 'door_0_0'],
        ['the first room', [0], 'door_0_0'],
        ['the second room', [1], 'door_1_0'],
        ['both rooms', [0, 1], 'door_0_0'],
    ])('is on the map once with %s on the game map', (_, visited, id) => {
        expect(drawn(wave, stateOf(visited, []))).toEqual([`${id} locked-doors`]);
        expect(drawn(wave, stateOf(visited, ['wave-beam']))).toEqual([`${id}_open doors`]);
        expect(drawn(wave, stateOf(visited, ['ice-beam']))).toEqual([`${id} locked-doors`]);
    });

    it('locked from one side is the locked one once both rooms are known', () => {
        const oneSided = [room(0, [['any', 10]]), room(1, [['missile', 11]])];
        expect(drawn(oneSided, stateOf([0], []))).toEqual(['door_0_0 doors']);
        expect(drawn(oneSided, stateOf([0, 1], []))).toEqual(['door_1_0 locked-doors']);
    });

    it('is not taken for the next door along', () => {
        expect(drawn([room(0, [['any', 0]]), room(1, [['any', 20]])], stateOf([], []))).toHaveLength(2);
    });

    it('says what opens it only once Samus holds it', () => {
        for (const pin of doorPins(world, wave)) {
            expect(pin.label).toBe('Purple door');
            expect(pin.contextRevealWhen).toEqual({ has: 'wave-beam' });
        }
    });
});

/* one flat triangle a room, a pickup and an elevator in each room the tables give one */
const worldOf = (id: PrimeWorldId) => {
    const found = PRIME_WORLDS.find(w => w.id === id);
    if (!found) throw new Error(`no world ${id}`);
    return found;
};
const NO_ROOMS = Object.fromEntries(PRIME_WORLDS.flatMap(w => [visitedSet(w.id), mappedSet(w.id)].map(set => [set, Array.from({ length: 8 }, () => 0)])));
const visited = (id: PrimeWorldId, rooms: readonly number[]): GameState => {
    const bytes = Array.from({ length: 8 }, () => 0);
    for (const i of rooms) {
        const { index, mask } = areaBit(i);
        bytes[index] = (bytes[index] ?? 0) | mask;
    }
    return { ...stateOf([], []), flagSets: { ...NO_ROOMS, [visitedSet(id)]: bytes } };
};
const LEVELS = ['found', 'left', 'all'] as const;
const levelsOf = (id: PrimeWorldId, shownByStation = false): MapLayer[] => {
    const at = (i: number): Vec3 => [i * 100, 0, i * 100];
    const rooms = Array.from({ length: worldOf(id).rooms }, (_, i): PlacedRoom => {
        const [x, y, z] = at(i);
        return {
            index: i,
            name: `Room ${i}`,
            shownByStation,
            surfaces: [{ normal: [0, 1, 0], triangles: [[[x, y, z], [x + 9, y, z], [x, y, z + 9]]], outlines: [] }],
            objects: worldOf(id).lifts[i] ? [{ kind: 'lift', at: at(i) }] : [],
            mapStation: worldOf(id).mapStations.includes(i) ? at(i) : undefined,
            pickups: new Map(PRIME_PICKUPS[id].filter(p => p.room === i).map(p => [p.object, at(i)])),
        };
    });
    /* as many floors as the world has, with a room on each below the first */
    const { levels } = worldOf(id);
    const depthOf = (r: { readonly index: number }): number => (typeof levels === 'number' && r.index < levels ? r.index : 0);
    return buildWorldMap(worldOf(id), rooms, { depthOf, isUnder: () => false }).levels.map(l => l.layer);
};
/* a floor marks the rooms drawn round it too, so a pin may be on several, the same on each */
const pinsIn = (id: PrimeWorldId) => [...new Map(levelsOf(id).flatMap(l => l.landmarks).map(p => [p.id, p])).values()];

describe('a door between two floors', () => {
    /* the door of the upper room is plain, that of the lower one behind a shield; a third room shares the upper floor */
    const ground = (r: PlacedRoom): PlacedRoom => ({ ...r, surfaces: [{ normal: [0, 1, 0], triangles: [[[0, 0, 0], [99, 0, 0], [0, 0, 99]]], outlines: [] }] });
    const ruins = worldOf('chozo-ruins');
    const rooms = [room(0, [['any', 10], ['any', 50]]), room(1, [['missile', 11]]), room(2, [['any', 51]])].map(ground);
    const dock = (to: number, far: number, x: number) => ({ to: [{ room: to, dock: far }], at: [x, 0, 0] as Vec3 });
    const ways = new Map([[dock(1, 0, 10), dock(2, 0, 50)], [dock(0, 0, 11)], [dock(0, 1, 51)]].map((docks, index) => [index, { index, docks, doors: [] }] as const));
    const [upper, lower] = buildWorldMap(ruins, rooms, { depthOf: r => (r.index === 1 ? 1 : 0), isUnder: () => true }, ways).levels.map(l => l.layer);
    const seen = (layer: MapLayer | undefined, rooms: readonly number[], inventory: string[] = []) =>
        (layer?.landmarks ?? [])
            .filter(p => p.id.startsWith('door_') && !isPinHidden({ id: p.id, label: p.label, ...(p.hiddenWhen ? { hiddenWhen: p.hiddenWhen } : {}) }, [], { ...visited('chozo-ruins', rooms), inventory }))
            .map(p => [p.label, p.category, p.opensFloor, p.cell]);

    it('PRIME-05, PRIME-24: is once on each, by the floor it leads to from there and by what either side asks for', () => {
        const [up, down] = [pinCell('chozo-ruins', 0), pinCell('chozo-ruins', 1)];
        const plain = ['Blue door', 'doors', undefined, up];
        for (const layer of [upper, lower]) expect(layer?.landmarks.filter(p => p.opensFloor === layer.id || p.label.endsWith(layer.name))).toEqual([]);
        expect(seen(upper, [0, 1, 2])).toEqual([plain, ['Door behind a missile shield, to Level 2', 'locked-doors', 'chozo-ruins-2', up]]);
        expect(seen(lower, [0, 1, 2])).toEqual([['Door behind a missile shield, to Level 1', 'locked-doors', 'chozo-ruins-1', down], plain]);
        /* and what holds her up is not told before the room behind it is on the game's map */
        expect(seen(upper, [0])).toEqual([['Blue door, to Level 2', 'doors', 'chozo-ruins-2', up], plain]);
        expect(seen(lower, [0, 1, 2], ['missile-launcher']).map(([, category]) => category)).toEqual(['doors', 'doors']);
    });

    it('PRIME-05, PRIME-24: a beam’s colour on the far side asks nothing of whoever comes from this one', () => {
        const [near, far] = buildWorldMap(ruins, [room(0, [['any', 10]]), room(1, [['wave', 11]])].map(ground), { depthOf: r => r.index, isUnder: () => true }, new Map([[dock(1, 0, 10)], [dock(0, 0, 11)]].map((docks, index) => [index, { index, docks, doors: [] }] as const))).levels.map(l => l.layer);
        expect(seen(near, [0, 1]).map(([label]) => label)).toEqual(['Blue door, to Level 2']);
        expect(seen(far, [0, 1]).map(([label]) => label)).toEqual(['Purple door, to Level 1']);
    });

    it('PRIME-24: names the other floor where the room has two ways there, too', () => {
        const two = [room(0, [['any', 10], ['any', 50]]), room(1, [['any', 11], ['any', 51]])].map(ground);
        const both = new Map([[dock(1, 0, 10), dock(1, 1, 50)], [dock(0, 0, 11), dock(0, 1, 51)]].map((docks, index) => [index, { index, docks, doors: [] }] as const));
        const [, below] = buildWorldMap(ruins, two, { depthOf: r => r.index, isUnder: () => true }, both).levels.map(l => l.layer);
        expect(seen(below, [0, 1]).map(([label, , opens]) => [label, opens])).toEqual(Array.from({ length: 2 }, () => ['Blue door, to Level 1', undefined]));
    });
});

describe("a room the game's own map doesn't show yet", () => {
    const viewsOf = (layer: MapLayer, cell: string, state: GameState) => LEVELS.map(level => cellViewFor(layer, state, level)(cell));

    it('PRIME-09: has no pins at all, not even a "?", short of Everything', () => {
        const [level] = levelsOf('tallon-overworld');
        if (!level) throw new Error('no level');
        const pins = [...level.landmarks, ...doorPins(world, [room(0, [['wave', 10]])])];
        /* every pickup, five elevators, a door and its open twin, and what Next can mark */
        const goals = pins.filter(p => p.goal && !p.goal.always);
        expect(goals.length).toBeGreaterThan(3);
        expect(pins.length).toBe(PRIME_PICKUPS['tallon-overworld'].length + 5 + goals.length + 2);
        for (const pin of level.landmarks) {
            const cell = pin.cell ?? '';
            const at = Number(cell.split('_').at(-1));
            /* a mark of Next's is where the room is drawn, dim until she is there */
            const isMark = goals.includes(pin);
            expect(cell, pin.id).toBe((isMark ? roomCell : pinCell)('tallon-overworld', at));
            expect(viewsOf(level, cell, visited('tallon-overworld', [])), pin.id).toEqual(['withheld', isMark ? 'masked' : 'withheld', 'shown']);
            expect(viewsOf(level, cell, visited('tallon-overworld', [at])), pin.id).toEqual(['shown', 'shown', 'shown']);
            /* and nothing else holds it back as a "?" */
            expect(pin.revealWhen, pin.id).toBeUndefined();
        }
        for (const pin of doorPins(world, [room(3, [['wave', 10]])])) expect(pin).toMatchObject({ cell: pinCell('space-pirate-frigate', 3) });
    });

    it('PRIME-09: but keeps its shape in the outline', () => {
        const [level] = levelsOf('tallon-overworld');
        if (!level) throw new Error('no level');
        expect(viewsOf(level, 'tallon-overworld_3', visited('tallon-overworld', []))).toEqual(['withheld', 'masked', 'shown']);
    });

    it('PRIME-09: a Map Station shows its pins as it shows the room', () => {
        const [level] = levelsOf('chozo-ruins', true);
        if (!level) throw new Error('no level');
        const used: GameState = { ...visited('chozo-ruins', []), flags: { [stationFlag('chozo-ruins')]: true } };
        expect(viewsOf(level, pinCell('chozo-ruins', 5), used)).toEqual(['shown', 'shown', 'shown']);
    });

    it.each([true, false])('PRIME-02: is shown by a visit or by a hint that maps it, and by the station only where one draws it (%s)', shownByStation => {
        const shown = roomShown(worldOf('chozo-ruins'), { index: 61, shownByStation });
        const { index, mask } = areaBit(61);
        const withRoom = (set: string, used = false): GameState => ({
            ...visited('chozo-ruins', []),
            flagSets: { ...NO_ROOMS, [set]: Array.from({ length: 8 }, (_, i) => (i === index ? mask : 0)) },
            flags: { [stationFlag('chozo-ruins')]: used },
        });
        const none = 'none';
        expect(evaluate(shown, withRoom(none))).toBe('unmet');
        expect(evaluate(shown, withRoom(visitedSet('chozo-ruins')))).toBe('met');
        expect(evaluate(shown, withRoom(mappedSet('chozo-ruins')))).toBe('met');
        expect(evaluate(shown, withRoom(none, true))).toBe(shownByStation ? 'met' : 'unmet');
    });

    /* what the Map of a world marks while Next is a step: what the core's goalPinMarked says */
    const markedIn = (id: PrimeWorldId, step: { locationId?: string | undefined; pinId?: string | undefined }) =>
        pinsIn(id).filter(l => l.goal !== undefined && l.goal.locationId === step.locationId && l.goal.pinId === step.pinId);

    it('PRIME-11: Next marks the room it names, by the name of the room and not of what lies there', () => {
        for (const p of [...STORY, ...ERRANDS]) {
            const { pinId, kind } = storyPin(p);
            const marked = markedIn(p.world, { locationId: p.world, pinId });
            const pin = marked.find(m => m.id === pinId);
            expect(pin?.cell, p.id).toBe(roomCell(p.world, p.room));
            /* an elevator's own pin takes the mark over once its room is shown: never both, nor neither */
            const [lift, ...others] = marked.filter(m => m !== pin);
            expect([lift?.cell, others], p.id).toEqual([kind === 'lift' ? pinCell(p.world, p.room) : undefined, []]);
            expect(pin?.hiddenWhen, p.id).toEqual(kind === 'lift' ? roomShown(worldOf(p.world), { index: p.room, shownByStation: false }) : undefined);
            /* a pin made for Next is drawn for nothing else */
            expect(pin?.goal, p.id).toEqual({ locationId: p.world, pinId });
            expect(pin?.label, p.id).toBe(`Room ${p.room}`);
        }
    });

    it('PRIME-11: every step with a pin marks one on the map of its world', () => {
        const steps = walkthrough.chapters.flatMap(c => c.steps.map(s => ({ id: s.id, pinId: s.pinId, locationId: s.locationId ?? c.locationId })));
        for (const step of steps.filter(s => s.pinId !== undefined)) {
            const world = PRIME_WORLDS.find(w => w.id === step.locationId);
            expect(world && markedIn(world.id, step).filter(p => p.id === step.pinId).length, step.id).toBe(1);
        }
    });

    it.each(['cross-crater', 'last-fight'])('PRIME-14: back in Tallon the temple is marked as the way to %s', id => {
        const chapter = walkthrough.chapters.find(c => c.id === 'crater');
        const step = { locationId: chapter?.locationId, pinId: chapter?.steps.find(s => s.id === id)?.pinId };
        expect(markedIn('tallon-overworld', step).map(p => p.cell)).toEqual([roomCell('tallon-overworld', 16)]);
        /* the last room's own name is the last boss's */
        const inCrater = markedIn('impact-crater', step);
        for (const pin of [...markedIn('tallon-overworld', step), ...inCrater]) expect(pin.label).not.toMatch(/^Room/);
        /* the game's map shows no room of the crater she hasn't been in, so the first mark waits for none */
        expect(inCrater.map(p => p.cell)).toEqual([id === 'cross-crater' ? undefined : roomCell('impact-crater', 11)]);
    });

    it('PRIME-10: no pin wears a colour that is dark on the pack\'s ground', () => {
        const pins = [...pinsIn('tallon-overworld'), ...pinsIn('chozo-ruins')];
        expect(new Set(pins.map(p => p.tint))).toEqual(new Set(['orange', 'yellow', 'grey', undefined]));
        const doors = doorPins(world, [room(0, [['any', 0], ['wave', 90]]), room(1, [['plasma', 180], ['ice', 270], ['missile', 360]])]);
        expect(doors.map(p => p.tint)).toEqual(doors.map(() => undefined));
        expect(doors.length).toBeGreaterThan(0);
    });

    it('PRIME-25: a Map Station is marked where its room has one, by its room’s cell', () => {
        const world = worldOf('chozo-ruins');
        const pins = pinsIn(world.id).filter(p => p.label === 'Map Station');
        const [station] = world.mapStations;
        expect(pins).toMatchObject([{ id: `map_${station ?? ''}`, category: 'stations', cell: pinCell(world.id, station ?? -1), context: `In Room ${station ?? ''}.` }]);
    });

    it('PRIME-08: an elevator says the world it goes to', () => {
        const lifts = pinsIn('tallon-overworld').filter(p => p.category === 'elevators');
        expect(Object.fromEntries(lifts.map(p => [p.cell, p.label]))).toMatchObject({
            'pins_tallon-overworld_14': 'Elevator to Chozo Ruins',
            'pins_tallon-overworld_23': 'Elevator to Magmoor Caverns',
        });
        /* PRIME-24: a tap opens that world */
        expect(lifts.find(p => p.cell === 'pins_tallon-overworld_14')?.area).toBe('chozo-ruins');
    });

    it('PRIME-08: a world is told of from its elevator on, or once Samus has been in it', () => {
        const told = (state: GameState) => PRIME_WORLDS.filter(w => evaluate(worldTold(w), state) === 'met').map(w => w.id);
        expect(told(visited('tallon-overworld', [0]))).toEqual(['tallon-overworld']);
        expect(told(visited('tallon-overworld', [0, 23]))).toEqual(['tallon-overworld', 'magmoor-caverns']);
        expect(told(visited('impact-crater', [11]))).toEqual(['impact-crater']);
    });
});
