import { getReferenceEntryStatus, createEvaluationContext, type GameState } from '@mabelguide/sdk';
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

    /* a hacked save's (fail-loud.md, "The game's own value"): each was a throw that blanked the state */
    it('TWW-04, TWW-43: shows a spoil past 99 and bait past three a slot, as the game holds them', () => {
        const state = decode({ beast: [0x45], beastNum: [250], bait: [0x82, 0x82], baitNum: [9, 3] });
        expect(state.phase).toBe('in_stage');
        expect(state.counters?.[bagCountId('skull-necklace')]).toBe(250);
        expect(state.counters?.[bagCountId('all-purpose-bait')]).toBe(12);
    });

    it.each([
        ['a spoils slot holding a letter', { beast: [0x98, 0x45], beastNum: [7] }, ['fathers-letter']],
        ['a bait slot holding a spoil', { beast: [0x45], beastNum: [7], bait: [0x45], baitNum: [5] }, []],
        ['a delivery slot holding bait', { beast: [0x45], beastNum: [7], reserve: [0x82] }, ['all-purpose-bait']],
        ['a slot holding no bag item at all', { beast: [0x01, 0x45], beastNum: [7] }, []],
    ])('TWW-04, TWW-43: a slot holding what its bag can’t adds nothing, the rest still read: %s', (_, f, unread) => {
        const state = decode(f);
        expect(state.phase).toBe('in_stage');
        expect(state.counters?.[bagCountId('skull-necklace')]).toBe(7);
        expect(state.counters).toMatchObject({ hearts: 2.5 });
        /* another bag's item reads not tracked, never not held; one held in its own bag stays held */
        for (const id of unread) expect(state.inventory).not.toContain(id);
        const bagIds = new Set(TWW_BAG_ITEMS.map(i => i.id));
        expect((state.inventoryUnread ?? []).filter(id => bagIds.has(id))).toEqual(unread);
    });

    it('TWW-43: ships the bags, each item held or not with its count (runs cb3-ql1 and cb3-ql3)', () => {
        expect(TWW_TRACKED.has('bags')).toBe(true);
        const state = decode({ beast: [0x45], beastNum: [5] }, TWW_TRACKED);
        expect(state.inventory).toContain('skull-necklace');
        expect(state.inventoryUnread ?? []).not.toEqual(expect.arrayContaining(['skull-necklace']));
        expect(state.counters?.[bagCountId('skull-necklace')]).toBe(5);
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

/* a bag item's where, needs and reward apart, a counted reward in tiers (the old usedFor and
 * foundAt sentences held them together: a row here fails on them) */
describe('TWW-47: a bag item’s where, needs and reward on their own lines', () => {
    const entry = (id: string) => {
        const found = bagItemGuide().find(e => e.id === id);
        if (!found) throw new Error(`no ${id}`);
        return { where: found.where, needsText: found.needsText, reward: found.reward, uses: found.uses };
    };
    it.each<[string, Partial<ReturnType<typeof entry>>]>([
        ['joy-pendant', { reward: [{ count: 20, text: 'The Cabana Deed' }, { count: 40, text: 'The Hero’s Charm' }], uses: ['Mrs. Marie trades for them, on Windfall Island'] }],
        ['knights-crest', { reward: [{ count: 10, text: 'He teaches you the Hurricane Spin' }], uses: ['Bring them to Orca, back on Outset'] }],
        ['golden-feather', { reward: [{ count: 20, text: 'A Piece of Heart, by post' }] }],
        ['skull-necklace', { reward: [{ count: 3, text: 'A round of pig-catching, from the man by the Potion Shop' }, { count: 20, text: 'Treasure Chart 2, from the rich man' }] }],
        ['note-to-mom', { where: 'Baito, on Dragon Roost Island.', needsText: 'He has joined the mail room, and you have sorted letters for him.', reward: 'A Piece of Heart, with her reply.' }],
        ['maggies-letter', { where: 'Maggie, on Windfall Island.', needsText: 'The Fortress rescue done.', reward: undefined }],
        ['moblins-letter', { where: 'Ilari, the Rito mailman, drinking at the Windfall cafe.', needsText: 'The day after you post Maggie’s Letter.', reward: 'A Piece of Heart.' }],
        ['cabana-deed', { where: 'Mrs. Marie, at the school on Windfall Island.', needsText: '20 Joy Pendants.' }],
        ['complimentary-id', { where: 'Beedle, on his shop ships.', needsText: '30 things bought across his shops.' }],
        ['fill-up-coupon', { where: 'Beedle, on his shop ships.', needsText: '60 things bought across his shops.' }],
    ])('TWW-47: %s', (id, want) => expect(entry(id)).toMatchObject(want));

    it('TWW-47: no bag item’s uses names a count it is traded in or a Piece of Heart it earns', () => {
        for (const e of bagItemGuide())
            for (const use of e.uses ?? []) expect(use, e.id).not.toMatch(/\b(for (20|40|ten|twenty|three)|brings him ten|Piece of Heart)\b/);
    });
});
