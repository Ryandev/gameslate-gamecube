import { describe, expect, it } from 'vitest';
import { doorsIn, roomsIn, walkBy, type Rooms } from './walk.js';

/* a hall with a wing either side: the yard is past the east wing, and past the west one but for a shield */
const rooms: Rooms = new Map([
    ['hall', { name: 'Hall', ways: [{ to: 'east', needs: ['key'] }, { to: 'west', needs: [] }] }],
    ['east', { name: 'East Wing', ways: [{ to: 'hall', needs: ['key'] }, { to: 'yard', needs: [] }] }],
    ['west', { name: 'West Wing', ways: [{ to: 'hall', needs: [] }, { to: 'yard', needs: ['bomb'] }] }],
    ['yard', { name: 'Yard', ways: [{ to: 'gate', needs: [] }] }],
    ['gate', { name: 'Yard Gate', ways: [] }],
]);
const walk = (by: readonly string[], ...held: string[]) => walkBy(rooms, { from: 'hall', to: 'gate', by, held: new Set(held) });

describe('ECHOES-17: a walk by the rooms a text names', () => {
    it('goes the shortest way that what is held opens, and says what it took', () => {
        expect(walk([], 'key')).toEqual({ rooms: ['east', 'yard', 'gate'], needs: new Set(['key']) });
        expect(walk(['Yard', 'West Wing'], 'key', 'bomb')?.rooms).toEqual(['west', 'yard', 'gate']);
        expect(walk([])).toBeUndefined();
    });

    it('has none by a room she would have to come back out of', () => {
        /* each room can be reached, and the end too: not on one way */
        expect(walk(['West Wing'], 'key')).toBeUndefined();
    });

    it('takes a longer name for itself, never for the one inside it', () => {
        expect(roomsIn('Past the Yard Gate.', rooms)).toEqual(['Yard Gate']);
        expect(roomsIn('Past the Yard Gate and the Yard.', rooms)).toEqual(['Yard Gate', 'Yard']);
    });

    it('knows a door by its look', () => {
        expect(doorsIn('A green shield and then a purple one; a black door.')).toEqual(['super-missile', 'seeker-launcher', 'dark-beam']);
    });
});
