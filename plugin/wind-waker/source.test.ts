import fs from 'node:fs';
import { EVENT_BYTES } from './events.js';
import { evaluate, findInventoryContradiction, GameStateSchema } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS, TWW_EVIDENCE_GROUPS, TWW_TRACKED, TWW_VERIFIED_FIGURINES, type TwwEvidenceGroup } from './evidence.js';
import { FAKE_ACTORS_AT, fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { MEM1_START, TWW_OFFSETS as O, TWW_SYMBOLS } from './addresses.js';
import { readTwwRaw, twwPhase, twwSource, twwState } from './source.js';
import { TWW_BAG_ITEMS } from './bags.js';
import { held } from './guide/conditions.js';
import { SAVE_BITS_AT } from './save-flags.js';
import { TWW_FIGURINE_COUNT } from './figurines.js';
import { TWW_ITEMS, TWW_SLOT_HOLDS, TWW_PEARLS, TWW_SHARD_ITEMS, TWW_SONGS } from './items.js';

function decode(f: FakeTww = {}, tracked: ReadonlySet<TwwEvidenceGroup> = TWW_ALL_GROUPS) {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), tracked);
    if (!raw) throw new Error('no read');
    const state = twwState(raw, 1, tracked);
    GameStateSchema.parse(state);
    expect(findInventoryContradiction(state)).toBeUndefined();
    return state;
}

describe('phase', () => {
    it.each([
        ['', 0x80800000, 'loading'],
        ['sea_T', 0x80800000, 'title'],
        ['Name', 0, 'menu'],
        ['sea', 0, 'loading'],
        ['sea', 0x80800000, 'in_stage'],
        ['M_NewD2', 0x80800000, 'in_stage'],
    ] as const)('stage "%s", Link at %s: %s', (stage, linkPtr, phase) => {
        const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stage, linkPtr })));
        expect(raw && twwPhase(raw)).toBe(phase);
    });

    it('outside play names no place and reads nothing from the save', () => {
        const state = decode({ stage: 'sea_T', maxLife: 0 });
        expect(state).toMatchObject({ phase: 'title', locationId: 'menus', position: null });
        expect(state.counters).toBeUndefined();
    });
});

describe('place', () => {
    it.each([
        [{ stage: 'sea', stayNo: 44 }, 'outset-island'],
        [{ stage: 'sea', stayNo: 11 }, 'windfall-island'],
        [{ stage: 'M_NewD2' }, 'dragon-roost-cavern'],
        [{ stage: 'Cave10' }, 'savage-labyrinth'],
        [{ stage: 'LinkRM' }, 'links-house'],
    ])('%o is %s', (f, id) => expect(decode(f).locationId).toBe(id));

    it.each([0, 50])('throws on sea room %s in play: the sea is sectors 1 to 49', room =>
        expect(() => decode({ stage: 'sea', stayNo: room })).toThrow(`no room ${room}`));

    /* run ww12: the load onto Windfall read the title's room 44 (Outset) first */
    it.each([-1, 44])('names only the Great Sea while the sea loads, its room %s not yet set', room =>
        expect(decode({ stage: 'sea', stayNo: room, linkPtr: 0 })).toMatchObject({
            phase: 'loading',
            locationId: 'the-great-sea',
        }));

    it("names the place, not Menus, while a play stage loads Link's actor", () =>
        expect(decode({ stage: 'M_NewD2', linkPtr: 0 })).toMatchObject({
            phase: 'loading',
            locationId: 'dragon-roost-cavern',
            position: null,
        }));
    it('throws on a stage the table lacks (an unused one)', () =>
        expect(() => decode({ stage: 'K_Test2' })).toThrow(/K_Test2.*no place/));
    it('throws on a stage name with no end in 8 bytes', () =>
        expect(() => decode({ stage: 'ABCDEFGH' })).toThrow(/no end/));
});

describe('counters', () => {
    it('reads hearts in quarters, rupees against the wallet, magic', () => {
        const c = decode({ maxLife: 38, life: 35, rupee: 820, walletSize: 1, maxMagic: 32, magic: 17 })
            .counters;
        expect(c).toMatchObject({
            hearts: 8.75,
            /* 9 containers and 2 pieces: the HUD draws 9, Quest Status the 2 pieces */
            heartsMax: 9,
            heartPieces: 2,
            rupees: 820,
            walletCapacity: 1000,
            magic: 17,
            magicMax: 32,
        });
    });

    /* a hacked save's numbers (fail-loud.md, "The game's own value"): each was a throw that
     * blanked the whole state */
    it.each<[string, FakeTww, Record<string, number>]>([
        ['life over max', { maxLife: 12, life: 13 }, { hearts: 3.25, heartsMax: 3 }],
        ['life into the pieces past the containers', { maxLife: 38, life: 37 }, { hearts: 9.25, heartsMax: 9, heartPieces: 2 }],
        ['max life under 3 hearts', { maxLife: 8, life: 8 }, { hearts: 2, heartsMax: 2 }],
        ['max life over 20 hearts', { maxLife: 400, life: 400 }, { hearts: 100, heartsMax: 100, heartPieces: 0 }],
        ['rupees over the wallet', { rupee: 9999, walletSize: 0 }, { rupees: 9999, walletCapacity: 200 }],
        ['a magic meter of 20', { maxMagic: 20, magic: 1 }, { magic: 1, magicMax: 20 }],
        ['magic over max', { maxMagic: 16, magic: 17 }, { magic: 17, magicMax: 16 }],
        ['arrows over 99', { items: { 12: 0x27 }, arrows: 200, arrowsMax: 99 }, { arrows: 200, arrowsMax: 99 }],
        ['arrows over the quiver', { items: { 12: 0x27 }, arrows: 31, arrowsMax: 30 }, { arrows: 31, arrowsMax: 30 }],
        ['a quiver over 99', { items: { 12: 0x27 }, arrows: 1, arrowsMax: 150 }, { arrows: 1, arrowsMax: 150 }],
        ['bombs over 99', { items: { 13: 0x31 }, bombs: 255, bombsMax: 99 }, { bombs: 255, bombsMax: 99 }],
        ['bombs over the bag', { items: { 13: 0x31 }, bombs: 31, bombsMax: 30 }, { bombs: 31, bombsMax: 30 }],
        ['a bomb bag over 99', { bombsMax: 100 }, { bombsMax: 100 }],
        /* a bit past the pearls or songs is none of them: the ones there are still count */
        ['a seventh song bit', { tact: 0xc1 }, { songs: 1 }],
        ['a fourth pearl bit', { symbol: 0xfa }, { pearls: 1 }],
    ])('TWW-04: shows a hacked save as the game holds it: %s', (_, f, counters) => {
        const state = decode(f);
        expect(state).not.toBeNull();
        expect(state.phase).toBe('in_stage');
        expect(state.counters).toMatchObject(counters);
    });

    it('TWW-04: a wallet byte past its table leaves out the capacity alone, the rupees and the rest still read', () => {
        const state = decode({ rupee: 4321, walletSize: 3, maxLife: 40, life: 40 });
        expect(state.counters).toMatchObject({ rupees: 4321, hearts: 10 });
        expect(state.counters).not.toHaveProperty('walletCapacity');
        expect(state.inventoryUnread).toEqual(expect.arrayContaining(['wallet', 'wallet-1000', 'wallet-5000']));
        expect(state.inventory?.filter(id => id.startsWith('wallet'))).toEqual([]);
    });

    it.each<[string, FakeTww]>([
        ['20 hearts, full', { maxLife: 80, life: 80 }],
        ['a full quiver and bag', { items: { 12: 0x27, 13: 0x31 }, arrows: 99, arrowsMax: 99, bombs: 99, bombsMax: 99 }],
        ['a full big wallet', { walletSize: 2, rupee: 5000 }],
        ['no magic meter', { maxMagic: 0, magic: 0 }],
    ])('accepts the top of the range: %s', (_, f) => expect(() => decode(f)).not.toThrow());

    it('counts shards, pearls and songs from their bits', () => {
        const state = decode({
            triforce: 0xff,
            symbol: 0x05,
            tact: 0x3f,
            items: { 12: 0x27, 13: 0x31 },
            arrows: 20,
            arrowsMax: 30,
            bombs: 7,
            bombsMax: 60,
        });
        expect(state.counters).toMatchObject({
            triforceShards: 8,
            pearls: 2,
            songs: 6,
            arrows: 20,
            arrowsMax: 30,
            bombs: 7,
            bombsMax: 60,
        });
        expect(state.flagSets?.['triforce']).toEqual([0xff]);
        expect(state.flagSets?.['collect']).toEqual([0]);
        expect(Object.keys(state.flagSets ?? {}).sort()).toEqual([
            'bosses',
            'chartsDeciphered',
            'chartsHeld',
            'chartsSalvaged',
            'collect',
            'deliveries',
            'events',
            'fieldItems',
            'figurines',
            'itemsGot',
            'salvage',
            'spoilsGot',
            'tbox',
            'triforce',
        ]);
    });

    it.each([
        ['the Hero’s Sword', 0x01],
        ['the Master Sword asleep', 0x03],
        ['the sword half woken', 0x07],
        ['the sword fully woken', 0x0f],
    ])('TWW-15: streams the sword byte as the collect set with the equipment group: %s', (_, sword) =>
        expect(decode({ collect: [sword] }, new Set<TwwEvidenceGroup>(['equipment'])).flagSets).toEqual({
            collect: [sword],
        }));

    it('TWW-15: leaves the collect set out while the equipment group is off', () =>
        expect(decode({ collect: [0x0f] }, new Set<TwwEvidenceGroup>(['quest'])).flagSets).toEqual({
            triforce: [0],
        }));

    it('TWW-73: streams every slot item ever got beside an emptied slot, and only with its group on', () => {
        const roof = { items: { 11: 0x2c }, itemsGot: { 0: 0x01, 12: 0x07, 20: 0x01 } };
        const all = decode(roof, TWW_ALL_GROUPS);
        const got = all.flagSets?.['itemsGot'];
        expect(got).toHaveLength(21);
        expect([got?.[0], got?.[11], got?.[12], got?.[20]]).toEqual([1, 0, 7, 1]);
        /* taken away, so not in the bag, and still got */
        expect(all.inventory).not.toContain('light-arrows');
        expect(evaluate(held('light-arrows'), all)).toBe('met');
        expect(evaluate(held('iron-boots'), all)).toBe('unmet');
        expect(decode(roof, new Set<TwwEvidenceGroup>(['equipment'])).flagSets).not.toHaveProperty('itemsGot');
    });

    it('TWW-04, TWW-15: keeps the sword byte as the game holds it, a bit past the swords too', () =>
        expect(decode({ collect: [0x13] }, new Set<TwwEvidenceGroup>(['equipment'])).flagSets).toEqual({ collect: [0x13] }));
});

/* the inventory's own groups, every item on, the capacities off (their upgrades have tests below) */
const INVENTORY: ReadonlySet<TwwEvidenceGroup> = new Set(['items', 'equipment', 'songs', 'quest']);

describe('inventory', () => {
    it('TWW-05: lists the slots, equipment, songs and pearls held', () => {
        const state = decode({
            items: { 0: 0x20, 8: 0x26, 12: 0x36, 14: 0x50, 15: 0x57, 16: 0x50 },
            collect: [0x03, 0x01, 0x00, 0x01],
            tact: 0x01,
            symbol: 0x04,
        }, INVENTORY);
        expect(state.inventory).toEqual([
            'telescope',
            'picto-box',
            'deluxe-picto-box',
            'bow',
            'magic-arrows',
            'light-arrows',
            'empty-bottle',
            'bottle-1',
            'bottle-1-empty-bottle',
            'fairy',
            'bottle-2',
            'bottle-2-fairy',
            'bottle-3',
            'bottle-3-empty-bottle',
            'master-sword',
            'heros-shield',
            'pirates-charm',
            'winds-requiem',
            'farores-pearl',
        ]);
    });

    /* run ww14 (2026-12-14): the gcsaves Quest Log 1's collect bytes 0f 03 drew one sword and one
     * shield on Quest Status, the full-power Master Sword and the Mirror Shield */
    it.each([
        [[0x01, 0x01], ['heros-sword', 'heros-shield']],
        [[0x03, 0x03], ['master-sword', 'mirror-shield']],
        [[0x0f, 0x03], ['master-sword', 'mirror-shield']],
        [[0x08, 0x02], ['master-sword', 'mirror-shield']],
        [[0x04, 0x00], ['master-sword']],
        [[0x00, 0x01], ['heros-shield']],
        [[0x00, 0x00, 0x00, 0x03, 0x03], ['pirates-charm', 'heros-charm']],
    ])('TWW-05: lists only the sword and shield the menu draws, for collect bytes %j', (collect, held) =>
        expect(decode({ collect }, INVENTORY).inventory).toEqual(held));

    /* runs col-shieldA2 and col-shieldB2 (README, Verification): Quest Status drew the Hero's
     * Shield with collect byte 1 at 0x01 and no shield at 0x00 */
    it.each<[number, string[]]>([
        [0x01, ['heros-shield']],
        [0x00, []],
    ])("TWW-22: ships the Hero's Shield as the menu draws it, for collect byte 1 at %i", (shield, held) => {
        const state = decode({ collect: [0x00, shield] }, TWW_TRACKED);
        expect(state.inventory?.filter(id => id.endsWith('-shield'))).toEqual(held);
        expect(state.inventoryUnread).toBeUndefined();
    });

    it.each<[number[], string[]]>([
        [[0x11], ['heros-sword']],
        [[0x00, 0x06], ['mirror-shield']],
        [[0x00, 0x00, 0x03], ['power-bracelets']],
    ])('TWW-04: a bit no item has draws nothing and the rest still read, for collect bytes %j', (collect, held) =>
        expect(decode({ collect }, INVENTORY).inventory).toEqual(held));

    /* README, Verification, "Every item slot": the item screen drew each of these held in one save
     * and not in another, but forest water, which only the game's message named (Caveats) */
    it.each<[string, FakeTww, string[]]>([
        ['the Wind Waker', { items: { 2: 0x22 } }, ['wind-waker']],
        ['the bow alone', { items: { 12: 0x27 } }, ['bow']],
        ['the Fire and Ice Arrows', { items: { 12: 0x35 } }, ['bow', 'magic-arrows']],
        ['the Light Arrows, which fire the others too', { items: { 12: 0x36 } }, ['bow', 'magic-arrows', 'light-arrows']],
        ['a red potion', { items: { 14: 0x51 } }, ['red-potion', 'bottle-1', 'bottle-1-red-potion']],
        ['a green potion', { items: { 15: 0x52 } }, ['green-potion', 'bottle-2', 'bottle-2-green-potion']],
        ['half the soup', { items: { 16: 0x54 } }, ['half-soup', 'bottle-3', 'bottle-3-half-soup']],
        ['the soup', { items: { 17: 0x55 } }, ['soup', 'bottle-4', 'bottle-4-soup']],
        ['water', { items: { 14: 0x56 } }, ['water', 'bottle-1', 'bottle-1-water']],
        ['a firefly', { items: { 15: 0x58 } }, ['firefly', 'bottle-2', 'bottle-2-firefly']],
        ['forest water', { items: { 16: 0x59 } }, ['forest-water', 'bottle-3', 'bottle-3-forest-water']],
        ['an empty bottle', { items: { 17: 0x50 } }, ['empty-bottle', 'bottle-4', 'bottle-4-empty-bottle']],
        ['nothing', {}, []],
    ])('TWW-22: the shipped set lists %s, and nothing else in the slots, with nothing left unread', (_, f, held) => {
        const state = decode(f, TWW_TRACKED);
        const slots = new Set(TWW_ITEMS.map(i => i.id));
        expect(state.inventory?.filter(id => slots.has(id) || /^bottle-\d/.test(id))).toEqual(held);
        expect(state.inventoryUnread).toBeUndefined();
    });

    it.each<[string, FakeTww, string[]]>([
        ['the first of each', { walletSize: 0, arrowsMax: 30, bombsMax: 30 }, ['wallet', 'quiver', 'bomb-bag']],
        ['the upgrades', { walletSize: 2, arrowsMax: 99, bombsMax: 60 }, ['wallet-5000', 'quiver-99', 'bomb-bag-60']],
        ['no quiver or bag yet', { walletSize: 1, arrowsMax: 0, bombsMax: 0 }, ['wallet-1000']],
    ])('TWW-23: lists the wallet, quiver and bomb bag as their upgrades: %s', (_, f, held) =>
        expect(decode(f, new Set<TwwEvidenceGroup>([...INVENTORY, 'capacities'])).inventory?.filter(id => /^(wallet|quiver|bomb-bag)/.test(id))).toEqual(held));

    it('TWW-04, TWW-23: a quiver no upgrade gives reads not tracked, its capacity and the other upgrades as held', () => {
        const state = decode({ walletSize: 1, arrowsMax: 45, bombsMax: 60 });
        expect(state.counters).toMatchObject({ arrowsMax: 45 });
        expect(state.inventory?.filter(id => /^(wallet|quiver|bomb-bag)/.test(id))).toEqual(['wallet-1000', 'bomb-bag-60']);
        expect(state.inventoryUnread).toEqual(['quiver', 'quiver-60', 'quiver-99']);
    });

    it('TWW-23: lists no upgrades while the capacities are untracked', () =>
        expect(decode({ walletSize: 2, arrowsMax: 99 }, INVENTORY).inventory?.filter(id => /^(wallet|quiver|bomb-bag)/.test(id))).toEqual([]));

    const UPGRADES = ['wallet', 'wallet-1000', 'wallet-5000', 'quiver', 'quiver-60', 'quiver-99', 'bomb-bag', 'bomb-bag-60', 'bomb-bag-99'];
    /* the bags' contents, unread in a set without the bags (shipped since runs cb3-ql1 and cb3-ql3, TWW-43) */
    const BAGGED = TWW_BAG_ITEMS.map(i => i.id);
    it('ITEMS-25: lists as unread the upgrades and the bags while their groups are off, and nothing with every group on', () => {
        expect(decode({ items: { 12: 0x36, 15: 0x51 } }, INVENTORY).inventoryUnread).toEqual([...UPGRADES, ...BAGGED]);
        expect(decode({ items: { 12: 0x36, 15: 0x51 }, arrowsMax: 30, bombsMax: 30 }, TWW_ALL_GROUPS).inventoryUnread).toBeUndefined();
    });

    /* every slot's every item, expected from the tables rather than from another decode */
    const SLOT_CASES = TWW_SLOT_HOLDS.flatMap((holds, slot) => holds.map(no => [slot, no] as const));
    const itemId = (no: number): string => TWW_ITEMS.find(i => i.itemNo === no)?.id ?? `no item ${no}`;
    /* the item screen's third row (README, Verification, "Every item slot") */
    const FIRST_BOTTLE_SLOT = 14;
    const LAST_BOTTLE_SLOT = 17;
    /* slot 8 the Picto Box and its upgrade, slot 12 the bow and its arrows: each holds its earlier stages */
    const CHAIN_SLOTS = new Set([8, 12]);
    it.each(SLOT_CASES)('TWW-22: slot %i holding item %i lists that item, and no other slot’s', (slot, no) => {
        const state = decode({ items: { [slot]: no } }, TWW_TRACKED);
        const holds = TWW_SLOT_HOLDS[slot] ?? [];
        const bottle = slot >= FIRST_BOTTLE_SLOT && slot <= LAST_BOTTLE_SLOT ? slot - FIRST_BOTTLE_SLOT + 1 : 0;
        const expected = CHAIN_SLOTS.has(slot) ? holds.slice(0, holds.indexOf(no) + 1).map(itemId) : [itemId(no)];
        if (bottle > 0) expected.push(`bottle-${bottle}`, `bottle-${bottle}-${itemId(no)}`);
        const slots = new Set(TWW_ITEMS.map(i => i.id));
        expect(state.inventory?.filter(id => slots.has(id) || /^bottle-\d/.test(id))).toEqual(expected);
        expect(state.inventoryUnread).toBeUndefined();
    });

    it('TWW-04: a slot holding an item it cannot reads not tracked, alone', () => {
        const state = decode({ items: { 0: 0x22, 12: 0x27 } });
        expect(state.inventory).toContain('bow');
        expect(state.inventoryUnread).toEqual(['telescope']);
    });
    it('TWW-04: a bottle holding an id no slot holds reads not tracked, the bottle and its contents', () => {
        const state = decode({ items: { 14: 0x5a, 15: 0x50 } });
        expect(state.inventory).toContain('bottle-2');
        expect(state.inventory?.some(id => id.startsWith('bottle-1'))).toBe(false);
        expect(state.inventoryUnread).toEqual(expect.arrayContaining(['bottle-1', 'bottle-1-empty-bottle']));
        expect(state.inventoryUnread?.every(id => id.startsWith('bottle-1'))).toBe(true);
    });
});

describe('position', () => {
    it("reads Link's actor: position, heading, room", () =>
        expect(decode({ pos: [1.5, 2, -3], angleY: -0x4000, stayNo: 3 }).position).toEqual({
            x: 1.5,
            y: 2,
            z: -3,
            headingDeg: 270,
            roomId: 3,
        }));
    /* the Savage Labyrinth's three stages repeat each other's room numbers: the stage read
     * tells them apart on the one map, and the place stays one */
    it.each([
        ['Cave09', 3, 103],
        ['Cave10', 3, 203],
        ['Cave11', 0, 300],
        ['M_NewD2', 3, 3],
        ['sea', 44, 44],
    ] as const)('TWW-14: %s room %s is map room %s', (stage, stayNo, roomId) =>
        expect(decode({ stage, stayNo })).toMatchObject({ phase: 'in_stage', position: { roomId } }));
    it('TWW-14: the Labyrinth stays one place whichever stage Link is in', () =>
        expect(new Set(['Cave09', 'Cave10', 'Cave11'].map(stage => decode({ stage, stayNo: 3 }).locationId))).toEqual(
            new Set(['savage-labyrinth']),
        ));
    /* d_s_play.cpp: a new stage's name is set frames before Link's new actor; the pointer is
     * still the old one */
    it.each<[string, FakeTww]>([
        ['another process', { procName: 0x10 }],
        ['a room the stage has left', { stayNo: 11, roomNo: 0 }],
        ['no room yet', { stage: 'M_NewD2', stayNo: -1 }],
        ['no sea sector yet', { stage: 'sea', stayNo: -1 }],
        /* entering the Labyrinth from the sea: the old actor's room is no Labyrinth room */
        ['the sea actor in the Labyrinth', { stage: 'Cave09', stayNo: 0, roomNo: 44 }],
    ])("reads loading while Link's actor is stale: %s", (_, f) =>
        expect(decode(f)).toMatchObject({ phase: 'loading', position: null }));
    /* no list of what it left off without the inventory: the whole inventory is unknown */
    it.each<[string, FakeTww, ReadonlySet<TwwEvidenceGroup>, boolean, boolean]>([
        ['in play', {}, TWW_ALL_GROUPS, true, false],
        ['in play, the shipped groups', {}, TWW_TRACKED, true, false],
        ['in play, the inventory not shipped', {}, new Set(['position']), false, false],
        ['while a stage loads', { stage: 'M_NewD2', linkPtr: 0 }, TWW_ALL_GROUPS, false, false],
        ['at the title', { stage: 'Name', linkPtr: 0 }, TWW_TRACKED, false, false],
    ])('carries the inventory only when it read it: %s', (_, f, tracked, read, unread) => {
        const state = decode(f, tracked);
        expect(state.inventory !== undefined).toBe(read);
        expect(state.inventoryUnread !== undefined).toBe(unread);
    });
    it('throws on a pointer outside MEM1', () =>
        expect(() => decode({ linkPtr: 0x90000000 })).toThrow(/outside MEM1/));
});

describe('evidence groups', () => {
    it('TWW-04: ships the groups the runs confirmed, and nothing else', () => {
        expect([...TWW_TRACKED].sort()).toEqual([
            'actors',
            'arrows',
            'bags',
            'bombs',
            'bosses',
            /* checked on screen on 2026-12-16 (README, Verification, "Checked on screen") */
            'capacities',
            'charts',
            'chests',
            'equipment',
            'events',
            'fieldItems',
            'figurines',
            'hearts',
            'items',
            /* untested in play (README, Caveats) */
            'itemsGot',
            'magic',
            'position',
            'quest',
            'rupees',
            /* checked on screen on 2026-12-16 (#5; README, Verification, "Checked on screen") */
            'salvage',
            'songs',
            'wind',
        ]);
        const state = decode(
            {
                maxLife: 12,
                life: 11,
                rupee: 32,
                walletSize: 0,
                maxMagic: 16,
                magic: 8,
                arrows: 39,
                arrowsMax: 60,
                bombs: 28,
                bombsMax: 30,
                triforce: 1,
                items: { 0: 0x20, 12: 0x27, 13: 0x31 },
                /* Western Fairy Island's fairy met */
                event: { 0x30: 0x02 },
            },
            TWW_TRACKED,
        );
        expect(state.counters).toEqual({
            hearts: 2.75,
            heartsMax: 3,
            heartPieces: 0,
            rupees: 32,
            magic: 8,
            magicMax: 16,
            triforceShards: 1,
            pearls: 0,
            songs: 0,
            arrows: 39,
            bombs: 28,
            /* the chests' bits, five of them the Tingle Statues' (TWW-41) */
            tingleStatues: 0,
            /* every figurine verified on its stand (TWW-34) */
            figurines: 0,
            /* the charts (TWW-40) */
            treasureCharts: 0,
            triforceCharts: 0,
            chartsDeciphered: 0,
            chartTreasure: 0,
            /* the capacities (TWW-46): the smallest wallet, the first quiver upgrade, the first
             * bomb bag */
            walletCapacity: 200,
            arrowsMax: 60,
            bombsMax: 30,
            greatFairies: 1,
            /* no wind written: calm */
            wind: 8,
        });
        expect(state.inventory).toEqual(['telescope', 'bow', 'bombs', 'triforce-shard-1', 'wallet', 'quiver-60', 'bomb-bag']);
        expect(state.flagSets).toEqual({
            triforce: [1],
            itemsGot: Array(21).fill(0),
            collect: [0],
            tbox: Array(16 * 4).fill(0),
            fieldItems: Array(16 * 8).fill(0),
            /* each sea sector's salvage word (#5) */
            salvage: Array(50 * 2).fill(0),
            figurines: Array(17).fill(0),
            bosses: [0, 0],
            chartsHeld: Array(16).fill(0),
            chartsSalvaged: Array(16).fill(0),
            chartsDeciphered: [0],
            events: EVENT_BYTES.map(b => (b === 0x30 ? 0x02 : 0)),
            deliveries: [0, 0, 0, 0],
            spoilsGot: [0],
        });
        expect(state.enemies).toEqual([]);
        expect(state.npcs).toEqual([]);
    });

    /* runs ww14 to ww18 and ww28 (2026-12-14): the pause menus of the gcsaves file and the CryZe
     * saves, each slot and bit held in one and not in another (the maintainer, 2026-12-15) */
    it('TWW-22: ships the item grid, equipment, songs, pearls and shards the menus confirmed', () => {
        const state = decode(
            {
                items: { 0: 0x20, 1: 0x78, 2: 0x22, 6: 0x34, 8: 0x26, 12: 0x27, 13: 0x31, 14: 0x53, 15: 0x57, 16: 0x50, 19: 0x2f },
                collect: [0x0f, 0x03, 0x01, 0x03, 0x01],
                tact: 0x3f,
                symbol: 0x07,
                triforce: 0xff,
                arrows: 1,
                arrowsMax: 30,
                bombs: 1,
                bombsMax: 30,
            },
            TWW_TRACKED,
        );
        expect(state.inventory).toEqual([
            'telescope',
            'sail',
            'wind-waker',
            'deku-leaf',
            'picto-box',
            'deluxe-picto-box',
            'bow',
            'bombs',
            'blue-potion',
            'bottle-1',
            'bottle-1-blue-potion',
            'fairy',
            'bottle-2',
            'bottle-2-fairy',
            'empty-bottle',
            'bottle-3',
            'bottle-3-empty-bottle',
            'hookshot',
            'master-sword',
            'mirror-shield',
            'power-bracelets',
            'pirates-charm',
            'heros-charm',
            ...TWW_SONGS.map(s => s.id),
            ...TWW_PEARLS.map(s => s.id),
            ...TWW_SHARD_ITEMS.map(s => s.id),
            /* the capacities' upgrades (TWW-46) */
            'wallet',
            'quiver',
            'bomb-bag',
        ]);
        expect(state.counters).toMatchObject({ triforceShards: 8, pearls: 3, songs: 6 });
    });

    /* runs ww24 and ww26 (2026-12-14): Link's pin on the built map stood where each screen, and
     * Windfall's mini-map, had him, in two saves */
    it("TWW-09: ships Link's position, heading and room", () =>
        expect(decode({ pos: [1.5, 2, -3], angleY: 0x4000, stayNo: 3 }, TWW_TRACKED).position).toEqual({
            x: 1.5,
            y: 2,
            z: -3,
            headingDeg: 90,
            roomId: 3,
        }));

    /* runs ww9 and ww15 (2026-12-14): a bomb held up went off, the count beside it 28 to 27 and
     * 27 to 26 in two saves */
    it('TWW-06: reads the bombs held, as the count beside them', () =>
        expect(decode({ bombs: 27, bombsMax: 30, items: { 13: 0x31 } }, TWW_TRACKED).counters?.['bombs']).toBe(27));
    it('TWW-06: reads no bombs before the bombs are in their slot (a count no screen shows)', () =>
        expect(decode({ bombs: 27, bombsMax: 30 }, TWW_TRACKED).counters).not.toHaveProperty('bombs'));

    /* run ww28 (2026-12-14): a blue potion drunk in Ganon's Tower filled the HUD's doubled meter
     * from half (17 of 32) to full, and emptied the bottle the menu showed */
    it.each<[string, FakeTww, Record<string, number>]>([
        ['a doubled meter, half full', { maxMagic: 32, magic: 17 }, { magic: 17, magicMax: 32 }],
        ['a doubled meter, full', { maxMagic: 32, magic: 32 }, { magic: 32, magicMax: 32 }],
        ['a single meter', { maxMagic: 16, magic: 8 }, { magic: 8, magicMax: 16 }],
        ['no meter yet', { maxMagic: 0, magic: 0 }, { magic: 0, magicMax: 0 }],
    ])('TWW-10: reads the magic meter: %s', (_, f, magic) =>
        expect(decode(f, TWW_TRACKED).counters).toMatchObject(magic));
    it('TWW-04, TWW-10: shows magic past its meter in the shipped set', () =>
        expect(decode({ maxMagic: 16, magic: 17 }, TWW_TRACKED).counters).toMatchObject({ magic: 17, magicMax: 16 }));

    /* run ww42 (2026-12-15): a pot broken on Windfall gave a green rupee, the HUD's counter 004
     * to 005; the saves' counters matched it at 4, 32, 60, 200 and 820 in runs ww7 to ww28 */
    it.each<[string, FakeTww, number]>([
        ['before the pot', { rupee: 4, walletSize: 0 }, 4],
        ['after it', { rupee: 5, walletSize: 0 }, 5],
        ['a full small wallet', { rupee: 200, walletSize: 0 }, 200],
        ['in the biggest wallet', { rupee: 820, walletSize: 2 }, 820],
    ])('TWW-13: reads the rupees as the HUD counts them: %s', (_, f, rupees) =>
        expect(decode(f, TWW_TRACKED).counters?.['rupees']).toBe(rupees));
    /* checked on screen on 2026-12-16 (README, Verification, "Checked on screen") */
    it('TWW-13, TWW-46: reads the wallet in the shipped set, each size as the game sets it', () => {
        expect(decode({ rupee: 4, walletSize: 0 }, TWW_TRACKED).counters?.['walletCapacity']).toBe(200);
        expect(decode({ rupee: 4, walletSize: 1 }, TWW_TRACKED).counters?.['walletCapacity']).toBe(1000);
        expect(decode({ rupee: 4, walletSize: 2 }, TWW_TRACKED).counters?.['walletCapacity']).toBe(5000);
    });
    it('TWW-13: reads the wallet with the capacities alone, and no rupees there', () => {
        const counters = decode({ rupee: 201, walletSize: 1, arrowsMax: 60, bombsMax: 30 }, new Set<TwwEvidenceGroup>(['capacities'])).counters;
        expect(counters).toEqual({ arrowsMax: 60, bombsMax: 30, walletCapacity: 1000 });
        expect(decode({ walletSize: 3 }, new Set<TwwEvidenceGroup>(['capacities'])).counters).toEqual({ arrowsMax: 0, bombsMax: 0 });
    });
    it('TWW-04, TWW-13: shows rupees past the wallet, and with a wallet the game has no size for, in the shipped set', () => {
        expect(decode({ rupee: 201, walletSize: 0 }, TWW_TRACKED).counters).toMatchObject({ rupees: 201, walletCapacity: 200 });
        const odd = decode({ rupee: 4, walletSize: 3 }, TWW_TRACKED).counters;
        expect(odd).toMatchObject({ rupees: 4 });
        expect(odd).not.toHaveProperty('walletCapacity');
    });

    it("the README's Untracked table lists exactly the groups still off", () => {
        const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');
        const table = readme.slice(readme.indexOf('### Untracked'));
        const listed = [...table.matchAll(/^\| `([a-zA-Z]+)` \|/gm)].map(m => m[1]);
        expect(listed.sort()).toEqual(TWW_EVIDENCE_GROUPS.filter(g => !TWW_TRACKED.has(g)).sort());
    });

    it("TWW-46: the README's Caveats, before Limitations and pointing to it, mark what is still untested", () => {
        const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');
        const start = readme.indexOf('\n## Caveats\n');
        const end = readme.indexOf('\n## Limitations\n');
        expect(start).toBeGreaterThan(0);
        expect(end).toBeGreaterThan(start);
        const caveats = readme.slice(start, end);
        expect(caveats).toContain('](#limitations)');
        const items = caveats.split('\n- ').slice(1);
        const item = (topic: RegExp) => {
            const found = items.filter(i => topic.test(i));
            expect(found, String(topic)).toHaveLength(1);
            return found[0] ?? '';
        };
        expect(item(/^\*\*Figurine pictures/)).toMatch(/Accepted as is/);
        /* TWW-68, TWW-70: read off the code, and found on the disc (disc.test.ts, 2026-12-30), but followed in no run yet */
        expect(item(/^\*\*Steps ticked by a scene/)).toMatch(/\(untested in play\)/);
        expect(item(/^\*\*Next's spots on the Map/)).toMatch(/\(untested in play\)/);
        /* untested still: Tingle Island's payment, the events the rewards are read from and forest water; the
         * rest were checked on screen on 2026-12-16 */
        expect(item(/^\*\*Rewards ticked by the save's events/)).toMatch(/\(untested\)/);
        expect(item(/^\*\*Tingle Island's payment/)).toMatch(/\(untested\)/);
        expect(item(/^\*\*Forest water in a bottle/)).toMatch(/\(untested\)/);
        expect(item(/^\*\*Two map pins/)).toMatch(/position approximate/);
        expect(item(/^\*\*The wind/)).toMatch(/\(untested\)/);
        /* TWW-73: no run has stood in a fight that swaps the items */
        expect(item(/^\*\*What the game takes away/)).toMatch(/\(untested in play\)/);
        expect(items.filter(i => /\(untested\)/.test(i))).toHaveLength(4);
        expect(items.filter(i => /^\*\*(Wallet, quiver and bomb bag|Sunken treasure)/.test(i))).toEqual([]);
    });

    it('TWW-04: reads no arrows without the bow (a count no screen shows)', () =>
        expect(decode({ arrows: 60, arrowsMax: 60 }, TWW_TRACKED).counters?.['arrows']).toBeUndefined());

    it('TWW-04: leaves out an untracked group rather than reading it as zero', () => {
        const state = decode({ maxLife: 12, life: 12 }, new Set<TwwEvidenceGroup>(['rupees']));
        expect(state.counters).toEqual({ rupees: 57 });
        expect(state.inventory).toBeUndefined();
        expect(state.flagSets).toBeUndefined();
    });

    /* runs ww24 and ww26 (2026-12-14): Link's pin on the built map stood where each screen, and
     * Windfall's mini-map, had him, in two saves */
    it("TWW-09: ships Link's position, heading and room", () =>
        expect(decode({ pos: [1.5, 2, -3], angleY: 0x4000, stayNo: 3 }, TWW_TRACKED).position).toEqual({
            x: 1.5,
            y: 2,
            z: -3,
            headingDeg: 90,
            roomId: 3,
        }));

    it('does not read an untracked group, so its bad value cannot throw', () =>
        expect(() => decode({ walletSize: 9 }, new Set<TwwEvidenceGroup>(['hearts']))).not.toThrow());

    it('ships the inventory only when every group it draws on is tracked', () => {
        const all = new Set(TWW_ALL_GROUPS);
        all.delete('songs');
        expect(decode({ items: { 0: 0x20 } }, all).inventory).toBeUndefined();
    });
});

describe('collectibles and creatures', () => {
    const BOKOBLIN = 0x00be;
    const ARYLL = 0x0143;
    const queue: FakeTww['actors'] = [
        { at: FAKE_ACTORS_AT, procId: 7, procName: BOKOBLIN, pos: [10, 0, 20], roomNo: 3 },
        { at: FAKE_ACTORS_AT + 0x1000, procId: 8, procName: ARYLL, pos: [30, 0, 40], roomNo: 3 },
    ];

    it('TWW-26: streams the save tables, field items and salvage once their groups are on', () => {
        const state = decode({ stayNo: 3, savedTables: { 2: { tbox: 1 } }, ocean: { 1: 2 } });
        expect(state.flagSets?.['tbox']?.slice(8, 12)).toEqual([1, 0, 0, 0]);
        expect(state.flagSets?.['fieldItems']).toHaveLength(128);
        expect(state.flagSets?.['salvage']?.slice(2, 4)).toEqual([2, 0]);
    });

    it.each([
        ['chests', 'tbox'],
        ['fieldItems', 'fieldItems'],
        ['salvage', 'salvage'],
        ['bosses', 'bosses'],
    ] as const)('TWW-26: leaves out only the %s set when its group alone is off', (group, set) => {
        const state = decode({ stayNo: 3 }, new Set([...TWW_ALL_GROUPS].filter(g => g !== group)));
        expect(state.flagSets).not.toHaveProperty(set);
        for (const other of ['tbox', 'fieldItems', 'salvage', 'bosses'].filter(s => s !== set)) expect(state.flagSets).toHaveProperty(other);
    });

    it('TWW-36: streams the bosses with their group alone on, and no other save set', () => {
        const state = decode({ stayNo: 3, savedTables: { 6: { dungeonItem: 0x08 } } }, new Set<TwwEvidenceGroup>(['bosses']));
        expect(state.flagSets).toEqual({ bosses: [0x40, 0] });
    });

    it('TWW-27: lists the loaded enemies and characters, each in its own room, not Link\'s, with actors on', () => {
        const state = decode({ stayNo: 2, actors: queue });
        expect(state.enemies).toEqual([{ id: 'actor-7', label: 'Bokoblin', x: 10, y: 0, z: 20, headingDeg: 0, roomId: 3 }]);
        expect(state.npcs).toEqual([{ id: 'actor-8', label: 'Aryll', x: 30, y: 0, z: 40, headingDeg: 0, roomId: 3 }]);
    });

    it('TWW-27: numbers a creature in the Savage Labyrinth by its part, as the map does', () =>
        expect(decode({ stage: 'Cave10', stayNo: 2, actors: queue }).enemies?.[0]?.roomId).toBe(203));

    /* a boss's room, its table's bits: 0x20 the opening scene played, 0x08 the boss beaten */
    const GOHMA = { at: FAKE_ACTORS_AT, procId: 9, procName: 0x00eb, pos: [0, 0, 0] as const, health: 7, maxHealth: 10 };
    it.each([
        ['before the opening scene', { currentTable: { dungeonItem: 0x17 } }, false],
        ['in the fight', { currentTable: { dungeonItem: 0x37 } }, true],
        ['once beaten', { currentTable: { dungeonItem: 0x3f } }, false],
        ['with only a saved table saying so, not the stage\'s own copy', { currentTable: { dungeonItem: 0 }, savedTables: { 3: { dungeonItem: 0x37 } } }, false],
        ['in a rematch in Ganon\'s Tower, whose table says nothing', { stage: 'Xboss0', currentTable: { dungeonItem: 0 } }, true],
    ])('TWW-65: a hurt boss %s keeps his health, and is marked only in the fight', (_, f, fighting) => {
        const [gohma] = decode({ stage: 'M_DragB', stayNo: 0, danStageNo: 3, actors: [GOHMA], ...f }).enemies ?? [];
        expect(gohma?.health).toEqual({ left: 7, full: 10 });
        expect(gohma?.boss).toBe(fighting ? true : undefined);
    });

    const actorsOff = new Set([...TWW_ALL_GROUPS].filter(g => g !== 'actors'));

    it('TWW-27: leaves the lists out (not empty) with actors off, and never walks the queue', () => {
        const state = decode({ stayNo: 3, actors: queue, queueSize: 99 }, actorsOff);
        expect(state).not.toHaveProperty('enemies');
        expect(state).not.toHaveProperty('npcs');
    });

    it('throws when the state is asked for actors the read did not walk', () => {
        const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3 })), actorsOff);
        if (!raw) throw new Error('no read');
        expect(() => twwState(raw, 1, TWW_ALL_GROUPS)).toThrow(/actors are tracked but the queue was not read/);
    });
});

describe('the Nintendo Gallery', () => {
    /* each figurine register its own value, so the set's order shows: figurines 0-7 in mFlags[0x95],
     * 80-87 in mFlags[0xB1], 128-133 in mFlags[0x80] (l_figure_comp); 0x96 and 0x7F, beside them, full */
    const event = {
        0x95: 0x01, 0x94: 0x02, 0x93: 0x03, 0x92: 0x04, 0x91: 0x05, 0x90: 0x06, 0x8f: 0x07, 0x8e: 0x08,
        0x8d: 0x09, 0x8c: 0x0a, 0xb1: 0x0b, 0x9c: 0x0c, 0x84: 0x0d, 0x83: 0x0e, 0x82: 0x0f, 0x81: 0x10,
        0x80: 0xff, 0x96: 0xff, 0x7f: 0xff,
    };
    const all = new Set(Array.from({ length: TWW_FIGURINE_COUNT }, (_, i) => i));

    it('TWW-34: streams the figurine registers in l_figure_comp\'s order, and nothing beside them', () => {
        const set = decode({ stayNo: 3, event }).flagSets?.['figurines'];
        expect(set).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 0xff]);
    });

    it('TWW-34: counts the figurines made only once every one is verified, and not the bits past the last', () => {
        const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, event })), TWW_ALL_GROUPS);
        if (!raw) throw new Error('no read');
        /* the bits set in 1 to 16 (33), and 6 of mFlags[0x80]'s 8 bits */
        expect(twwState(raw, 1, TWW_ALL_GROUPS, all).counters?.['figurines']).toBe(39);
        const short = new Set(all);
        short.delete(0x85);
        expect(twwState(raw, 1, TWW_ALL_GROUPS, short).counters).not.toBeUndefined();
        expect(twwState(raw, 1, TWW_ALL_GROUPS, short).counters).not.toHaveProperty('figurines');
        /* as many numbers as figurines, one of them no figurine: still one unverified */
        short.add(TWW_FIGURINE_COUNT);
        expect(twwState(raw, 1, TWW_ALL_GROUPS, short).counters).not.toHaveProperty('figurines');
    });

    it('TWW-34: ships the set and the count, every figurine verified', () => {
        const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, event })), TWW_TRACKED);
        if (!raw) throw new Error('no read');
        expect(TWW_VERIFIED_FIGURINES.size).toBe(TWW_FIGURINE_COUNT);
        const state = twwState(raw, 1, TWW_TRACKED);
        expect(state.flagSets?.['figurines']).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 0xff]);
        expect(state.counters?.['figurines']).toBe(39);
    });

    it('TWW-34: streams neither the set nor the count with figurines off', () => {
        const off = new Set([...TWW_ALL_GROUPS].filter(g => g !== 'figurines'));
        const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, event })), off);
        if (!raw) throw new Error('no read');
        const state = twwState(raw, 1, off, all);
        expect(state.flagSets).not.toBeUndefined();
        expect(state.flagSets).not.toHaveProperty('figurines');
        expect(state.counters).not.toHaveProperty('figurines');
    });
});

describe('the read', () => {
    it('gives no state while the frame counter moves under every read', () => {
        const mem = fakeTwwMem1();
        const base = fakeTwwMemory(mem);
        const counterAt = TWW_SYMBOLS.g_Counter - MEM1_START;
        let frame = 0;
        const memory = {
            ...base,
            read: (address: bigint, length: number) => {
                if (Number(address) === TWW_SYMBOLS.g_Counter)
                    new DataView(mem.buffer).setUint32(counterAt, ++frame);
                return base.read(address, length);
            },
        };
        expect(readTwwRaw(memory)).toBeNull();
    });

    /* the game steps as the actors are read, one by one or all at once: that walk is dropped with
     * its frame, and the next frame's is shown whole */
    it.each([
        ['one by one', false],
        ['all at once', true],
    ])('TWW-84: walks the actors inside the frame check, read %s', (_, together) => {
        const COUNT = 6;
        const frameOf = (frame: number, x: number) =>
            fakeTwwMemory(
                fakeTwwMem1({
                    stayNo: 3,
                    frame,
                    actors: Array.from({ length: COUNT }, (_, i) => ({ at: FAKE_ACTORS_AT + i * 0x1000, procId: i, procName: 0x00be, pos: [x, 0, 0] })),
                }),
            );
        let now = frameOf(1, 10);
        const next = frameOf(2, 20);
        let steps = false;
        const step = () => {
            if (steps) now = next;
        };
        const read: GameMemory['read'] = (address, length) => {
            const bytes = now.read(address, length);
            if (Number(address) === FAKE_ACTORS_AT) step();
            return bytes;
        };
        const memory: GameMemory = {
            ...now,
            read,
            ...(together ? { readMany: (addresses, length) => addresses.map(a => now.read(a, length)).map((b, i, all) => (i === all.length - 1 ? (step(), b) : b)) } : {}),
        };
        const session = twwSource.createSession(memory);
        const xs = () => session?.poll()?.enemies?.map(e => e.x);
        expect(xs()).toEqual(Array.from({ length: COUNT }, () => 10));
        steps = true;
        expect(xs()).toEqual(Array.from({ length: COUNT }, () => 20));
    });

    it('TWW-84: a session remembers its own places, and no other session does', () => {
        const base = fakeTwwMemory(
            fakeTwwMem1({ stayNo: 3, actors: Array.from({ length: 200 }, (_, i) => ({ at: FAKE_ACTORS_AT + i * 0x1000, procId: i, procName: 0x00be, pos: [i, 0, 0] })) }),
        );
        let calls = 0;
        const memory: GameMemory = {
            ...base,
            read: (address, length) => {
                calls++;
                return base.read(address, length);
            },
            readMany: (addresses, length) => {
                calls++;
                return addresses.map(a => base.read(a, length));
            },
        };
        const poll = (session: ReturnType<typeof twwSource.createSession>) => {
            calls = 0;
            expect(session?.poll()?.enemies).toHaveLength(200);
            return calls;
        };
        const session = twwSource.createSession(memory);
        expect(poll(session)).toBeGreaterThan(200);
        expect(poll(session)).toBeLessThan(15);
        expect(poll(twwSource.createSession(memory))).toBeGreaterThan(200);
    });

    it("gives no state while Link's actor can't be read (its pointer in MEM1, its bytes past it)", () =>
        expect(readTwwRaw(fakeTwwMemory(fakeTwwMem1({ linkPtr: 0x817fff00 })))).toBeNull());

    /* each read blocked in turn, with every group on: the sample is dropped, never decoded without it */
    it.each([
        ['the save bits', TWW_SYMBOLS.g_dComIfG_gameInfo + SAVE_BITS_AT],
        ['the actor queue', TWW_SYMBOLS.g_fopAcTg_Queue],
        ['a queued actor', FAKE_ACTORS_AT],
        ['the wind', TWW_SYMBOLS.g_env_light + O.wind],
    ])('gives no state while %s can\'t be read', (_, blocked) => {
        const base = fakeTwwMemory(fakeTwwMem1({ stayNo: 3, actors: [{ at: FAKE_ACTORS_AT, procId: 1, procName: 0x00be, pos: [0, 0, 0] }] }));
        let tried = false;
        const memory = {
            ...base,
            read: (address: bigint, length: number) => {
                if (Number(address) === blocked) {
                    tried = true;
                    return null;
                }
                return base.read(address, length);
            },
        };
        expect(readTwwRaw(base, TWW_ALL_GROUPS)).not.toBeNull();
        expect(readTwwRaw(memory, TWW_ALL_GROUPS)).toBeNull();
        expect(tried).toBe(true);
    });
});

describe('the source', () => {
    it('is pinned to the US disc, rev 0', () =>
        expect([...twwSource.supportedBuildIds.keys()]).toEqual(['GZLE01.00']));
    it('polls a state from memory', () => {
        const session = twwSource.createSession(fakeTwwMemory(fakeTwwMem1({ stage: 'sea', stayNo: 13 })));
        expect(session?.poll()).toMatchObject({ phase: 'in_stage', locationId: 'dragon-roost-island' });
    });
    it('returns no state while memory is unreadable', () => {
        const session = twwSource.createSession({
            ...fakeTwwMemory(new Uint8Array(0)),
        });
        expect(session?.poll()).toBeNull();
    });
});
