import { GameStateSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TTYD_CHARACTER as N, TTYD_SEQUENCE as SEQ } from './addresses.js';
import { fakeTtydMem1, fakeTtydMemory, type FakeCharacter, type FakeTtyd } from './fixtures/fake-ttyd.js';
import { TATTLED } from './flags.js';
import { FOE_TITLES, foeKey } from './guide/foe-names.js';
import { BOSSES } from './guide/foes.js';
import { CAST, PEOPLE, WHO_IS_WHO } from './guide/people.js';
import { REACHED_AT } from './guide/reached.js';
import { NOT_MET } from './live.js';
import { readTtydRaw, ttydState } from './source.js';
import { toMap } from './units.js';

function decode(f: FakeTtyd) {
    const raw = readTtydRaw(fakeTtydMemory(fakeTtydMem1(f)));
    if (!raw) throw new Error('no read');
    return GameStateSchema.parse(ttydState(raw, 1));
}
const rowOf = (name: string): number => PEOPLE.find(p => p.name === name)?.rows[0] ?? NaN;
const calledOf = (name: string): string => PEOPLE.find(p => p.name === name)?.called ?? '';
const named = (f: FakeTtyd): string[] => (decode(f).npcs ?? []).map(n => n.label);

describe('the people of a room', () => {
    const merlon: FakeCharacter = { row: rowOf('Merlon'), at: [-320, 5, -205], talks: true };

    it('TTYD-34: someone he can talk to stands on the Map by name, where the game has them', () => {
        const [x, y, z] = toMap('gor_02', [-320, 5, -205]);
        const [person, ...others] = decode({ map: 'gor_02', characters: [{ at: [0, 0, 0] }, merlon] }).npcs ?? [];
        expect(others).toEqual([]);
        expect(person).toMatchObject({ id: 'person-1', label: 'Merlon', x, y, roomId: 0 });
        expect(person?.z).toBeCloseTo(z);
    });

    it.each<[string, Partial<FakeCharacter>]>([
        ['has nothing to say', { talks: false }],
        ['is put away under the stage', { at: [0, -1000, 0] }],
        ['isn’t drawn', { flags: 0x80 }],
        ['is hidden', { flags: 0x800 }],
        ['is a foe', { flags: N.enemy }],
        ['is nobody with a name', { row: 2 }],
        ['is of no kind', { row: undefined }],
    ])('TTYD-34: nobody who %s', (_, change) => {
        expect(named({ map: 'gor_02', characters: [merlon] })).toEqual(['Merlon']);
        expect(decode({ map: 'gor_02', characters: [{ ...merlon, ...change }] }).npcs).toEqual([]);
    });

    it('TTYD-34: of several who look alike each has their own name, and only in their own room', () => {
        const goomba = (called: string): FakeCharacter => ({ row: rowOf('Goomther'), called, at: [0, 0, 0], talks: true });
        const characters = [goomba(calledOf('McGoomba')), goomba(calledOf('Goomther')), goomba('0102')];
        expect(named({ map: 'gor_01', characters })).toEqual(['McGoomba', 'Goomther']);
        expect(named({ map: 'tik_00', characters })).toEqual([]);
    });

    it('TTYD-34: whose name is the secret of the chapter has none until Mario has found it out', () => {
        const characters = [{ row: rowOf('Doopliss'), at: [0, 0, 0], talks: true } as const];
        expect(named({ map: 'jin_04', story: 208, characters })).toEqual([]);
        expect(named({ map: 'jin_04', story: 209, characters })).toEqual(['Doopliss']);
    });

    it('TTYD-34: no two share a place in the game’s table', () => {
        const keys = PEOPLE.flatMap(p => p.rows.map(row => [row, p.room, p.called].join(' ')));
        expect(new Set(keys).size).toBe(keys.length);
        expect(new Set(PEOPLE.map(p => p.name)).size).toBe(PEOPLE.length);
        /* one without a room or a name of their own has the row alone */
        const alone = PEOPLE.filter(p => p.room === undefined).flatMap(p => p.rows);
        expect(PEOPLE.filter(p => p.room !== undefined).filter(p => p.rows.some(r => alone.includes(r)))).toEqual([]);
    });
});

describe('who is who', () => {
    it('TTYD-35: each of the cast waits for the story to bring Mario to them, in that order', () => {
        const waits = CAST.map(p => p.met);
        expect(waits).toEqual([...waits].sort((a, b) => a - b));
        expect(WHO_IS_WHO.entries).toHaveLength(CAST.length);
        const told = CAST.filter(p => p.known || p.met === 0).map(p => p.name);
        expect(told).toEqual(['Princess Peach', 'Goombella', 'Zess T.', 'Merlon', 'Merluvlee', 'Dazzle', 'Luigi']);
        WHO_IS_WHO.entries.forEach((entry, i) => expect(entry.revealWhen).toEqual(told.includes(entry.title) ? undefined : { counter: 'story', gte: waits[i] }));
    });

    it('TTYD-35: nobody is told of before the story has come to where they are', () => {
        const early = PEOPLE.filter(p => p.room !== undefined && p.met < (REACHED_AT.get(p.room) ?? 0)).map(p => p.name);
        /* the town under the town can be walked into long before the story goes there, and a job on the board names her */
        expect(early).toEqual(['Eddie the Mask', 'Lahla']);
    });
});

describe('the foes of a room', () => {
    const goomba: FakeCharacter = { at: [40, 0, 10], flags: N.enemy, unit: 1 };

    it('TTYD-36: one that walks about is on the Map, and has no name before Goombella has told of it', () => {
        const foes = (flags: number[]) => decode({ map: 'hei_02', flags, characters: [goomba] }).enemies;
        expect(foes([TATTLED + 2])).toMatchObject([{ id: 'foe-0', label: NOT_MET, x: 40 }]);
        expect(foes([TATTLED + 2])?.[0]).not.toHaveProperty('notes');
        expect(foes([TATTLED + 1])).toMatchObject([{ label: 'Goomba', notes: 'goomba' }]);
    });

    it('TTYD-36: none that is put away, hidden, or has no fight', () => {
        for (const change of [{ at: [0, -1000, 0] }, { flags: N.enemy | 0x800 }, { unit: undefined }, { flags: 0 }] as const) {
            expect(decode({ map: 'hei_02', characters: [{ ...goomba, ...change }] }).enemies).toEqual([]);
        }
    });

    const fight = { map: 'hei_02', sequence: SEQ.battle, battle: { hp: 9, fp: 4 }, characters: [{ at: [5, 0, 0], talks: true, row: rowOf('Merlon') }, goomba], metAs: 1 } as const;
    it('TTYD-37: in a battle the foes stand where the one he ran into stood, each with the health it has left', () => {
        const state = decode({ ...fight, flags: [TATTLED + 1], foes: [{ unit: 1, hp: [1, 2], at: [70, 0, 0] }, { unit: 14, hp: [-1, 4], at: [110, 30, 0] }] });
        expect(state.npcs).toEqual([]);
        expect(state.enemies).toMatchObject([
            { id: 'fighter-8', label: 'Goomba', x: 40, health: { left: 1, full: 2 } },
            { id: 'fighter-9', label: NOT_MET, x: 80, health: { left: 0, full: 4 } },
        ]);
    });

    it('TTYD-37: a fight with nobody of the room is beside Mario, and only foes are in it', () => {
        const state = decode({ ...fight, metAs: undefined, at: [200, 0, 0], foes: [{ unit: 1, hp: [2, 2], side: 0 }, { unit: 2, hp: [2, 2], side: 2 }, { unit: 9, hp: [7, 7] }, { unit: 3, hp: [2, 2] }] });
        /* number 9 is a part of a boss: the log has no page for it */
        expect(state.enemies).toMatchObject([{ id: 'fighter-11', x: 200 }]);
    });

    it('TTYD-37: a boss says so, and has no name until it is met', () => {
        const boss = BOSSES.find(b => b.unit === 23);
        const state = decode({ ...fight, foes: [{ unit: boss?.unit ?? 0, hp: [18, 20] }] });
        expect(state.enemies).toMatchObject([{ label: NOT_MET, boss: true }]);
    });

    it('TTYD-36: every boss is among the log’s foes, and each foe has a card of its own', () => {
        expect(BOSSES.filter(b => !FOE_TITLES.has(b.unit))).toEqual([]);
        expect(new Set([...FOE_TITLES.values()].map(foeKey)).size).toBe(FOE_TITLES.size);
    });
});
