import { isPinHidden, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { areaBit, visitedSet } from '../source.js';
import { PRIME_WORLDS } from '../worlds.js';
import { doorPins, type PlacedRoom } from './area-map.js';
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
