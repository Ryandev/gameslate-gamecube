import { getReferenceEntryStatus, createEvaluationContext, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { bagCountId, bagItemGuide, TWW_BAG_ITEMS } from './bags.js';
import { TWW_ALL_GROUPS, TWW_TRACKED } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { TWW_ICON_TEXTURES } from './icons.js';
import { catalogue } from './pack.js';
import { readTwwRaw, twwState } from './source.js';

const decode = (f: FakeTww, tracked = TWW_ALL_GROUPS): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, ...f })), tracked);
    if (!raw) throw new Error('no read');
    return twwState(raw, 1, tracked);
};
const NONE = 0xff;

describe('the bags (TWW-43)', () => {
    it('TWW-43: a spoil’s count is its kind’s, wherever its slot is, and it stays held at 0', () => {
        /* slots in pick-up order: a Joy Pendant first, then Skull Necklaces; counts by dBeastIdx */
        const state = decode({ beast: [0x1f, 0x45, NONE], beastNum: [12, 0, 0, 0, 0, 0, 0, 40] });
        expect(state.inventory).toEqual(expect.arrayContaining(['joy-pendant', 'skull-necklace']));
        expect(state.inventory).not.toContain('golden-feather');
        expect(state.counters?.[bagCountId('joy-pendant')]).toBe(40);
        expect(state.counters?.[bagCountId('skull-necklace')]).toBe(12);
        expect(state.counters).not.toHaveProperty(bagCountId('golden-feather'));
        const zero = decode({ beast: [0x46], beastNum: [0, 0] });
        expect(zero.inventory).toContain('boko-baba-seed');
        expect(zero.counters?.[bagCountId('boko-baba-seed')]).toBe(0);
    });

    it('TWW-43: All-Purpose Bait counts every slot’s bait, a Hyoi Pear one a slot', () => {
        const state = decode({ bait: [0x82, 0x83, 0x82, 0x83, 0x83], baitNum: [3, 3, 1, 3, 3] });
        expect(state.counters?.[bagCountId('all-purpose-bait')]).toBe(4);
        expect(state.counters?.[bagCountId('hyoi-pear')]).toBe(3);
    });

    it('TWW-43: a delivery is held once per slot', () => {
        const state = decode({ reserve: [0x9c, 0x8c, 0x8c] });
        expect(state.inventory).toEqual(expect.arrayContaining(['cabana-deed', 'town-flower']));
        expect(state.counters?.[bagCountId('town-flower')]).toBe(2);
        expect(state.inventory).not.toContain('fathers-letter');
    });

    it.each([
        ['a spoils slot holding a letter', { beast: [0x98] }, 'spoils-bag holds 0x98'],
        ['a bait slot holding a spoil', { bait: [0x45] }, 'bait-bag holds 0x45'],
        ['a delivery slot holding bait', { reserve: [0x82] }, 'delivery-bag holds 0x82'],
        ['a spoil past 99', { beast: [0x45], beastNum: [100] }, 'Skull Necklace 100'],
        ['a bait slot past three', { bait: [0x82], baitNum: [4] }, 'a bait slot 4'],
    ])('TWW-43: throws on %s', (_, f, message) => expect(() => decode(f)).toThrow(message));

    it('TWW-43: with the bags off (shipped, until their screens are matched) every bag item reads not tracked, never not held', () => {
        expect(TWW_TRACKED.has('bags')).toBe(false);
        const state = decode({ beast: [0x45], beastNum: [5] }, TWW_TRACKED);
        expect(state.inventory).not.toContain('skull-necklace');
        expect(state.inventoryUnread).toEqual(expect.arrayContaining(TWW_BAG_ITEMS.map(i => i.id)));
        expect(state.counters).not.toHaveProperty(bagCountId('skull-necklace'));
    });

    it('TWW-43: the Inventory tab has a grid a bag, each slot with its count and the game’s picture', () => {
        for (const bag of ['spoils-bag', 'bait-bag', 'delivery-bag']) {
            const grid = catalogue.inventoryLayouts?.find(l => l.id === bag);
            expect(grid?.kind).toBe('slotGrid');
        }
        for (const it of TWW_BAG_ITEMS) {
            const item = catalogue.items.find(i => i.id === it.id);
            expect(item?.count, it.id).toBe(bagCountId(it.id));
            expect(TWW_ICON_TEXTURES[item?.icon ?? ''], it.id).toBe(it.texture);
        }
    });

    it('TWW-43: a tap on a bag slot says what it is for and where it comes from, done once held', () => {
        const guide = bagItemGuide();
        expect(guide.map(g => g.item).sort()).toEqual(TWW_BAG_ITEMS.map(i => i.id).sort());
        for (const g of guide) {
            expect(g.summary, g.id).toBeTruthy();
            expect(g.where, g.id).toBeTruthy();
        }
        const state = decode({ reserve: [0x98] });
        const letter = guide.find(g => g.item === 'fathers-letter');
        if (!letter) throw new Error('no letter');
        expect(getReferenceEntryStatus(letter, state, createEvaluationContext(catalogue, state))).toBe('done');
    });
});
