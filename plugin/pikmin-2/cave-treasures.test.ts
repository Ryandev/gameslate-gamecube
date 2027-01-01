import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { CAVE_TREASURES, hasCaveTreasure } from './cave-treasures.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { caveCounter, POD_COUNTER } from './flags.js';
import { KIT } from './kit.js';
import { pikmin2Pack } from './pack.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import { AREAS } from './stages.js';
import { GROUND_TREASURES, TREASURE_COUNT } from './treasures.js';

const CAVES = AREAS.flatMap(a => a.caves);
const BEASTS = CAVE_TREASURES.filter(t => t.cave === 'hole-of-beasts');
const been = (found: number): FakePikmin2['areas'] => [{}, { open: true, visited: true, caves: [[1, found]] }, {}, {}];

function stateOf(f: FakePikmin2): GameState {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('nothing read');
    return pikmin2State(raw, 1);
}

const listOf = (cave: string) => pikmin2Pack.catalogue.collectibles.find(c => c.counter === caveCounter(cave)) ?? expect.fail(cave);
const rowsIn = (cave: string, s: GameState) => (listOf(cave).entries ?? []).filter(e => e.when && evaluate(e.when, s) === 'met');

describe('the treasures down the caves', () => {
    it('PIKTWO-74: with those above ground they are every treasure the game counts, as many a cave as its own count, each once', () => {
        const all = [...GROUND_TREASURES, ...CAVE_TREASURES].map(t => t.id);
        expect(new Set(all).size).toBe(TREASURE_COUNT);
        expect(all).toHaveLength(TREASURE_COUNT);
        for (const c of CAVES) expect(CAVE_TREASURES.filter(t => t.cave === c.id), c.name).toHaveLength(c.treasures);
    });

    it('PIKTWO-74: the ship’s kit lies where its own list says: the game has another name for a piece once it is fitted', () => {
        const inCaves = KIT.filter(k => k.levels.length > 0).map(k => [k.index, k.place, k.levels, k.held]);
        /* the last of the game's list is no piece of it: it opens Challenge Mode */
        const mine = CAVE_TREASURES.filter(t => t.list === 'kit' && t.name !== 'The Key').map(t => [t.index, t.cave, t.sublevels, t.held]);
        expect(mine.sort()).toEqual(inCaves.sort());
    });

    it('PIKTWO-74: each mark ticks its own treasure and no other', () => {
        for (const t of CAVE_TREASURES) {
            const s = stateOf({ treasures: [[t.list, t.index]] });
            expect(CAVE_TREASURES.filter(o => evaluate(hasCaveTreasure(o.id), s) === 'met').map(o => o.id)).toEqual([t.id]);
        }
    });

    it('PIKTWO-74: one goes by its sublevel until he has it, and then by its name', () => {
        const [had] = BEASTS;
        const rows = rowsIn('hole-of-beasts', stateOf({ course: 1, areas: been(1), treasures: had ? [[had.list, had.index]] : [] }));
        expect(rows).toHaveLength(BEASTS.length);
        expect(rows.map(r => r.name)).toEqual(['Stone of Glory', 'A treasure on sublevel 3', 'A treasure on sublevel 3', 'A treasure on sublevel 4', 'A treasure on sublevel 4', 'A treasure on sublevel 5']);
        expect(rows.map(r => r.where)).toEqual(['Sublevel 1.', undefined, undefined, undefined, 'A creature there has it.', 'A creature there has it.']);
    });

    it('PIKTWO-74: no treasure he hasn’t got is named, in any cave, and a cave he hasn’t been down has no list', () => {
        const s = stateOf({ course: 1, areas: been(0) });
        const said = JSON.stringify(CAVES.flatMap(c => rowsIn(c.id, s).map(r => [r.name, r.where, r.needs, r.pinId])));
        expect(CAVE_TREASURES.filter(t => said.includes(t.name))).toEqual([]);
        expect(CAVES.filter(c => evaluate(listOf(c.id).revealWhen ?? expect.fail(c.id), s) === 'met').map(c => c.id)).toEqual(['hole-of-beasts']);
    });

    it('PIKTWO-74: what the pod has ticks at once, and the cave’s count says the same as its list', () => {
        const pod = BEASTS.slice(1, 3).map(t => [t.list, t.index] as const);
        const [first] = BEASTS;
        const s = stateOf({ course: 1, cave: ['f_01', 2], areas: been(1), treasures: [...pod, ...(first ? [[first.list, first.index] as const] : [])], pod });
        const ticked = rowsIn('hole-of-beasts', s).filter(r => r.collectedBy && evaluate(r.collectedBy, s) === 'met');
        expect(ticked).toHaveLength(3);
        expect(s.counters).toMatchObject({ [POD_COUNTER]: 2, [caveCounter('hole-of-beasts')]: 3 });
        /* another cave's count is the game's own */
        expect(s.counters?.[caveCounter('snagret-hole')]).toBe(0);
    });
});
