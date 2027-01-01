import { evaluate, GameStateSchema } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TTYD_CHARACTER, TTYD_SEQUENCE as SEQ } from './addresses.js';
import { fakeTtydMem1, fakeTtydMemory, type FakeTtyd } from './fixtures/fake-ttyd.js';
import { flagOf, flagSet } from './flags.js';
import { ttydPack } from './pack.js';
import { readTtydRaw, ttydSource, ttydState } from './source.js';
import { facingOnMap, toMap } from './units.js';

function decode(f: FakeTtyd = {}) {
    const raw = readTtydRaw(fakeTtydMemory(fakeTtydMem1(f)));
    if (!raw) throw new Error('no read');
    const state = ttydState(raw, 1);
    GameStateSchema.parse(state);
    return state;
}

describe('phase and place', () => {
    it.each([
        ['the logos', { sequence: SEQ.logo }, 'title', 'menus'],
        ['the title', { sequence: SEQ.title }, 'title', 'menus'],
        ['choosing a file', { sequence: SEQ.load }, 'title', 'menus'],
        ['going from room to room', { sequence: SEQ.mapChange }, 'loading', 'gor_01'],
        ['no player yet', { at: null }, 'loading', 'gor_01'],
        ['nothing carried yet', { carries: false }, 'loading', 'gor_01'],
        ['play', {}, 'in_stage', 'gor_01'],
        ['a battle', { sequence: SEQ.battle }, 'in_stage', 'gor_01'],
        ['a car of the train by night', { map: 'rsh_03_c' }, 'in_stage', 'rsh_03'],
        ['a scene nobody plays in', { map: 'end_00' }, 'menu', 'menus'],
        ['the game being over', { sequence: SEQ.gameOver }, 'menu', 'menus'],
    ] as const)('TTYD-10: %s', (_, f, phase, locationId) => {
        const state = decode(f);
        expect(state).toMatchObject({ phase, locationId });
        expect(state.position !== null).toBe(phase === 'in_stage');
        expect(state.counters !== undefined).toBe(phase === 'in_stage');
    });
});

describe('the player', () => {
    it('TTYD-11: stands where the map’s own turn puts that place, at his real height', () => {
        const { position } = decode({ at: [120, 45, -60] });
        const [x, y, z] = toMap('gor_01', [120, 45, -60]);
        expect(position).toMatchObject({ x, y, roomId: 0 });
        expect(position?.z).toBeCloseTo(z);
        expect(y).toBe(45);
        /* higher up is further up the page, and so is deeper in */
        expect(toMap('gor_01', [0, 10, 0])[2]).toBeLessThan(0);
        expect(toMap('gor_01', [0, 0, -10])[2]).toBeLessThan(0);
    });

    it.each([[0, 0], [90, 90], [180, 180], [270, 270], [-90, 270], [450, 90]])('TTYD-11: facing %i degrees, 0 into the room and clockwise', (direction, headingDeg) => {
        expect(decode({ direction }).position?.headingDeg).toBeCloseTo(headingDeg);
    });

    it.each([['left', 270], ['right', 90]] as const)('TTYD-11: a plane points %s, the way it flies, whatever way he stood', (plane, headingDeg) => {
        for (const direction of [0, 135]) expect(decode({ plane, direction }).position?.headingDeg).toBeCloseTo(headingDeg);
    });

    it('TTYD-11: a slanting way is turned as the floor is', () => {
        /* one step right and one in: on the page the step in is shorter */
        const [ahead, here] = [toMap('gor_01', [10, 0, -10]), toMap('gor_01', [0, 0, 0])];
        const onPage = (Math.atan2(ahead[0] - here[0], here[2] - ahead[2]) * 180) / Math.PI;
        expect(facingOnMap('gor_01', 45)).toBeCloseTo(onPage);
        expect(onPage).toBeGreaterThan(50);
    });

    it('TTYD-12: his points, coins, level and what he has found, each its own', () => {
        const f = { hp: [21, 35], fp: [12, 40], bp: [2, 18], coins: 654, level: 9, starPoints: 77, starPieces: 13, shineSprites: 4, story: 210, flags: [5525, 5566, 5567, 5600, 5666, 5524, 5667, 64, 65, 121, 122] } as const;
        expect(decode(f).counters).toEqual({
            hp: 21, hpMax: 35, fp: 12, fpMax: 40, bp: 2, bpMax: 18, coins: 654, level: 9, starPoints: 77, starPieces: 13, shineSprites: 4, starPiecesFound: 3, shinesFound: 2, dishesCooked: 2, story: 210, job: 0, job9Count: 0, job28Count: 0, toNextLevel: 23,
        });
    });

    it('TTYD-12: in a battle his points are the battle’s own, not those he came with', () => {
        const [came, left] = [{ hp: [30, 35], fp: [12, 40] } as const, { hp: 4, fp: 9 }];
        const { counters } = decode({ ...came, sequence: SEQ.battle, battle: left });
        expect(counters).toMatchObject({ hp: 4, hpMax: 35, fp: 9, fpMax: 40 });
        expect(decode({ ...came, sequence: SEQ.battle, battle: 'setup' }).counters).toMatchObject({ hp: 30, fp: 12 });
        expect(decode({ ...came, sequence: SEQ.battle }).counters).toMatchObject({ hp: 30, fp: 12 });
        /* what is left of a battle that ended is nobody's */
        expect(decode({ ...came, battle: left }).counters).toMatchObject({ hp: 30, fp: 12 });
    });

    it('TTYD-55: who is out, at their rank, with their points, and in a battle the battle’s own', () => {
        const out = { partners: [2, 6], ranks: { 6: 1 }, out: 6, partnerHp: [7, 15] } as const;
        expect(decode(out)).toMatchObject({ equipped: 'vivian-super', counters: { partnerHp: 7, partnerHpMax: 15 } });
        /* the page says it in words, by the name the partner goes by */
        expect(ttydPack.ui?.statusStrip?.(decode(out))?.right).toBe('Out now: Vivian');
        /* he swapped them in the fight: the one in it is out */
        const fight = { ...out, sequence: SEQ.battle, battle: { hp: 4, fp: 9, partner: { kind: 0xe1, hp: 3 } } } as const;
        expect(decode(fight)).toMatchObject({ equipped: 'koops', counters: { hp: 4, partnerHp: 3, partnerHpMax: 15 } });
        expect(ttydPack.ui?.statusStrip?.(decode(fight))?.right).toBe('Out now: Koops');
        /* a phone has no room for a chapter's two places, its number and a partner */
        const strip = ttydPack.ui?.statusStrip?.({ ...decode(out), counters: { ...decode(out)?.counters, story: 54 } });
        expect(strip).toMatchObject({ label: 'Chapter 1', detail: 'Petal Meadows and Hooktail Castle', detailShort: 'Petal Meadows' });
        /* one he hasn't got yet is not named */
        expect(ttydPack.ui?.statusStrip?.({ ...decode(fight), inventory: [] })).not.toHaveProperty('right');
        for (const nobody of [{}, { out: 0 }, { out: 9 }]) {
            const state = decode({ partners: [2], ...nobody });
            expect(ttydPack.ui?.statusStrip?.(state)).not.toHaveProperty('right');
            expect(state.equipped).toBeNull();
            expect(state.counters).not.toHaveProperty('partnerHp');
        }
    });

    it('TTYD-55: Star Power in whole stars, once there is any, and the Star Points to the next level', () => {
        expect(decode({ sp: [250, 300], starPoints: 30 }).counters).toMatchObject({ starPower: 2, starPowerMax: 3, toNextLevel: 70 });
        expect(decode().counters).not.toHaveProperty('starPower');
        expect(decode({ level: 99, starPoints: 0 }).counters).toMatchObject({ toNextLevel: 0 });
    });

    it('TTYD-12: the partners who have joined, and his badges, whatever they are twice over', () => {
        expect(decode({ partners: [1, 6], badges: [240, 240, 329, 999] }).inventory).toEqual(['goombella', 'vivian', 'power-jump', 'triple-dip']);
        expect(decode().inventory).toEqual([]);
    });

    it('TTYD-23: a partner’s rank, whoever else has one', () => {
        expect(decode({ partners: [2, 4, 7], ranks: { 2: 1, 3: 2, 7: 2 } }).inventory).toEqual(['koops', 'koops-super', 'yoshi', 'ms-mowz', 'ms-mowz-super', 'ms-mowz-ultra']);
    });

    it('TTYD-23: what he wears apart from what he owns, and what he carries with how many', () => {
        const state = decode({ badges: [278, 260], worn: [260], items: [148, 144, 148, 235], keyItems: [2, 8, 10, 12, 13, 114] });
        expect(state.inventory).toEqual([
            'paper-mode', 'boots', 'super-boots', 'ultra-boots', 'hammer', 'super-hammer', 'diamond-star', 'castle-key', 'hp-drain-item', 'mushroom', 'fresh-juice', 'power-plus', 'hp-plus', 'worn-power-plus',
        ]);
        expect(state.counters).toMatchObject({ 'n.mushroom': 2, 'n.hp-drain-item': 1, 'n.fresh-juice': 1 });
        expect(state.counters).not.toHaveProperty('n.cake');
    });

    it('TTYD-24: stands where the game has him in every way of getting about, as the princess and as Bowser too', () => {
        /* one object is all of them: a plane high up, a boat below the floor's level, a tube's odd turns */
        for (const [map, at, direction] of [['tik_04', [-300, 250, -80], 270], ['dou_10', [900, -40, 10], 90], ['gra_04', [0, 5, -200], 33], ['aji_16', [40, 0, 60], 180], ['kpa_03', [5000, 120, 0], 90]] as const) {
            const { position, phase } = decode({ map, at, direction });
            const [x, y, z] = toMap(map, at);
            expect(phase).toBe('in_stage');
            expect(position).toMatchObject({ x, y });
            expect(position?.z).toBeCloseTo(z, 3);
        }
    });

    it('TTYD-25: keeps nothing from a sample taken while a room is still loading', () => {
        const mems = [
            fakeTtydMem1({ map: 'gor_01', at: [10, 0, 0], items: [148] }),
            fakeTtydMem1({ map: 'gor_02', at: [99, 0, 0], items: [148], sequence: SEQ.mapChange }),
            fakeTtydMem1({ map: 'gor_02', at: [500, 0, 0] }),
        ];
        let now = 0;
        const first = fakeTtydMemory(mems[0] ?? new Uint8Array());
        const session = ttydSource.createSession({ ...first, read: (a, n) => fakeTtydMemory(mems[now] ?? new Uint8Array()).read(a, n) });
        const [play, loading, there] = [0, 1, 2].map(i => ((now = i), session?.poll()));
        expect(play).toMatchObject({ locationId: 'gor_01', position: { x: 10 } });
        expect(loading).toMatchObject({ phase: 'loading', position: null });
        expect(loading).not.toHaveProperty('inventory');
        expect(there).toMatchObject({ locationId: 'gor_02', position: { x: 500 }, inventory: [] });
    });
});

describe('the saved flags', () => {
    it.each([0, 7, 8, 31, 32, 5567, 5666, 8191])('TTYD-07: flag %i is told from every other', no => {
        const [set, unset] = [decode({ flags: [no] }), decode({ flags: Array.from({ length: 8192 }, (_, i) => i).filter(i => i !== no) })];
        expect(evaluate(flagSet(no), set)).toBe('met');
        expect(evaluate(flagSet(no), unset)).toBe('unmet');
    });

    it('a script’s word names a flag only in the flags’ own range', () => {
        expect([-130000000, -129994433, -121991809, -130000001, -121991808, 5, undefined, { at: 1 }].map(flagOf)).toEqual([0, 5567, undefined, undefined, undefined, undefined, undefined, undefined]);
        expect(flagOf(-130000000 + 8191)).toBe(8191);
        expect(flagOf(-130000000 + 8192)).toBeUndefined();
    });
});

describe.each([
    ['on foot', {}, 13],
    ['with a partner', { out: 2 }, 15],
    ['as a plane', { plane: 'left' }, 14],
    ['with a foe about', { characters: [{ at: [0, 0, 0], flags: TTYD_CHARACTER.enemy, unit: 1 }] }, 16],
    ['in a battle', { sequence: SEQ.battle, battle: { hp: 5, fp: 5, partner: { kind: 0xe1, hp: 2 } }, foes: [{ unit: 1, hp: [1, 2] }], metAs: 0 }, 28],
] as const)('TTYD-16: a read that fails %s drops the whole sample', (_, how, reads) => {
    const mem = fakeTtydMem1({ coins: 31, partners: [2], ...how });
    const addresses: number[] = [];
    readTtydRaw(fakeTtydMemory(mem, address => (addresses.push(address), false)));

    it('reads the save, what the game is doing, the player and what he carries', () => {
        expect(new Set(addresses).size).toBe(reads);
    });

    it.each([...new Set(addresses)].map(a => [`0x${a.toString(16)}`, a] as const))('%s', (_name, blocked) => {
        expect(readTtydRaw(fakeTtydMemory(mem, address => address === blocked))).toBeNull();
        /* and the next one is whole */
        expect(readTtydRaw(fakeTtydMemory(mem))).toMatchObject({ map: 'gor_01', carried: { coins: 31, partners: [{ no: 2, rank: 0 }] } });
    });

    it.each([0x12345678, 0x90000000])('a pointer that leads out of the console’s memory (%i) is a failed read, not a crash', to => {
        const wild = mem.slice();
        new DataView(wild.buffer).setUint32(0x41e900, to);
        const asked: number[] = [];
        expect(readTtydRaw(fakeTtydMemory(wild, address => (asked.push(address), false)))).toBeNull();
        expect(asked.length).toBeGreaterThan(0);
        expect(asked.every(a => a >= 0x80000000 && a < 0x81800000)).toBe(true);
    });
});

it('a session polls the memory it was given', () => {
    const session = ttydSource.createSession(fakeTtydMemory(fakeTtydMem1({ coins: 9 })));
    expect(session?.poll()).toMatchObject({ counters: { coins: 9 } });
    session?.close();
});
