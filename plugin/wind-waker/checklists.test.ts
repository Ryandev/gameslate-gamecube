import { checkCatalogue, getCollectibleStatus, getReferenceEntryStatus, createEvaluationContext, type GameState } from '@mabelguide/sdk';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEART_PIECES } from './guide/heart-pieces.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { HEART_PIECE_SLOTS, heartPieceChecklist, type HeartPieceSlot } from './heart-pieces.js';
import { chestPinId, fieldItemPinId } from './pin-ids.js';
import { TREASURE_CHART_COLLECT_NO } from './charts.js';
import { EVENT_BYTES } from './events.js';
import { GREAT_FAIRY_EVENTS } from './great-fairies.js';
import { TREASURE_CHARTS } from './guide/charts.js';
import { TWW_SEA_ROOMS } from './stages.js';
import { SHARDS, shardWhere } from './guide/triforce.js';
import { TWW_SHARD_ITEMS } from './items.js';
import { catalogue } from './pack.js';
import { TWW_PLACES } from './places.js';
import { TWW_ICON_TEXTURES } from './icons.js';

/*
 * The Inventory tab's checklists and the shard slots' guide (the maintainer, 2026-12-15): each row
 * says where and how, with the items it takes shown held or not, rather than "No requirement data".
 */

const state = (over: Partial<GameState>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'windfall-island',
    position: null,
    objectives: {},
    flags: {},
    ...over,
});
const set = (id: string) => {
    const found = catalogue.collectibles.find(c => c.id === id);
    if (!found?.entries) throw new Error(`no checklist ${id}`);
    return { ...found, entries: found.entries };
};
const itemIds = new Set(catalogue.items.map(i => i.id));

describe('the Triforce Shards', () => {
    const shardEntry = (no: number) => {
        const e = ITEM_GUIDE.find(x => x.item === `triforce-shard-${no}`);
        if (!e) throw new Error(`no entry for shard ${no}`);
        return e;
    };

    it('TWW-38: the guide has the eight shards, numbered 1 to 8 once each', () =>
        expect(SHARDS.map(s => s.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]));

    it.each(TWW_SHARD_ITEMS.map(i => i.id))('TWW-38: tapping the %s slot opens its chart, Tingle and where it is sunk', id => {
        const e = ITEM_GUIDE.find(x => x.item === id);
        expect(e?.rows?.map(r => r.label)).toEqual(['Chart', 'Deciphering']);
        expect(e?.where).toMatch(/^Sunk at /);
        expect(e?.needs).toContain('grappling-hook');
        expect(TWW_PLACES.has(e?.locationId ?? '')).toBe(true);
    });

    it('TWW-38: a shard’s needs are catalogue items', () => {
        for (const s of SHARDS) for (const id of s.needItems) expect(itemIds.has(id), `${s.no}: ${id}`).toBe(true);
    });

    it('TWW-38: a shard’s slot reads done once that shard is held, and only that one', () => {
        const s = state({ inventory: ['triforce-shard-3'] });
        const ctx = createEvaluationContext(catalogue, s);
        expect(getReferenceEntryStatus(shardEntry(3), s, ctx)).toBe('done');
        expect(getReferenceEntryStatus(shardEntry(4), s, ctx)).toBe('not_done');
    });

    it('TWW-38: the checklist names each shard for where it lies, says how to get it, and lists its items', () => {
        const triforce = set('triforce');
        expect(triforce.entries.map(e => e.name)).toEqual(SHARDS.map(s => s.name));
        for (const [i, e] of triforce.entries.entries()) {
            const s = SHARDS[i];
            if (!s) throw new Error('no shard');
            expect(e.where).toBe(shardWhere(s));
            expect(e.where).toContain(s.chart);
            expect(e.where).toContain(s.sunk);
            expect(e.needItems).toEqual(s.needItems);
            expect(e.needs).toBeUndefined();
        }
    });

    it('TWW-38: shard n reads collected from bit n - 1 of the Triforce set, and missing from the others', () => {
        const triforce = set('triforce');
        const withBits = (b: number) => state({ flagSets: { triforce: [b] } });
        for (const [i, e] of triforce.entries.entries()) {
            expect(getCollectibleStatus(e, withBits(1 << i))).toBe('collected');
            expect(getCollectibleStatus(e, withBits(0xff & ~(1 << i)))).toBe('missing');
        }
    });

    it('draws each checklist row with its shard’s own picture, the one the Triforce grid shows (design rule 7)', () => {
        const triforce = set('triforce');
        const gridIcon = (id: string) => catalogue.items.find(i => i.id === id)?.icon;
        expect(triforce.entries.map(e => e.icon)).toEqual(TWW_SHARD_ITEMS.map(i => gridIcon(i.id)));
        expect(triforce.icon).toBe(gridIcon('triforce-shard-1'));
        for (const e of triforce.entries) expect(TWW_ICON_TEXTURES).toHaveProperty(String(e.icon));
    });

    it('the catalogue with its checklists passes the pack contract', () => expect(checkCatalogue(catalogue)).toEqual([]));
});

describe('the Pieces of Heart', () => {
    const pieces = set('pieces-of-heart');
    const entry = (id: string) => {
        const e = pieces.entries.find(x => x.id === id);
        if (!e) throw new Error(`no piece ${id}`);
        return e;
    };
    it("draws the piece of heart's own picture as the list's marker, not the container's", () => {
        expect(pieces.icon).toBe('heart-piece');
        expect(TWW_ICON_TEXTURES['heart-piece']).toBe('heart_up_02.bti');
        expect(TWW_ICON_TEXTURES['heart-container']).toBe('heart_up_01.bti');
    });

    /* a save with only this slot's bits set (on), or every bit but them (off), counted from the
     * decomp's layouts here rather than from the condition under test */
    const slotSave = (slot: HeartPieceSlot, on: boolean) => {
        const [set, start, no, bits = 1] = bitsOf(slot);
        const sizes = { tbox: 16 * 4, fieldItems: 16 * 8, salvage: 50 * 2, chartsSalvaged: 16, events: EVENT_BYTES.length, deliveries: 4 };
        const flagSets = Object.fromEntries(Object.entries(sizes).map(([id, n]) => [id, new Array<number>(n).fill(on ? 0 : 0xff)]));
        const mask = ((1 << bits) - 1) << (no & 7);
        const bytes = flagSets[set];
        if (!bytes) throw new Error(set);
        bytes[start + (no >> 3)] = on ? mask : 0xff & ~mask;
        return state({ flagSets, inventory: [] });
    };
    /* the set, the byte its entry starts at, its first bit there, and how many bits */
    const bitsOf = (slot: HeartPieceSlot): [string, number, number, number?] => {
        switch (slot.kind) {
            case 'chest':
                return ['tbox', slot.table * 4, slot.no];
            case 'fieldItem':
                return ['fieldItems', slot.table * 8, slot.bit];
            case 'salvage':
                return ['salvage', slot.sector * 2, slot.bit];
            case 'chart':
                return ['chartsSalvaged', 0, (TREASURE_CHART_COLLECT_NO[slot.no - 1] ?? 0) - 1];
            case 'event':
                return ['events', EVENT_BYTES.indexOf(slot.no >> 8), Math.log2(slot.no & 0xff)];
            case 'letter':
                return ['events', EVENT_BYTES.indexOf(slot.byte), 0, 2];
            case 'delivery':
                return ['deliveries', 0, slot.no];
        }
    };

    it('TWW-37: the Pieces of Heart card opens a checklist of all 44, each with its place and where to find it', () => {
        expect(pieces.counter).toBe('heartPieces');
        expect(catalogue.inventoryLayouts.some(l => l.kind === 'counters' && l.counters.includes('heartPieces'))).toBe(true);
        expect(pieces.entries).toHaveLength(HEART_PIECES.length);
        expect(HEART_PIECES).toHaveLength(44);
        expect(new Set(pieces.entries.map(e => e.id)).size).toBe(44);
        for (const e of pieces.entries) {
            expect(e.locationName, e.id).toBeTruthy();
            expect(e.where, e.id).toBeTruthy();
            expect(e.needs, e.id).toBeUndefined();
            for (const id of e.needItems ?? []) expect(itemIds.has(id), `${e.id}: ${id}`).toBe(true);
        }
    });

    it.each([...HEART_PIECE_SLOTS])('TWW-37: %s reads taken from its slot’s bit, and no other', (id, slot) => {
        const e = entry(id);
        expect(getCollectibleStatus(e, slotSave(slot, true))).toBe('collected');
        expect(getCollectibleStatus(e, slotSave(slot, false))).toBe('missing');
        /* the bits not streamed: not tracked, never missing */
        expect(getCollectibleStatus(e, state({}))).toBe('untracked');
    });

    /* a second copy of the table, so a slip in it fails without the disc and the decomp that hold it
     * (tools/disc.test.ts, addresses.test.ts); change it only with those run */
    it('TWW-37, TWW-55: each piece’s slot is the one the disc and the decomp were found to hold', () => {
        const shown = (s: HeartPieceSlot): string => {
            switch (s.kind) {
                case 'chest':
                    return `chest ${s.table}:${s.no}`;
                case 'fieldItem':
                    return `item ${s.table}:${s.bit}`;
                case 'chart':
                    return `chart ${s.no}`;
                case 'salvage':
                    return `salvage ${s.sector}:${s.bit}`;
                case 'event':
                    return `event ${s.no.toString(16).padStart(4, '0')}`;
                case 'letter':
                    return `letter ${s.byte.toString(16)}`;
                case 'delivery':
                    return `delivery ${s.no} ${s.item}`;
            }
        };
        expect(Object.fromEntries([...HEART_PIECE_SLOTS].map(([id, s]) => [id, shown(s)]))).toEqual({
            'outset-pig-dig': 'item 0:2',
            'headstone-island-seagull-top': 'item 0:8',
            'angular-isles-top-chest': 'chest 0:0',
            'needle-rock-flame-chest': 'chest 0:3',
            'greatfish-rock-wall-cave': 'chest 0:6',
            'windfall-small-island-chest': 'chest 0:10',
            'stone-watcher-lookout-chest': 'chest 0:20',
            'fortress-cell-chest': 'chest 2:3',
            'six-eye-reef-submarine': 'chest 10:0',
            'five-star-isles-submarine': 'chest 10:1',
            'bomb-island-magtail-cave': 'chest 12:5',
            'star-island-cave-chest': 'chest 12:6',
            'pawprint-dome-chest': 'chest 12:26',
            'savage-labyrinth-last-floor': 'chest 13:12',
            'rock-spire-sunken-chart-2': 'chart 2',
            'southern-fairy-sunken-chart-4': 'chart 4',
            'thorned-fairy-sunken-chart-5': 'chart 5',
            'crescent-moon-sunken-chart-11': 'chart 11',
            'angular-isles-sunken-chart-15': 'chart 15',
            'bomb-island-sunken-chart-20': 'chart 20',
            'diamond-steppe-sunken-chart-23': 'chart 23',
            'pawprint-sunken-chart-30': 'chart 30',
            'forest-haven-sunken-chart-31': 'chart 31',
            'five-star-isles-sunken-chart-33': 'chart 33',
            'three-eye-reef-sunken-chart-38': 'chart 38',
            'seven-star-isles-big-octo': 'salvage 6:0',
            'rock-spire-golden-gunboats': 'salvage 16:0',
            'tingle-island-big-octo': 'salvage 17:0',
            'outset-orca-sword-drill': 'event 0f10',
            'windfall-night-auction': 'event 1020',
            'windfall-killer-bees': 'event 1340',
            'windfall-decorate-town': 'event 1b10',
            'windfall-windmill-man': 'event 1b20',
            'rock-spire-beedle-ship': 'event 2010',
            'windfall-linda-and-anton': 'event 2280',
            'spectacle-island-cannon-game': 'event 2508',
            'windfall-battleship-game': 'event 2540',
            'flight-platform-glide': 'event 2b40',
            'forest-haven-korok-trees': 'event 2e20',
            'greatfish-goron-last-trade': 'event 3e04',
            'dragon-roost-mail-sorting': 'letter ac',
            'dragon-roost-golden-feathers': 'letter ae',
            'forest-haven-father-letter': 'letter b5',
            'windfall-maggies-letter': 'delivery 15 moblins-letter',
        });
    });

    it('TWW-37: every piece in the guide has a save slot, so none reads not tracked', () =>
        expect([...HEART_PIECE_SLOTS.keys()].sort()).toEqual(HEART_PIECES.map(p => p.id).sort()));

    it('TWW-37: a piece in a chest, on the ground or buried points at its map pin; the rest at none', () => {
        for (const [id, slot] of HEART_PIECE_SLOTS) {
            const pinned = slot.kind === 'chest' ? chestPinId(slot.table, slot.no) : slot.kind === 'fieldItem' ? fieldItemPinId(slot.table, slot.bit) : undefined;
            expect(entry(id).pinId, id).toBe(pinned);
        }
    });

    it('TWW-37: no two pieces read the same save bit', () =>
        expect(new Set(pieces.entries.map(e => JSON.stringify(e.collectedBy))).size).toBe(44));

    it('TWW-37: a sunken chest’s row reads the chart, or the sea square, its own guide text names', () => {
        for (const [id, slot] of HEART_PIECE_SLOTS) {
            const e = entry(id);
            if (slot.kind === 'chart') {
                expect(e.name, id).toBe(`Sunken chest (Chart ${slot.no})`);
                expect(TREASURE_CHARTS.find(c => c.no === slot.no)?.place, id).toBe(e.locationName);
            }
            if (slot.kind === 'salvage') expect(TWW_SEA_ROOMS[slot.sector - 1], id).toBe(e.locationName);
        }
    });

    it('TWW-37: Maggie’s piece reads missing while the letter she waits for is still in the bag', () => {
        const got = { flagSets: { deliveries: [0, 0x80, 0, 0] } };
        expect(getCollectibleStatus(entry('windfall-maggies-letter'), state({ ...got, inventory: ['moblins-letter'] }))).toBe('missing');
        expect(getCollectibleStatus(entry('windfall-maggies-letter'), state({ ...got, inventory: [] }))).toBe('collected');
    });

    it("TWW-37, TWW-55: the README says how many are read, and in Caveats how many are untested on screen", () => {
        const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');
        expect(readme).toContain('all 44 read taken from the save');
        const rewards = [...HEART_PIECE_SLOTS.values()].filter(s => ['event', 'letter', 'delivery'].includes(s.kind)).length;
        expect(readme).toContain(`the ${rewards} rewards (games, trades, letters) untested on screen`);
        expect(readme).toContain(`(untested):** the ${rewards} Pieces of Heart someone gives you`);
        expect(readme.replace(/\s+/g, ' ')).toMatch(/\(untested\):\*\* the \d+ Pieces of Heart[^*]+ and the seven Great Fairies tick/);
        expect(GREAT_FAIRY_EVENTS.size).toBe(7);
    });

    it('TWW-37: refuses a piece left without a save slot', () => {
        const [first, ...rest] = HEART_PIECE_SLOTS;
        expect(() => heartPieceChecklist(new Map(rest))).toThrow(String(first?.[0]));
    });

    it('TWW-37: refuses a save slot for a piece the guide doesn’t list', () =>
        expect(() => heartPieceChecklist(new Map([['no-such-piece', { kind: 'chest', table: 0, no: 1 }]]))).toThrow(/no-such-piece/));
});

describe('TWW-45: a row’s reward on its own line, out of the where sentence', () => {
    const rows = (id: string) => set(id).entries;

    it.each(['great-fairies', 'tingle-statues', 'treasure-charts-held', 'triforce-charts-held', 'deciphered-charts', 'chart-treasure'])(
        'TWW-45: every %s row has a reward, and its where sentence does not end with it',
        id => {
            for (const e of rows(id)) {
                const said = typeof e.reward === 'string' ? [e.reward] : (e.reward ?? []).map(t => t.text);
                expect(said.join('').trim(), e.id).toBeTruthy();
                for (const text of said) expect(e.where?.includes(text), e.id).toBe(false);
            }
        },
    );

    it('TWW-45: a Great Fairy’s reward is her upgrade, read as the sizes in order', () => {
        const byId = new Map(rows('great-fairies').map(e => [e.id, e]));
        expect(byId.get('fairy-outset-island')?.reward).toBe('A bigger wallet (1,000, then 5,000 Rupees).');
        expect(byId.get('fairy-western-fairy-island')?.reward).toBe('A bigger quiver (60, then 99 arrows).');
        for (const e of byId.values()) expect(e.where, e.id).not.toMatch(/bigger|doubles|Arrows for the bow/);
    });

    it('TWW-45, TWW-46, TWW-47: a Tingle Statue’s reward is Tingle Island’s payment in tiers, counted by statues brought', () => {
        for (const e of rows('tingle-statues')) {
            expect(e.reward).toEqual([
                { count: 1, text: '50 Rupees on Tingle Island, and 50 for each statue after' },
                { count: 5, text: 'A 500-Rupee bonus' },
            ]);
            expect(e.where).not.toMatch(/pays|Rupee bonus/);
        }
    });

    it('TWW-45: a chart’s reward is what its chest holds, and its where names the square it is sunk in', () => {
        const held = new Map([...rows('treasure-charts-held'), ...rows('triforce-charts-held')].map(e => [e.id, e]));
        expect(held.get('treasure-chart-13')?.reward).toBe('The Secret Cave Chart, which marks every secret cave.');
        expect(held.get('treasure-chart-13')?.where).toMatch(/Its sunken chest lies at Overlook Island \(G-1\)\.$/);
        expect(held.get('triforce-chart-1')?.reward).toBe('Triforce Shard 1.');
        expect(held.get('triforce-chart-1')?.where).toMatch(/Its sunken chest lies at Greatfish Isle \(B-4\)\.$/);
        const salvaged = rows('chart-treasure');
        expect(salvaged.find(e => e.id === 'treasure-chart-13-salvaged')?.name).toBe('Treasure Chart 13');
        for (const e of salvaged) expect(e.name, e.id).toMatch(/^Treasure Chart \d+$/);
    });
});

describe('TWW-45: Tingle’s fee on a Triforce Chart’s Needs line', () => {
    it.each(['triforce-charts-held', 'deciphered-charts'])('TWW-45: each Triforce Chart row in %s names the fee under Needs, not in its where', id => {
        const rows = set(id).entries.filter(e => e.id.startsWith('triforce-chart-'));
        expect(rows).toHaveLength(8);
        for (const e of rows) {
            expect(e.needs?.flat().join(' '), e.id).toMatch(/398 Rupees/);
            expect(e.where, e.id).not.toMatch(/Rupees/);
        }
    });
});
