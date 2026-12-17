import { getCollectibleStatus, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS, TWW_TRACKED } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { greatFairiesVisited, greatFairyChecklist, greatFairyFlags, TWW_GREAT_FAIRIES } from './great-fairies.js';
import { readTwwRaw, twwState } from './source.js';

const decode = (f: FakeTww, tracked = TWW_ALL_GROUPS): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, items: { 12: 0x27, 13: 0x31 }, ...f })), tracked);
    if (!raw) throw new Error('no read');
    return twwState(raw, 1, tracked);
};
const NONE = { walletCapacity: 200, bombsMax: 30, arrowsMax: 30, magicMax: 16 };

describe('the Great Fairies (TWW-42)', () => {
    it('TWW-42: lists the seven Great Fairies by island (not the Queen), a wallet, bomb bag and quiver pair and the magic', () => {
        expect(TWW_GREAT_FAIRIES.map(f => f.id)).toEqual([
            'fairy-outset-island',
            'fairy-northern-fairy-island',
            'fairy-eastern-fairy-island',
            'fairy-western-fairy-island',
            'fairy-thorned-fairy-island',
            'fairy-southern-fairy-island',
            'fairy-two-eye-reef',
        ]);
        const pairs = ['wallet', 'bomb-bag', 'quiver'].map(u => TWW_GREAT_FAIRIES.filter(f => f.upgrade === u).length);
        expect(pairs).toEqual([2, 2, 2]);
        for (const e of greatFairyChecklist().entries ?? []) expect(e.where, e.id).toBeTruthy();
    });

    /* one row a branch: a pair none, one or both; the magic single or doubled */
    it.each([
        ['nothing yet', NONE, { 'fairy-outset-island': false, 'fairy-northern-fairy-island': false, 'fairy-two-eye-reef': false }, 0],
        ['one wallet fairy: neither row decided', { ...NONE, walletCapacity: 1000 }, { 'fairy-eastern-fairy-island': false }, 1],
        ['both wallet fairies', { ...NONE, walletCapacity: 5000 }, { 'fairy-outset-island': true, 'fairy-northern-fairy-island': true }, 2],
        ['both bomb-bag fairies', { ...NONE, bombsMax: 99 }, { 'fairy-eastern-fairy-island': true, 'fairy-southern-fairy-island': true }, 2],
        ['one quiver fairy', { ...NONE, arrowsMax: 60 }, { 'fairy-outset-island': false }, 1],
        ['the magic doubled', { ...NONE, magicMax: 32 }, { 'fairy-two-eye-reef': true }, 1],
        ['no meter yet', { ...NONE, magicMax: 0 }, { 'fairy-two-eye-reef': false }, 0],
        ['no bow yet: no quiver fairy', { ...NONE, arrowsMax: 0 }, { 'fairy-western-fairy-island': false, 'fairy-thorned-fairy-island': false }, 0],
    ])('TWW-42: %s', (_, sizes, expected, visited) => {
        const flags = greatFairyFlags(sizes);
        expect(flags).toMatchObject(expected);
        expect(greatFairiesVisited(sizes)).toBe(visited);
    });

    it('TWW-42: a pair one step up streams no flag for either of its fairies', () => {
        const flags = greatFairyFlags({ ...NONE, walletCapacity: 1000, arrowsMax: 60 });
        for (const id of ['fairy-outset-island', 'fairy-northern-fairy-island', 'fairy-western-fairy-island', 'fairy-thorned-fairy-island'])
            expect(flags).not.toHaveProperty(id);
    });

    /* a hacked save's sizes: that pair's rows read not tracked, the others still decided */
    it('TWW-04, TWW-42: a size no upgrade gives leaves its own rows undecided', () => {
        const sizes = { ...NONE, bombsMax: 45, magicMax: 48 };
        const flags = greatFairyFlags(sizes);
        for (const id of ['fairy-eastern-fairy-island', 'fairy-southern-fairy-island', 'fairy-two-eye-reef']) expect(flags).not.toHaveProperty(id);
        expect(flags).toMatchObject({ 'fairy-outset-island': false, 'fairy-western-fairy-island': false });
        expect(greatFairiesVisited(sizes)).toBeUndefined();
    });

    it('TWW-42: decoded with every group, the rows follow the save’s sizes', () => {
        const state = decode({ walletSize: 2, bombsMax: 60, arrowsMax: 99, maxMagic: 32, magic: 0 });
        const status = (id: string) => {
            const e = greatFairyChecklist().entries?.find(x => x.id === id);
            if (!e) throw new Error(id);
            return getCollectibleStatus(e, state);
        };
        expect(status('fairy-outset-island')).toBe('collected');
        expect(status('fairy-eastern-fairy-island')).toBe('untracked');
        expect(status('fairy-thorned-fairy-island')).toBe('collected');
        expect(status('fairy-two-eye-reef')).toBe('collected');
        expect(state.counters?.['greatFairies']).toBe(2 + 1 + 2 + 1);
    });

    it('TWW-42, TWW-46: shipped with the capacities, the pairs read from the sizes, and the count', () => {
        expect(TWW_TRACKED.has('capacities')).toBe(true);
        const state = decode({ walletSize: 2, bombsMax: 60, arrowsMax: 30, maxMagic: 16 }, TWW_TRACKED);
        expect(state.flags).toMatchObject({
            'fairy-outset-island': true,
            'fairy-northern-fairy-island': true,
            'fairy-western-fairy-island': false,
            'fairy-thorned-fairy-island': false,
            'fairy-two-eye-reef': false,
        });
        /* one bomb-bag step: neither of that pair is known */
        expect(state.flags).not.toHaveProperty('fairy-eastern-fairy-island');
        expect(state.flags).not.toHaveProperty('fairy-southern-fairy-island');
        expect(state.counters?.['greatFairies']).toBe(3);
    });

    it('TWW-42: without the capacities, only the magic fairy reads, and no count', () => {
        const without = new Set([...TWW_TRACKED].filter(g => g !== 'capacities'));
        const state = decode({ walletSize: 2, maxMagic: 16 }, without);
        expect(state.flags).toEqual({ 'fairy-two-eye-reef': false });
        expect(state.counters).not.toHaveProperty('greatFairies');
    });
});
