import { getCollectibleStatus, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS, TWW_TRACKED } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { GREAT_FAIRY_EVENTS, greatFairyChecklist, greatFairyMet, TWW_GREAT_FAIRIES } from './great-fairies.js';
import { readTwwRaw, twwState } from './source.js';

const decode = (f: FakeTww, tracked = TWW_ALL_GROUPS): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, items: { 12: 0x27, 13: 0x31 }, ...f })), tracked);
    if (!raw) throw new Error('no read');
    return twwState(raw, 1, tracked);
};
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

    const status = (id: string, state: GameState) => {
        const e = greatFairyChecklist().entries?.find(x => x.id === id);
        if (!e) throw new Error(id);
        return getCollectibleStatus(e, state);
    };
    const statuses = (state: GameState) => TWW_GREAT_FAIRIES.map(f => status(f.id, state));

    it.each([...GREAT_FAIRY_EVENTS])('TWW-42: %s reads met from her own event, the others and every other event aside', (id, no) => {
        const only = decode({ event: { [no >> 8]: no & 0xff } }, TWW_TRACKED);
        expect(TWW_GREAT_FAIRIES.filter(f => status(f.id, only) === 'collected').map(f => f.id)).toEqual([id]);
        expect(only.counters?.['greatFairies']).toBe(1);
        const allBut = Object.fromEntries(Array.from({ length: 256 }, (_, i) => [i, i === no >> 8 ? 0xff & ~no : 0xff]));
        const rest = decode({ event: allBut }, TWW_TRACKED);
        expect(TWW_GREAT_FAIRIES.filter(f => status(f.id, rest) === 'missing').map(f => f.id)).toEqual([id]);
        expect(rest.counters?.['greatFairies']).toBe(TWW_GREAT_FAIRIES.length - 1);
    });

    /* sizes and events set apart: the sizes say only how many of a pair were met */
    it('TWW-42: one fairy of a pair met ticks her row alone, whatever the sizes say', () => {
        const state = decode({ walletSize: 2, bombsMax: 99, arrowsMax: 99, maxMagic: 32, event: { 0x30: 0x20 } }, TWW_TRACKED);
        expect(status('fairy-northern-fairy-island', state)).toBe('collected');
        expect(status('fairy-outset-island', state)).toBe('missing');
        expect(state.counters?.['greatFairies']).toBe(1);
    });

    it('TWW-42: with the events off every row reads not tracked, never not met, and there is no count', () => {
        const without = new Set([...TWW_ALL_GROUPS].filter(g => g !== 'events'));
        const state = decode({ event: { 0x30: 0x3f, 0x31: 0x80 }, walletSize: 2 }, without);
        expect(new Set(statuses(state))).toEqual(new Set(['untracked']));
        expect(state.counters).toHaveProperty('walletCapacity');
        expect(state.counters).not.toHaveProperty('greatFairies');
    });

    /* a second copy, as the Pieces of Heart's: tools/disc.test.ts holds it on the disc */
    it('TWW-42: each fairy’s event is the one her type sets on the disc', () =>
        expect(Object.fromEntries(GREAT_FAIRY_EVENTS)).toEqual({
            'fairy-northern-fairy-island': 0x3020,
            'fairy-outset-island': 0x3010,
            'fairy-eastern-fairy-island': 0x3008,
            'fairy-southern-fairy-island': 0x3004,
            'fairy-western-fairy-island': 0x3002,
            'fairy-thorned-fairy-island': 0x3001,
            'fairy-two-eye-reef': 0x3180,
        }));

    it('TWW-42: refuses a fairy with no event', () => expect(() => greatFairyMet('fairy-queen-mother-and-child')).toThrow(/no event/));
});
