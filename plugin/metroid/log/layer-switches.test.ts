import { describe, expect, it } from 'vitest';
import { goesForGood, switchesOf, type LayerSwitch } from './layer-switches.js';

const layer = (room: number, startsOn: boolean) => ({ room, layer: 2, startsOn });
const turn = (room: number, on: boolean): LayerSwitch => ({ room, layer: 2, on });

describe('PRIME-29, ECHOES-29: what the game takes away for good', () => {
    it.each([
        ['nothing turns it', [layer(1, true)], [], false],
        ['its layer is turned off', [layer(1, true)], [turn(1, false)], true],
        ['another room’s is', [layer(1, true)], [turn(2, false)], false],
        ['another layer of the room is', [layer(1, true)], [{ room: 1, layer: 3, on: false }], false],
        ['one of its two rooms keeps it', [layer(1, true), layer(2, true)], [turn(1, false)], false],
        ['both lose it', [layer(1, true), layer(2, true)], [turn(1, false), turn(2, false)], true],
        ['it goes and comes back', [layer(1, true)], [turn(1, false), turn(1, true)], false],
        ['it comes for a fight and goes after', [layer(1, false)], [turn(1, true), turn(1, false)], true],
        ['it comes and stays', [layer(1, false)], [turn(1, true)], false],
        ['the other room never has it', [layer(1, true), layer(2, false)], [turn(1, false)], true],
        ['it is never there', [layer(1, false)], [turn(1, false)], false],
    ])('%s: %#', (_, layers, switches, goes) => expect(goesForGood(layers, switches)).toBe(goes));

    it('turns a layer by what is sent to its controller, whatever layer that is on', () => {
        const turns = (m: string) => ({ on: true, off: false })[m];
        const links = [{ message: 'on', target: 5 }, { message: 'off', target: 5 | (3 << 26) }, { message: 'play', target: 5 }, { message: 'off', target: 6 }];
        expect(switchesOf([{ id: 5 | (1 << 26), room: 9, layer: 4 }], links, turns)).toEqual([{ room: 9, layer: 4, on: true }, { room: 9, layer: 4, on: false }]);
    });
});
