import { CollectibleEntrySchema, evaluate, type ActorFacts, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { toldByBook, type BookWorld } from '../fixtures/told-by-book.js';
import { LOG_SET, scanned } from '../log-book.js';
import { boss, creature, creaturePages, healthOf, roomsLine, shielded, unpictured, withBoss, type CreatureWords } from './creature-pages.js';
import { logRows, type LogPlaces } from './log-list.js';
import type { LogEntry, LogPlace } from './read-log.js';

type World = 'ship' | 'ruins' | 'snow' | 'end';
const at = (world: World, room: number, health?: number): LogPlace<World> => ({ world, room, at: [0, 0, 0], health, look: { file: 1 } });
const entry = (place: number, key: string, places: LogPlace<World>[], more: Partial<LogEntry<'creatures' | 'lore', World>> = {}): LogEntry<'creatures' | 'lore', World> => ({ id: place, place, key, title: key, group: 'creatures', places, goes: false, ...more });
const bit = (set: string, room: number) => ({ bit: { set, index: 0, mask: 1 << room } });
const PLACES: LogPlaces<'creatures' | 'lore', World> = {
    worlds: [{ id: 'ship', name: 'Ship' }, { id: 'ruins', name: 'Ruins' }, { id: 'snow', name: 'Snow' }, { id: 'end', name: 'The end' }],
    last: 'end',
    roomName: (world, room) => `${world} ${room}`,
    visited: (world, room) => bit(`visited.${world}`, room),
    groups: { creatures: 'Creature', lore: 'Lore' },
    left: { world: 'ship', says: 'No way back.' },
};
const state = (flagSets: Record<string, number[]>): GameState => ({ v: 2, gameId: 'made-up', buildId: null, phase: 'in_stage', provenance: { kind: 'process-memory', freshness: 'live', updatedAt: 1 }, locationId: 'ruins', position: null, objectives: {}, flags: {}, flagSets }) as unknown as GameState;

describe('PRIME-28, ECHOES-28: a creature’s page', () => {
    const LOG = [
        entry(0, 'Bat', [at('ruins', 1, 10), at('ruins', 1, 10), at('snow', 2, 10), at('end', 0, 10)]),
        entry(1, 'Queen 1', [at('ruins', 3, 400)], { title: 'Queen' }),
        entry(2, 'Queen 2', [at('ruins', 4, 500)], { title: 'Queen' }),
        entry(3, 'Core', [at('end', 1, 20)]),
        entry(4, 'Old tale', [at('ruins', 5)], { group: 'lore' }),
    ];
    const WORDS: CreatureWords[] = [creature('Bat', 'Shoot it.'), { of: ['Queen 1', 'Queen 2'], title: 'The Queen', how: 'Hit her.', isBoss: true }, shielded('Core', 'Leave it.')];

    it('says where it lives in the first world she can meet it in, and of the others only that there are more', () => {
        const pages = creaturePages(WORDS, LOG, PLACES);
        expect(pages['bat']).toMatchObject({ name: 'Bat', where: ['Ruins: ruins 1', 'And in places further on'], hp: 10, tip: 'Shoot it.', picture: 'creature-bat', filters: { area: ['ruins', 'snow'] } });
        expect(pages['core']?.where).toEqual(['The end: end 1']);
    });

    it('makes one page of a boss’s forms, with no one number for them', () => {
        const page = creaturePages(WORDS, LOG, PLACES)['the_queen'];
        expect(page).toMatchObject({ where: ['Ruins: ruins 3 and ruins 4'], filters: { kind: ['boss'] } });
        expect(page).not.toHaveProperty('hp');
    });

    it('gives no health where the disc’s is not what beats it, and no picture where it shows nothing', () => {
        expect(creaturePages(WORDS, LOG, PLACES)['core']).not.toHaveProperty('hp');
        expect(creaturePages([unpictured(creature('Bat', 'x'))], LOG, PLACES)['bat']).not.toHaveProperty('picture');
    });

    it.each([
        ['nowhere near', {}, 'unmet'],
        ['scanned', { [LOG_SET]: [1] }, 'met'],
        ['been to a room it lives in', { 'visited.snow': [4] }, 'met'],
    ])('is named once it is met: %s', (_, flags, expected) => {
        const all = { [LOG_SET]: [0], 'visited.ship': [0], 'visited.ruins': [0], 'visited.snow': [0], 'visited.end': [0], ...flags };
        const seen = creaturePages(WORDS, LOG, PLACES)['bat']?.seenWhen;
        expect(seen && evaluate(seen, state(all))).toBe(expected);
    });

    it('keeps a later fight to itself: not told of, and not met by walking through its room', () => {
        const met = bit('visited.end', 0);
        const late = { 'Queen 2': met };
        const both = creaturePages([{ of: ['Queen 1', 'Queen 2'], title: 'Queen', how: 'x', late }], LOG, PLACES)['queen'];
        expect(both?.where).toEqual(['Ruins: ruins 3']);
        expect(both?.seenWhen).toEqual({ any: [scanned(1), scanned(2), bit('visited.ruins', 3), met] });
        const alone = creaturePages([{ ...boss('Queen 2', 'x'), late }], LOG, PLACES)['queen'];
        expect(alone).toMatchObject({ where: ['Ruins: ruins 4'], seenWhen: { any: [scanned(2), met] } });
    });

    it('names no room called by a boss but on his own page, nor one of the other half while there is a first', () => {
        const king = { ...PLACES, roomName: (_: World, room: number) => (room === 1 ? 'Lair of the King' : `room ${room}`), isLater: (_: World, room: number) => room > 3 };
        const pages = creaturePages([boss('King', 'x'), creature('Rat', 'x'), creature('Shade', 'x')], [entry(1, 'King', [at('ruins', 1), at('ruins', 2)]), entry(2, 'Rat', [at('ruins', 1), at('ruins', 2), at('ruins', 4)]), entry(3, 'Shade', [at('ruins', 4), at('snow', 2)])], king);
        expect([pages['king']?.where, pages['rat']?.where, pages['shade']?.where]).toEqual([['Ruins: Lair of the King and room 2'], ['Ruins: room 2', 'And in places further on'], ['In more than one world']]);
    });

    it('meets a form that waits for its scan by that alone', () => {
        const page = creaturePages([{ ...boss('Queen 2', 'x'), late: { 'Queen 2': 'scanned' } }], LOG, PLACES)['queen'];
        expect(page?.seenWhen && [evaluate(page.seenWhen, state({ [LOG_SET]: [0], 'visited.ruins': [0xff] })), evaluate(page.seenWhen, state({ [LOG_SET]: [4], 'visited.ruins': [0] }))]).toEqual(['unmet', 'met']);
    });

    it('fails on words for what the disc has not', () => expect(() => creaturePages([creature('Cat', 'x')], LOG, PLACES)).toThrow('lacks Cat'));

    it.each([
        ['one number on all', [20, 20, 20], undefined, 20],
        ['one that differs in a scene', [20, 20, 20, 20, 20, 1], undefined, 20],
        ['two kinds of it', [20, 20, 40], undefined, undefined],
        ['what nobody set', [5, 5], 5, undefined],
        ['what no shot is meant to beat', [1e6], undefined, undefined],
        ['none', [], undefined, undefined],
    ])('reads its health: %s', (_, all, unset, expected) => {
        expect(healthOf(all.map(hp => at('ruins', 0, hp)), unset)).toBe(expected);
    });

    it.each([
        [['a'], 'a'],
        [['a', 'b', 'a'], 'a and b'],
        [['a', 'b', 'c', 'd'], 'a, b, c and d'],
        [['a', 'b', 'c', 'd', 'e'], 'a, b, c and 2 more'],
    ])('names rooms %j as "%s"', (names, line) => expect(roomsLine(names)).toBe(line));
});

describe('PRIME-06, ECHOES-11: what the pages and the rows tell', () => {
    const worlds: BookWorld[] = [
        { visited: 'visited.ruins', name: 'Ruins', rooms: [{ index: 1, name: 'Hall' }, { index: 2, name: 'Dark Hall', dark: true }] },
        { visited: 'visited.snow', name: 'Snow', rooms: [{ index: 1, name: 'Cave' }] },
    ];
    const seenWhen = bit('visited.ruins', 1);
    const tells = (facts: ActorFacts, items: string[] = ['Hot Eye']) => toldByBook({ pages: [{ name: 'Bat', seenWhen, ...facts }, { name: 'King', seenWhen: bit('visited.snow', 1), filters: { kind: ['boss'] } }], rows: [] }, worlds, items);

    it.each([
        ['a later world', { where: ['Ruins: Hall', 'Snow: Nook'] }],
        ['a later room', { where: ['Ruins: Hall and Cave'] }],
        ['a room of the other half', { where: ['Ruins: Hall and Dark Hall'] }],
        ['an item', { tip: 'The Hot Eye shows it.' }],
        ['a boss not met', { tip: 'The King keeps it.' }],
    ])('finds %s', (_, facts) => expect(tells(facts)).toHaveLength(1));

    it('lets what she has seen be said, and a row’s name too', () => {
        expect(tells({ where: ['Ruins: Hall', 'And in places further on'], tip: 'Shoot it.' })).toEqual([]);
        expect(tells({ name: 'Hot Eye Bat', tip: 'Weak to the Hot Eye.' })).toEqual([]);
        expect(toldByBook({ pages: [{ name: 'King', seenWhen: bit('visited.snow', 1), filters: { kind: ['boss'] } }], rows: [{ id: 'a', name: 'King', revealWhen: seenWhen }] }, worlds, [])).toHaveLength(1);
    });
});

describe('PRIME-29, ECHOES-29: the log book’s list', () => {
    const LOG = [
        entry(9, 'Queen 2', [at('ruins', 4)], { title: 'Queen' }),
        entry(2, 'Queen 1', [at('ruins', 3)], { title: 'Queen' }),
        entry(1, 'Bat', [at('ship', 0), at('snow', 2)]),
        entry(3, 'Rat', [at('ship', 0)]),
        entry(4, 'Old tale', [at('ruins', 5)], { group: 'lore' }),
    ];
    const rows = logRows(LOG, [boss('Queen 1', 'x')], PLACES);
    const row = (id: string) => rows.find(r => r.id === id);

    it('says what each is, where, and what can’t be had later', () => {
        for (const r of rows) expect(CollectibleEntrySchema.safeParse(r).success).toBe(true);
        expect(row('log-1')).toMatchObject({ name: 'Bat', locationId: 'snow', where: 'Creature. Ship: ship 0. And in places further on.' });
        expect(row('log-3')?.where).toBe('Creature. Only in ship 0. No way back.');
        expect(row('log-2')?.where).toBe('Creature. Only in ruins 3. Scan it in the fight: it isn’t there after.');
        expect(row('log-4')?.where).toBe('Lore. Only in ruins 5.');
        const gone = logRows([entry(1, 'Bat', [at('ruins', 3)], { goes: true }), entry(2, 'Queen', [at('ruins', 4)], { goes: true }), entry(3, 'Rat', [at('ship', 0)], { goes: true })], [boss('Queen', 'x')], PLACES);
        expect(gone.map(r => r.where)).toEqual(['Creature. Only in ruins 3. It may not be there later: scan it when you see it.', 'Creature. Only in ruins 4. Scan it in the fight: it isn’t there after.', 'Creature. Only in ship 0. No way back.']);
        expect(logRows([entry(1, 'Chick', [at('ruins', 3)])], [withBoss('Chick', 'x')], PLACES)[0]?.where).toBe('Creature. Only in ruins 3. Best scanned in the fight there: it may not come again.');
    });

    it('opens the Map on the one room a thing is in', () => expect([row('log-4')?.mapCell, row('log-1')?.mapCell]).toEqual(['ruins_5', undefined]));

    it('ticks by the scan, and has its name once she has been to a room of it', () => {
        expect(row('log-9')?.collectedBy).toEqual({ bit: { set: LOG_SET, index: 1, mask: 2 } });
        expect(row('log-3')?.revealWhen).toEqual({ any: [bit('visited.ship', 0)] });
        expect(row('log-4')?.revealWhen).toEqual({ any: [bit('visited.ruins', 5)] });
    });

    it('keeps a boss’s name until she has met it: in a room she walked through before, and on a text that tells of it', () => {
        const met = bit('visited.end', 0);
        const named = logRows([entry(1, 'King', [at('ruins', 3)]), entry(2, 'King', [at('snow', 2)], { group: 'lore', key: 'tale' })], [{ ...boss('King', 'x'), late: { King: met } }], PLACES);
        expect(named.map(r => r.revealWhen)).toEqual([{ any: [met] }, { any: [met] }]);
    });
});
