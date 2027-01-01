import { CREATURES } from './guide/creatures.js';
import { actorLabelToSlug, checkCatalogue, evaluate, spoilerProblems, spoilerView, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { FAKE_MLVL, fakePrimeMem1, fakePrimeMemory, type FakePrime } from './fixtures/fake-prime.js';
import { SIGNS } from '../metroid/pictures.js';
import { catalogue, primePack } from './pack.js';
import { allPickups, namePickup } from './pickups.js';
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
        expect(catalogue.collectibles.filter(set => set.rows === 'left').map(set => set.id)).toEqual(['missiles', 'log-book', 'rooms']);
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

describe('PRIME-23, PRIME-26, PRIME-27: pictures and pages', () => {
    const icons = new Map(catalogue.items.map(i => [i.id, i.icon]));

    it('every pickup’s pin is drawn as what it is, and every item but what has no model has its picture', () => {
        const rules = new Map(catalogue.pinRules.map(r => [r.match.label, r.icon]));
        for (const name of allPickups().map(p => namePickup(p.pickup).name)) expect(rules.get(name), name).toBeDefined();
        expect(catalogue.items.filter(i => i.icon === undefined).map(i => i.id)).toEqual(['scan-visor', 'combat-visor']);
    });

    it('every item has a page with what it does and where it is, and what is picked up has its pin', () => {
        expect((catalogue.itemGuide ?? []).map(e => e.item)).toEqual(catalogue.items.map(i => i.id));
        for (const e of catalogue.itemGuide ?? []) expect([(e.uses ?? []).length > 0, (e.where ?? '').length > 10], e.id).toEqual([true, true]);
        const picked = new Set(allPickups().flatMap(p => namePickup(p.pickup).itemId ?? []));
        for (const e of catalogue.itemGuide ?? []) expect(e.pinId !== undefined, e.id).toBe(picked.has(e.id));
    });

    it('most steps have a picture, and each picture is one Build makes', () => {
        const bosses = CREATURES.flatMap(w => (w.isBoss && !w.noPicture ? [actorLabelToSlug(w.title ?? w.of[0] ?? '')] : []));
        const steps = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps);
        expect(steps.filter(s => s.shows).length / steps.length).toBeGreaterThanOrEqual(0.78);
        for (const s of steps) for (const show of s.shows ?? []) expect('item' in show ? icons.get(show.item) : 'actor' in show ? bosses.includes(show.actor) : show.icon in SIGNS, s.id).toBeTruthy();
    });
});
