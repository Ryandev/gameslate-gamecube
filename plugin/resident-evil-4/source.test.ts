import { collectibleRowStatus, evaluate, GameStateSchema, type Condition } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { RE4_OFFSETS as O, RE4_STEP, RE4_SYMBOLS } from './addresses.js';
import { fakeRe4Mem1, fakeRe4Memory, type FakeRe4 } from './fixtures/fake-re4.js';
import { collectibles } from './guide/treasures.js';
import { doneIn, doorOpened, STORY_SET, told } from './marks.js';
import { enteredFlag, furnitureSet, SEVERAL_MAPS, shotBit } from './rooms.js';
import { re4Source, re4State, readRe4Raw } from './source.js';
import { takenWhen } from './tools/pins.js';
import { spotId } from './units.js';

function decode(f: FakeRe4 = {}) {
    const raw = readRe4Raw(fakeRe4Memory(fakeRe4Mem1(f)));
    if (!raw) throw new Error('no read');
    const state = re4State(raw, 1);
    GameStateSchema.parse(state);
    return state;
}

const met = (condition: Condition | undefined, f: FakeRe4) => condition && evaluate(condition, decode(f));

describe('phase and place', () => {
    it.each([
        ['before the game has its globals', { game: false }, 'title', 'menus'],
        ['before it has its rooms’ records, a boot’s first moments', { rooms: [] }, 'title', 'menus'],
        ['the title', { step: RE4_STEP.start }, 'title', 'menus'],
        ['going into a room', { step: RE4_STEP.enter }, 'loading', 'r101'],
        ['the room being made ready', { step: RE4_STEP.prepare }, 'loading', 'r101'],
        ['leaving it', { step: RE4_STEP.leave }, 'loading', 'r101'],
        ['no player yet', { at: null }, 'loading', 'r101'],
        ['play', {}, 'in_stage', 'r101'],
        ['play in another room', { room: 0x20b }, 'in_stage', 'r20b'],
        ['the options over play', { step: RE4_STEP.options }, 'paused', 'r101'],
        ['the ending', { step: RE4_STEP.ending }, 'menu', 'menus'],
        ["a side game's room", { room: 0x404 }, 'menu', 'menus'],
    ] as const)('REFOUR-10: %s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        const played = phase === 'in_stage' || phase === 'paused';
        expect(state.position !== null).toBe(played);
        /* a load keeps what is held and told: the app would otherwise forget it at every door */
        const known = played || phase === 'loading';
        expect(state.counters !== undefined).toBe(known);
        expect(state.flags[enteredFlag(0x101)] !== undefined).toBe(known);
        expect(state.flagSets?.[STORY_SET] !== undefined).toBe(known);
    });
});

it('REFOUR-10: either disc is read, each by the build id Mabel gives it', () => {
    expect([...re4Source.supportedBuildIds.keys()]).toEqual(['G4BE08.00', 'G4BE08.00.d2']);
});

describe('the player', () => {
    it.each([
        ['ahead', 0, 0],
        ['a quarter round', Math.PI / 2, 90],
        ['the other way', -Math.PI / 2, 270],
        ['more than once round', 2.5 * Math.PI, 90],
    ])('REFOUR-11: where, on the map’s scale, turned %s', (_, turn, headingDeg) => {
        const { position } = decode({ at: [12340, -560, -78900], turn, room: 0x309 });
        expect(position).toMatchObject({ x: 1234, y: -56, z: -7890, roomId: 0x309 });
        expect(position?.headingDeg).toBeCloseTo(headingDeg);
    });

    it('REFOUR-18: which few metres they are in, in a room with several maps', () => {
        const spot = (at: [number, number, number], room = 0x101) => decode({ at, room }).position?.roomId;
        expect(SEVERAL_MAPS.has(0x101)).toBe(true);
        expect(spot([12340, -560, -78900])).toBe(spotId([1234, -56, -7890]));
        expect(new Set([spot([1, 1, 1]), spot([3001, 1, 1]), spot([1, 2001, 1]), spot([1, 1, 3001]), spot([-1, 1, 1])]).size).toBe(5);
        expect(spot([2999, 1999, 2999])).toBe(spot([1, 1, 1]));
    });

    it('REFOUR-12: health, money and chapters, apart from the partner’s health', () => {
        expect(decode({ health: [870, 1600], pesetas: 123_456, chapter: 7 }).counters).toMatchObject({ health: 870, healthMax: 1600, pesetas: 123_456, chaptersDone: 7 });
    });

    it('REFOUR-12: played as Ashley, the health stays the one on screen: the game swaps the two', () => {
        expect(decode({ health: [900, 1200], partnerHealth: [1800, 2400], character: 1 }).counters).toMatchObject({ health: 900, healthMax: 1200 });
    });

    it('a last blow under nothing is no health', () => {
        expect(decode({ health: [-20 & 0xffff, 1600] }).counters?.['health']).toBe(0);
    });

    it('REFOUR-12: adds up what lies in the case and in the guns, and leaves out empty places and another’s case', () => {
        const held = [
            { no: 0x04, count: 30 },
            { no: 0x04, count: 12 },
            { no: 0x04, count: 7, flags: 0 },
            { no: 0x04, count: 5, owner: 1 },
            { no: 0x26, count: 1, loaded: 9 },
            { no: 0x2c, count: 1, owner: 1, loaded: 6 },
        ];
        const state = decode({ held });
        expect(state.counters).toMatchObject({ handgunAmmo: 51, shotgunShells: 0 });
        expect(state.inventory).toEqual(['red9']);
        expect(decode({ held, character: 1 })).toMatchObject({ inventory: ['shotgun'], counters: { handgunAmmo: 5, shotgunShells: 6 } });
    });
});

describe('what the save says of the rooms', () => {
    const rooms = [
        { room: 0x100, entered: 0x40 },
        { room: 0x101, entered: 0, taken: [0, 0b0010_0000], furniture: [0, 0, 0, 1] },
        { room: 0x404, entered: 0x80 },
    ];

    it('REFOUR-13: which were entered, by any of the ways in, and none that isn’t the story’s', () => {
        const entered = Object.entries(decode({ rooms }).flags).filter(([flag]) => flag.startsWith('entered.'));
        expect(Object.fromEntries(entered)).toEqual({ [enteredFlag(0x100)]: true, [enteredFlag(0x101)]: false });
    });

    it('REFOUR-14: an item with a bit of its own is taken by that bit alone', () => {
        /* flag 37 is the sixth bit from the top of the fifth byte */
        const taken = takenWhen(0x101, { takenFlag: 37, roomFlag: 10 });
        expect(met(taken, { taken: [0, 0, 0, 0, 0b0000_0100], rooms: [{ room: 0x101 }] })).toBe('met');
        expect(met(taken, { taken: [0xff, 0xff, 0xff, 0xff, 0b1111_1011], rooms })).toBe('unmet');
    });

    it('REFOUR-14: an item without one by the room’s bit, in its own room', () => {
        expect(met(takenWhen(0x101, { takenFlag: 0, roomFlag: 10 }), { rooms })).toBe('met');
        expect(met(takenWhen(0x101, { takenFlag: 0, roomFlag: 11 }), { rooms })).toBe('unmet');
        expect(met(takenWhen(0x100, { takenFlag: 0, roomFlag: 10 }), { rooms })).toBe('unmet');
    });

    it('REFOUR-14: an item with neither is never said to be taken or not', () => {
        expect(takenWhen(0x101, { takenFlag: 0, roomFlag: 0 })).toBeUndefined();
    });

    it('REFOUR-21: a room’s own marks, in its own set', () => {
        const marked = { rooms: [{ room: 0x211, flags: [0b0100_0000, 0, 0, 0b0000_0001] }, { room: 0x212 }] };
        expect([0, 1, 2, 31].map(flag => met(doneIn(0x211, flag), marked))).toEqual(['unmet', 'met', 'unmet', 'met']);
        expect(met(doneIn(0x212, 1), marked)).toBe('unmet');
    });

    it('REFOUR-15: a medallion that was shot, by its own number', () => {
        const shot = (no: number): Condition => ({ bit: { set: furnitureSet(0x101), ...shotBit(no) } });
        expect(met(shot(1), { rooms })).toBe('met');
        expect(met(shot(0), { rooms })).not.toBe('met');
    });
});

describe('REFOUR-24: the medallions’ list', () => {
    const FARM = [0x103, 0x113] as const;
    const CHURCH = [0x108, 0x118] as const;
    const CASTLE = 0x200;
    const shotAt = (piece: number): number[] => Array.from({ length: shotBit(piece).index + 1 }, (_, i) => (i === shotBit(piece).index ? shotBit(piece).mask : 0));
    /* as the game has them from its first moment: a record for every room, nothing marked */
    const roomsWith = (entered: readonly number[], furniture: Readonly<Record<number, number[]>> = {}) =>
        [0x101, ...FARM, ...CHURCH, CASTLE].map(room => ({ room, entered: entered.includes(room) ? 0x80 : 0, furniture: furniture[room] ?? [] }));
    /* a letter a row, the farm's seven then the church's eight: shot, left, gone from the list, not known */
    const LETTER = { collected: 'S', missing: 'l', untracked: '?' } as const;
    const rows = (f: FakeRe4): string => {
        const state = decode(f);
        const list = collectibles.find(c => c.id === 'medallions')?.entries;
        if (!list) throw new Error('no list of medallions');
        return list
            .map(e => collectibleRowStatus(e, state))
            .map(s => (s ? LETTER[s] : '-'))
            .join('');
    };
    const NIGHT = [0x101, ...FARM, ...CHURCH];

    it.each([
        ['a new game', roomsWith([0x101]), 'lllllllllllllll'],
        ['on the farm by day', roomsWith([0x101, 0x103]), 'lllllllllllllll'],
        ['by night, none shot', roomsWith(NIGHT), 'lllllllllllllll'],
        ['one shot by day, the night’s rooms untouched', roomsWith([0x101, 0x103], { 0x103: shotAt(16) }), 'lSlllllllllllll'],
        ['one shot by night, the day’s rooms untouched', roomsWith(NIGHT, { 0x118: shotAt(4) }), 'lllllllSlllllll'],
        ['the village left, none shot: all fifteen go', roomsWith([...NIGHT, CASTLE]), '---------------'],
        ['the village left with two shot: they stay, the thirteen never shot go', roomsWith([...NIGHT, CASTLE], { 0x103: shotAt(15), 0x118: shotAt(4) }), 'S------S-------'],
    ])('says of each that it is shot, left or gone: %s', (_, rooms, expected) => {
        expect(rows({ rooms })).toBe(expected);
    });

    it('says nothing of a room the game has no record of: that isn’t “none shot”', () => {
        expect(rows({ rooms: roomsWith([0x101]).filter(r => r.room !== 0x113) })).toBe('???????llllllll');
    });

    it('rooms that can’t be read are no sample, never “none shot”', () => {
        const mem = fakeRe4Mem1({ rooms: roomsWith([0x101]) });
        const records = new DataView(mem.buffer).getUint32(RE4_SYMBOLS.rooms - 0x80000000 + O.rm_records);
        expect(readRe4Raw(fakeRe4Memory(mem))).not.toBeNull();
        expect(readRe4Raw(fakeRe4Memory(mem, address => address === records))).toBeNull();
    });
});

describe('REFOUR-16: a read that fails drops the whole sample', () => {
    const f: FakeRe4 = { rooms: [{ room: 0x101, entered: 0x80 }], held: [{ no: 4, count: 3 }], foes: [{ kind: 0x12 }, { kind: 0x22 }] };
    const mem = fakeRe4Mem1(f);
    const addresses: number[] = [];
    readRe4Raw(fakeRe4Memory(mem, address => (addresses.push(address), false)));

    it('reads the globals, the case, the rooms, the player and each enemy', () => {
        expect(new Set(addresses).size).toBeGreaterThanOrEqual(18);
    });

    it.each([...new Set(addresses)].map(a => [`0x${a.toString(16)}`, a] as const))('%s', (_, blocked) => {
        expect(readRe4Raw(fakeRe4Memory(mem, address => address === blocked))).toBeNull();
        /* and the next one is whole */
        expect(readRe4Raw(fakeRe4Memory(mem))).toMatchObject({ room: 0x101, held: [{ no: 4, count: 3 }] });
    });

    it('a pointer that leads out of the console’s memory is a failed read, not a crash', () => {
        const wild = mem.slice();
        new DataView(wild.buffer).setUint32(0x2b3044, 0x12345678);
        expect(readRe4Raw(fakeRe4Memory(wild))).toBeNull();
    });

    it('a list longer than the game has is no list', () => {
        const wild = mem.slice();
        new DataView(wild.buffer).setUint32(0x2138fc, 100_000);
        expect(() => readRe4Raw(fakeRe4Memory(wild))).toThrow(/100000 places/);
    });
});

it('a session polls the memory it was given', () => {
    const session = re4Source.createSession(fakeRe4Memory(fakeRe4Mem1({ pesetas: 9 })));
    expect(session?.poll()).toMatchObject({ counters: { pesetas: 9 } });
    session?.close();
});

describe('REFOUR-22: what is held and found', () => {
    it('keys and treasures are held like guns, a treasure counted', () => {
        const state = decode({ held: [{ no: 0x3b, count: 1 }, { no: 0x57, count: 2 }, { no: 0x57, count: 1 }, { no: 0x68, count: 1 }] });
        expect(state.inventory).toEqual(['insignia-key', 'beerstein-w-g-r-y', 'spinel']);
        expect(state.counters).toMatchObject({ 'held-spinel': 3, 'held-beerstein': 0 });
    });

    it('herbs that were mixed count as one kind', () => {
        expect(decode({ held: [{ no: 0x06, count: 1 }, { no: 0x12, count: 1 }, { no: 0x15, count: 1 }] }).counters).toMatchObject({ greenHerbs: 1, mixedHerbs: 2 });
    });

    it('a medallion shot by day or by night is one, and another room’s furniture none', () => {
        const shot = (...pieces: number[]): number[] => Array.from({ length: 64 }, (_, i) => (pieces.some(no => shotBit(no).index === i) ? 1 : 0));
        const every = shot(...Array.from({ length: 32 }, (_, i) => i));
        const medallions = (...rooms: [room: number, furniture: number[]][]) => decode({ rooms: rooms.map(([room, furniture]) => ({ room, furniture })) }).counters?.['medallions'];
        expect(medallions([0x103, shot(15)])).toBe(1);
        expect(medallions([0x113, shot(15)])).toBe(1);
        expect(medallions([0x103, shot(15)], [0x113, shot(15)])).toBe(1);
        expect(medallions([0x103, every], [0x118, every])).toBe(15);
        expect(medallions([0x103, shot(14)], [0x108, shot(3)], [0x101, every])).toBe(0);
    });

    it('treasures found are counted by the game’s own list, sold or not', () => {
        /* flags 6 (the village's) and 37 (the castle's) */
        expect(decode({ taken: [0b0000_0010, 0, 0, 0, 0b0000_0100] }).counters).toMatchObject({ treasuresVillage: 1, treasuresCastle: 1, treasuresIsland: 0 });
    });

    it('the story’s marks and the doors’ are read apart', () => {
        const at = { story: [0b0100_0000], doors: [0b0010_0000] };
        expect([met(told(1), at), met(told(2), at), met(doorOpened(1), at), met(doorOpened(2), at)]).toEqual(['met', 'unmet', 'unmet', 'met']);
    });
});
