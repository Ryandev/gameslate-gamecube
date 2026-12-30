import { checkCatalogue, evaluate, spoilerProblems, spoilerView, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { FAKE_MLVL, fakePrimeMem1, fakePrimeMemory, type FakePrime } from './fixtures/fake-prime.js';
import { catalogue, primePack } from './pack.js';
import { primeState, readPrimeRaw } from './source.js';

function decode(f: FakePrime): GameState {
    const raw = readPrimeRaw(fakePrimeMemory(fakePrimeMem1(f)));
    if (!raw) throw new Error('no read');
    return primeState(raw, 1);
}
const TALLON = 0x39f2de28;
const NEW_GAME = decode({ worlds: [{ mlvl: 0x158efe17, areas: 28, visited: [0] }, { mlvl: TALLON, areas: 44 }] });

describe('the catalogue', () => {
    it('is one the core takes, and names nothing it holds back', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue)).toEqual([]);
    });

    it('PRIME-16: lists only the missiles and rooms still to find: one left among 49 is the one row', () => {
        expect(catalogue.collectibles.filter(set => set.rows === 'left').map(set => set.id)).toEqual(['missiles', 'rooms']);
    });

    it('draws every item once', () => {
        const slots = catalogue.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots : []));
        expect([...slots].sort()).toEqual(catalogue.items.map(i => i.id).sort());
    });
});

describe('PRIME-06: what a player who has just started is told', () => {
    const view = (level: 'found' | 'left' | 'all', revealWhen: Condition | undefined) =>
        spoilerView(level, { found: 'unmet', kind: 'find', ...(revealWhen ? { safe: evaluate(revealWhen, NEW_GAME) } : {}) });
    const gated = [
        ...catalogue.counters.filter(c => ['powerBombs', 'powerBombsMax', 'powerBombExpansions', 'artifacts'].includes(c.id)),
        ...catalogue.collectibles.filter(s => s.id === 'artifacts'),
        ...catalogue.inventoryLayouts.filter(l => l.id === 'artifacts'),
    ];

    it('no Power Bombs and no artifacts at the lower levels', () => {
        expect(gated).toHaveLength(6);
        for (const { id, revealWhen } of gated) expect(revealWhen, id).toBeDefined();
        for (const { id, revealWhen } of gated) expect([id, view('found', revealWhen), view('left', revealWhen)]).not.toContain('shown');
    });

    it('the artifacts from the temple on, or from the first one held', () => {
        const told = catalogue.collectibles.find(s => s.id === 'artifacts')?.revealWhen;
        if (!told) throw new Error('not gated');
        expect(evaluate(told, decode({ worlds: [{ mlvl: TALLON, areas: 44, visited: [16] }] }))).toBe('met');
        expect(evaluate(told, decode({ worlds: [{ mlvl: TALLON, areas: 44, visited: [15, 17] }] }))).toBe('unmet');
    });

    it.each([
        ['the title', { game: false }],
        ['the file select', { mlvl: 0xffffffff }],
        ["the credits' world", { mlvl: 0x13d79165 }],
    ] satisfies Array<[string, FakePrime]>)('%s names no world, room or item', (_, f) => {
        const state = decode(f);
        expect(primePack.describeState?.(state)).toEqual(['In the menus']);
        expect(state).toMatchObject({ position: null, flags: {} });
        expect([state.inventory, state.counters, state.flagSets]).toEqual([undefined, undefined, undefined]);
    });
});

it('tells the AI where she is and what she has', () => {
    const lines = primePack.describeState?.(decode({ health: 88, worlds: [{ mlvl: FAKE_MLVL }] })) ?? [];
    expect(lines.slice(0, 2)).toEqual(['In Phendrana Drifts', expect.stringMatching(/^88 of \d+ energy$/)]);
});
