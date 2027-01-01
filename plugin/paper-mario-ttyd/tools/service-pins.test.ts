import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildArea, call, type FakeCommand } from '../fixtures/fake-files.js';
import { state } from '../fixtures/fake-state.js';
import { PEOPLE } from '../guide/people.js';
import { toMap } from '../units.js';
import { readRel } from './rel.js';
import { roomScripts } from './scripts.js';
import { servicePins, TRADERS } from './service-pins.js';
import { inBytes } from './step-pins.js';

const [STANDS, INN] = [0x80053158, 0x800f1944];
const pinsOf = (room: string, script: readonly FakeCommand[]) => {
    const rel = readRel(buildArea({ rooms: { [room]: 'enter' }, scripts: { enter: script }, inns: { inn: [30, 20, -50] } }));
    return servicePins({ room, rel, script: roomScripts(rel).get(room) ?? 0, file: new Map(), drawn: [], walked: [], pins: [] });
};
const stands = TRADERS.filter(t => t.room === 'tik_00').map((t, i) => call(STANDS, inBytes(t.who), 100 * i, 0, 10));

describe('where he can rest and trade', () => {
    it('TTYD-46: an inn is marked at its bed, and a room with none has none', () => {
        const [inn, ...more] = pinsOf('nok_01', [call(INN, { own: 'inn' })]);
        expect(more).toEqual([]);
        expect(inn).toMatchObject({ label: 'Inn', category: 'inns', spoilerFree: true, world: toMap('nok_01', [30, 20, -50]).map(n => Math.round(n * 10) / 10) });
        expect(pinsOf('nok_01', [call(STANDS, 'one', 0, 0, 0)])).toEqual([]);
    });

    it('TTYD-46: a trader is marked where they stand, by the name of the live one, once they are there', () => {
        const pins = pinsOf('tik_00', stands);
        expect(pins.map(p => [p.label, p.kind, p.world?.[0]])).toEqual([['Dazzle', 'npc', 0], ['Merluvlee', 'npc', 100]]);
        const from = TRADERS.find(t => t.label === 'Dazzle')?.from ?? 0;
        expect([from - 1, from].map(n => pins[0]?.revealWhen && evaluate(pins[0].revealWhen, state(n)))).toEqual(['unmet', 'met']);
        for (const t of TRADERS) expect([t.label, PEOPLE.some(p => p.name === t.label)]).toEqual([t.label, true]);
    });

    it('TTYD-46: a room whose trader can’t be found stops the build', () => {
        expect(() => pinsOf('tik_00', [call(STANDS, 'one', 0, 0, 0)])).toThrow('nowhere for Dazzle');
    });
});
