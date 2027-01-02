import { evaluate, GameStateSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { APP_STATE, FILE_STAGE, MEM1_START, SUNSHINE_SYMBOLS } from './addresses.js';
import { fakeSunshineMem1, fakeSunshineMemory, type FakeSunshine } from './fixtures/fake-sunshine.js';
import { blueCoinFlag, FLAG_BYTES, flagSet, NOZZLE, nozzleFlag, visitedFlag, YOSHI } from './flags.js';
import { readSunshineRaw, sunshineState } from './source.js';
import { AREA } from './stages.js';

function decode(f: FakeSunshine = {}): GameState {
    const raw = readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1(f)));
    if (!raw) throw new Error('no read');
    const state = sunshineState(raw, 1);
    GameStateSchema.parse(state);
    return state;
}

describe('phase and place', () => {
    it.each([
        ['the logos', { app: APP_STATE.logo }, 'title', 'menus'],
        ['choosing a file', { running: [FILE_STAGE, 0] }, 'title', 'menus'],
        /* as the running game has it: the plaza's pointers still there, and no episode chosen yet */
        ['choosing an episode', { app: APP_STATE.episodes, going: [2, 255], running: [1, 5] }, 'menu', 'menus'],
        ['a film', { app: APP_STATE.movie }, 'menu', 'menus'],
        ['on the way to a stage', { running: null, going: [3, 1] }, 'loading', 'ricco-harbor'],
        ['a stage half made', { running: [3, 1], ready: false }, 'loading', 'ricco-harbor'],
        ['no Mario yet', { at: null }, 'loading', 'bianco-hills'],
        ['play', {}, 'in_stage', 'bianco-hills'],
        ['the plaza', { running: [1, 8] }, 'in_stage', 'delfino-plaza'],
        ['the plaza under water', { running: [1, 9] }, 'in_stage', 'delfino-plaza-flooded'],
        ['inside the hotel', { running: [7, 2] }, 'in_stage', 'hotel-delfino'],
        ['a stage no game reaches', { running: [12, 0] }, 'menu', 'menus'],
    ] as const)('SUNSHINE-10: %s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        expect(state.position !== null).toBe(phase === 'in_stage');
        expect(state.counters !== undefined).toBe(phase === 'in_stage');
    });

    it('SUNSHINE-10: the stage that runs says where he is, not the one the game goes to next', () => {
        expect(decode({ running: [2, 0], going: [3, 0] }).locationId).toBe('bianco-hills');
    });
});

describe('the player', () => {
    it('SUNSHINE-11: stands where the game has him, turned the way he faces', () => {
        expect(decode({ at: [-1234.5, 80, 4321], facing: 0x4000 }).position).toEqual({ x: -1234.5, y: 80, z: 4321, headingDeg: 90, roomId: 0 });
        /* the game keeps the angle with a sign: a quarter the other way is three quarters round */
        expect(decode({ facing: -0x4000 }).position?.headingDeg).toBe(270);
    });

    it('SUNSHINE-12: his health, water, lives and what he has found, each its own', () => {
        expect(decode({ health: 5, water: [640, 1200], nozzle: 1, lives: 11, shines: 23, blueCoins: 45, coins: 67, redCoins: 3, running: [2, 4] }).counters).toEqual({
            health: 5, healthMax: 8, water: 640, waterMax: 1200, lives: 11, shines: 23, blueCoins: 45, coins: 67, redCoins: 3, episode: 4, shinesTraded: 0, blueCoinsToTrade: 0, 'gold-2': 67,
        });
    });

    it.each([
        ['the hover nozzle in use', { nozzle: 4, second: 4 }, ['squirt-nozzle', 'hover-nozzle']],
        ['squirting, the rocket in reserve', { nozzle: 0, second: 1 }, ['squirt-nozzle', 'rocket-nozzle']],
        ['dashing', { nozzle: 5, second: 5 }, ['squirt-nozzle', 'turbo-nozzle']],
        ['the tank off his back', { water: null }, []],
    ] as const)('SUNSHINE-20: %s', (_, f, worn) => {
        expect(decode(f).inventory).toEqual(worn);
    });

    it('SUNSHINE-20, SUNSHINE-47: on Yoshi, Yoshi alone, and no water but his juice', () => {
        const state = decode({ nozzle: 3, second: 3, water: [640, 1200], juice: [800, 2100] });
        expect(state.inventory).toEqual(['yoshi']);
        expect(state.counters).not.toHaveProperty('water');
        expect(state.counters).toMatchObject({ juice: 800, juiceMax: 2100 });
    });

    it('SUNSHINE-47: says nothing of juice while no Yoshi is ridden', () => {
        for (const f of [{}, { water: null }]) {
            const { counters } = decode(f);
            expect(counters).toMatchObject({ health: 8 });
            expect(counters).not.toHaveProperty('juice');
            expect(counters).not.toHaveProperty('juiceMax');
        }
    });

    it('SUNSHINE-21: what is found is counted by place, once he has been there', () => {
        const been = [visitedFlag(AREA.plaza), visitedFlag(AREA.ricco)];
        const { counters } = decode({ flags: [...been, 10, 17, 0x65, 0x56, 0x46, 0x6c, blueCoinFlag(AREA.ricco, 3), ...Array.from({ length: 21 }, (_, i) => blueCoinFlag(AREA.plaza, i))] });
        expect(counters).toMatchObject({ shinesRicco: 3, blueCoinsRicco: 1, shinesPlaza: 3, blueCoinsPlaza: 21, shinesTraded: 2, blueCoinsToTrade: 2 });
        expect(counters).not.toHaveProperty('shinesBianco');
        expect(counters).not.toHaveProperty('blueCoinsCorona');
        /* Shine Sprites traded with no coins found: a cheated save */
        expect(decode({ flags: [...been, 0x46] }).counters).not.toHaveProperty('blueCoinsToTrade');
    });

    it('SUNSHINE-12: says nothing of water while the tank is off his back', () => {
        const { counters } = decode({ water: null });
        expect(counters).toMatchObject({ health: 8 });
        expect(counters).not.toHaveProperty('water');
        expect(counters).not.toHaveProperty('waterMax');
    });
});

describe('the saved flags', () => {
    const LAST = FLAG_BYTES * 8 - 1;

    it.each([0, 7, 8, blueCoinFlag(AREA.corona, 49), LAST])('SUNSHINE-07: flag %i is told from every other', no => {
        const [set, unset] = [decode({ flags: [no] }), decode({ flags: Array.from({ length: LAST + 1 }, (_, i) => i).filter(i => i !== no) })];
        expect(evaluate(flagSet(no), set)).toBe('met');
        expect(evaluate(flagSet(no), unset)).toBe('unmet');
    });

    it('SUNSHINE-07: no two things share one, but the airstrip’s, which count for the plaza', () => {
        const areas = Object.values(AREA).filter(a => a !== AREA.airstrip);
        const all = [
            ...Array.from({ length: 0x78 }, (_, i) => i),
            ...areas.flatMap(a => Array.from({ length: 50 }, (_, c) => blueCoinFlag(a, c))),
            ...areas.flatMap(a => [nozzleFlag(a, NOZZLE.rocket), nozzleFlag(a, NOZZLE.turbo)]),
            ...Object.values(AREA).map(visitedFlag),
            YOSHI,
        ];
        expect(new Set(all).size).toBe(all.length);
        expect(Math.max(...all)).toBeLessThanOrEqual(LAST);
        expect(blueCoinFlag(AREA.airstrip, 3)).toBe(blueCoinFlag(AREA.plaza, 3));
        expect(() => blueCoinFlag(AREA.plaza, 50)).toThrow(/no blue coin 50/);
    });
});

describe('SUNSHINE-16: a read that fails drops the whole sample', () => {
    const foes = [
        { table: 0x803b45d4, hits: 2, full: 3 },
        { table: 0x803b5aa8, broken: 1 },
        { table: 0x803b8e1c, teeth: [9, 9, 9, 9, 9, 9, 9, 9] },
        { table: 0x803bd19c, split: 1, full: null },
        { table: 0x803ae404, full: null, runner: { water: 3, full: 9 } },
    ];
    const mem = fakeSunshineMem1({ coins: 31, foes });
    const ALL = 5;
    const addresses: number[] = [];
    readSunshineRaw(fakeSunshineMemory(mem, address => (addresses.push(address), false)));
    const each = [...new Set(addresses)];

    it('reads the application, the stage, the flags, Mario, his tank and every kind of creature', () => {
        expect(each.length).toBeGreaterThan(50);
        expect(readSunshineRaw(fakeSunshineMemory(mem))?.creatures?.foes).toHaveLength(ALL);
    });

    it.each(each.map(a => [`0x${a.toString(16)}`, a] as const))('%s', (_, blocked) => {
        expect(readSunshineRaw(fakeSunshineMemory(mem, address => address === blocked))).toBeNull();
        /* and the next one is whole */
        expect(readSunshineRaw(fakeSunshineMemory(mem))).toMatchObject({ running: [2, 0], saved: { coins: 31 }, mario: { water: [900, 1000] } });
    });

    it.each([0x12345678, 0x90000000])('a pointer that leads out of the console’s memory (%i) is a failed read, not a crash', to => {
        for (const at of [SUNSHINE_SYMBOLS.mario, SUNSHINE_SYMBOLS.flags, SUNSHINE_SYMBOLS.director, SUNSHINE_SYMBOLS.conductor]) {
            const wild = mem.slice();
            new DataView(wild.buffer).setUint32(at - MEM1_START, to);
            expect(readSunshineRaw(fakeSunshineMemory(wild))).toBeNull();
        }
    });

    it('a nozzle the game has none of is a tank caught half changed', () => {
        expect(readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1({ nozzle: 6 })))).toBeNull();
    });

    it('a picture shown while it was being read is read again, and dropped when every try is torn', () => {
        let shown = 0;
        const steady = fakeSunshineMemory(mem);
        const torn = { ...steady, read: (a: bigint, n: number) => {
            const got = steady.read(a, n);
            if (got && Number(a) === SUNSHINE_SYMBOLS.retraces) return fakeSunshineMemory(Uint8Array.from({ length: 0 })).read(a, n) ?? counting(shown++);
            return got;
        } };
        expect(readSunshineRaw(torn)).toBeNull();
        expect(shown).toBeGreaterThan(2);
    });
});

function counting(n: number) {
    const mem = fakeSunshineMem1();
    new DataView(mem.buffer).setUint32(SUNSHINE_SYMBOLS.retraces - MEM1_START, n);
    return fakeSunshineMemory(mem).read(BigInt(SUNSHINE_SYMBOLS.retraces), 4);
}
