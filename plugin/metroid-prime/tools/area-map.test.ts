import { evaluate, isPinHidden, spoilerView, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { areaBit, visitedSet } from '../source.js';
import { PRIME_PICKUPS } from '../pickups.js';
import { PRIME_WORLDS, type PrimeWorldId } from '../worlds.js';
import { buildWorldMap, doorPins, worldTold, type PlacedRoom } from './area-map.js';
import type { DoorKind, Vec3 } from './mapa.js';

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
    return { phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId: world?.id ?? '', position: null, objectives: {}, flags: {}, inventory, flagSets: { [visitedSet('space-pirate-frigate')]: bytes } };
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
const visited = (id: PrimeWorldId, rooms: readonly number[]): GameState => {
    const bytes = Array.from({ length: 8 }, () => 0);
    for (const i of rooms) {
        const { index, mask } = areaBit(i);
        bytes[index] = (bytes[index] ?? 0) | mask;
    }
    const none = Object.fromEntries(PRIME_WORLDS.map(w => [visitedSet(w.id), Array.from({ length: 8 }, () => 0)]));
    return { ...stateOf([], []), flagSets: { ...none, [visitedSet(id)]: bytes } };
};
const pinsIn = (id: PrimeWorldId) => {
    const at = (i: number): Vec3 => [i * 100, 0, i * 100];
    const rooms = Array.from({ length: worldOf(id).rooms }, (_, i): PlacedRoom => {
        const [x, y, z] = at(i);
        return {
            index: i,
            name: `Room ${i}`,
            shownByStation: false,
            surfaces: [{ normal: [0, 1, 0], triangles: [[[x, y, z], [x + 9, y, z], [x, y, z + 9]]], outlines: [] }],
            objects: worldOf(id).lifts[i] ? [{ kind: 'lift', at: at(i) }] : [],
            pickups: new Map(PRIME_PICKUPS[id].filter(p => p.room === i).map(p => [p.object, at(i)])),
        };
    });
    return buildWorldMap(worldOf(id), rooms).levels.flatMap(l => l.layer.landmarks);
};

describe("a room the game's own map doesn't show yet", () => {
    it('PRIME-09: shows its pickups and elevators as nothing but a "?"', () => {
        const pins = pinsIn('tallon-overworld');
        expect(pins.length).toBe(PRIME_PICKUPS['tallon-overworld'].length + 5);
        for (const pin of pins) {
            if (!pin.revealWhen) throw new Error(`${pin.id} is always named`);
            const room = Number(pin.cell?.split('_').at(-1));
            const view = (rooms: readonly number[]) => (['found', 'left', 'all'] as const).map(level => spoilerView(level, { found: 'unmet', safe: evaluate(pin.revealWhen ?? { has: '' }, visited('tallon-overworld', rooms)), kind: 'find' }));
            expect(view([]), pin.id).toEqual(['withheld', 'masked', 'shown']);
            expect(view([room]), pin.id).toEqual(['shown', 'shown', 'shown']);
        }
    });

    it('PRIME-10: no pin wears a colour that is dark on the pack\'s ground', () => {
        const pins = [...pinsIn('tallon-overworld'), ...pinsIn('chozo-ruins')];
        expect(new Set(pins.map(p => p.tint))).toEqual(new Set(['orange', 'yellow', undefined]));
        const doors = doorPins(world, [room(0, [['any', 0], ['wave', 90]]), room(1, [['plasma', 180], ['ice', 270], ['missile', 360]])]);
        expect(doors.map(p => p.tint)).toEqual(doors.map(() => undefined));
        expect(doors.length).toBeGreaterThan(0);
    });

    it('PRIME-08: an elevator says the world it goes to', () => {
        const lifts = pinsIn('tallon-overworld').filter(p => p.category === 'elevators');
        expect(Object.fromEntries(lifts.map(p => [p.cell, p.label]))).toMatchObject({
            'tallon-overworld_14': 'Elevator to Chozo Ruins',
            'tallon-overworld_23': 'Elevator to Magmoor Caverns',
        });
    });

    it('PRIME-08: a world is told of from its elevator on, or once Samus has been in it', () => {
        const told = (state: GameState) => PRIME_WORLDS.filter(w => evaluate(worldTold(w), state) === 'met').map(w => w.id);
        expect(told(visited('tallon-overworld', [0]))).toEqual(['tallon-overworld']);
        expect(told(visited('tallon-overworld', [0, 23]))).toEqual(['tallon-overworld', 'magmoor-caverns']);
        expect(told(visited('impact-crater', [11]))).toEqual(['impact-crater']);
    });
});
