import type { GameState, ReferenceEntry } from '@gameslate/sdk';
import {
    GameManifestSchema,
    HintGraphSchema,
    checkCatalogue,
    createEvaluationContext,
    filterHintGraph,
    findNextStep,
    getActiveChips,
    getMissionStatus,
    getReferenceEntryStatus,
    getStepStatus,
} from '@gameslate/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DUNGEON_PLACES } from './guide/chips.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { missions } from './guide/missions.js';
import { QUEST, REFERENCE } from './guide/reference.js';
import { walkthrough } from './guide/walkthrough.js';
import { TWW_EQUIPMENT, TWW_ITEMS, TWW_PEARLS, TWW_SONGS } from './items.js';
import { catalogue } from './pack.js';
import { TWW_PLACES } from './places.js';

const base = (over: Partial<GameState>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'windfall-island',
    position: null,
    objectives: {},
    flags: {},
    ...over,
});

/* today's state: the place and the HUD's counts, no inventory, no pearls, no shards */
const today = base({ counters: { hearts: 3, heartsMax: 3, rupees: 40, magic: 16, magicMax: 16 } });

/* a save after the Tower of the Gods and the Forsaken Fortress, on the way to the temples: the
 * bow upgraded with Fire and Ice Arrows (the inventory lists both, as twwInventory does), the
 * Master Sword over the Hero's Sword, the sword not yet woken */
const midGame = base({
    locationId: 'headstone-island',
    inventory: [
        'telescope',
        'sail',
        'wind-waker',
        'grappling-hook',
        'spoils-bag',
        'boomerang',
        'deku-leaf',
        'bow',
        'magic-arrows',
        'bombs',
        'delivery-bag',
        'skull-hammer',
        'picto-box',
        'master-sword',
        'heros-shield',
        'pirates-charm',
        'power-bracelets',
        'winds-requiem',
        'ballad-of-gales',
        'command-melody',
        'nayrus-pearl',
        'dins-pearl',
        'farores-pearl',
    ],
    counters: { hearts: 6, heartsMax: 8, pearls: 3, songs: 3, triforceShards: 0 },
    flagSets: { triforce: [0], collect: [0x02] },
});

const ctxOf = (s: GameState) => createEvaluationContext(catalogue, s);

function getStep(chapterId: string, stepId: string) {
    const found = walkthrough.chapters
        .find(c => c.id === chapterId)
        ?.steps.find(s => s.id === stepId);
    if (!found) throw new Error(`no step ${chapterId}/${stepId}`);
    return found;
}

function getEntry(id: string): ReferenceEntry {
    const found = [...ITEM_GUIDE, ...REFERENCE.flatMap(s => s.entries)].find(e => e.id === id);
    if (!found) throw new Error(`no entry ${id}`);
    return found;
}

describe('the Wind Waker guide in the catalogue', () => {
    it('TWW-15: the catalogue with its guide passes the pack contract', () =>
        expect(checkCatalogue(catalogue)).toEqual([]));

    it.each(
        [
            ...walkthrough.chapters.flatMap(c => [c.locationId, ...c.steps.map(s => s.locationId)]),
            ...ITEM_GUIDE.map(e => e.locationId),
        ].filter(id => id !== undefined),
    )('names %s, a place the pack reports', id => expect(TWW_PLACES.has(id)).toBe(true));
});

describe('missions', () => {
    it('TWW-15: lists the main quests and side quests', () => {
        expect(missions.filter(m => m.group === 'main').map(m => m.id)).toEqual([
            'dins-pearl',
            'farores-pearl',
            'nayrus-pearl',
            'master-sword',
            'sages',
            'triforce',
            'light-arrows',
        ]);
        expect(missions.filter(m => m.group === 'side').length).toBeGreaterThan(0);
    });

    it.each(missions.map(m => [m.id, m]))(
        'TWW-15: %s reads not tracked on today’s state, never not done',
        (_, m) => expect(getMissionStatus(m, today, ctxOf(today))).toBe('unknown'),
    );

    it.each([
        ['dins-pearl', 'done'],
        ['master-sword', 'done'],
        ['fire-and-ice-arrows', 'done'],
        ['sages', 'active'],
        ['triforce', 'active'],
        ['light-arrows', 'active'],
        ['song-of-passing', 'active'],
    ])('TWW-15: on a mid-game save %s reads %s', (id, status) => {
        const m = missions.find(x => x.id === id);
        if (!m) throw new Error(`no mission ${id}`);
        expect(getMissionStatus(m, midGame, ctxOf(midGame))).toBe(status);
    });

    it('TWW-15: the temples are done once the sword is fully woken, and only then', () => {
        const sages = missions.find(m => m.id === 'sages');
        if (!sages) throw new Error('no sages mission');
        const half = base({ ...midGame, flagSets: { triforce: [0], collect: [0x04] } });
        const full = base({ ...midGame, flagSets: { triforce: [0], collect: [0x08] } });
        expect(getMissionStatus(sages, half, ctxOf(half))).toBe('active');
        expect(getMissionStatus(sages, full, ctxOf(full))).toBe('done');
        /* the game may keep only the full-power bit: one sage is awake then too */
        const oneSage = getStep('triforce', 'one_sage');
        expect(getStepStatus(oneSage, midGame, ctxOf(midGame))).toBe('not_done');
        expect(getStepStatus(oneSage, half, ctxOf(half))).toBe('done');
        expect(getStepStatus(oneSage, full, ctxOf(full))).toBe('done');
    });
});

describe('the walkthrough', () => {
    it('TWW-16: runs from Outset Island to Ganondorf', () => {
        expect(walkthrough.chapters[0]?.id).toBe('outset');
        expect(walkthrough.chapters.at(-1)?.steps.at(-1)?.id).toBe('ganondorf');
    });

    it('TWW-16: on today’s state every step reads not tracked, and no next step is offered', () => {
        const ctx = ctxOf(today);
        for (const c of walkthrough.chapters)
            for (const s of c.steps) expect(getStepStatus(s, today, ctx)).toBe('untracked');
        expect(findNextStep(walkthrough, today, ctx)).toBeNull();
    });

    it('TWW-16: points a mid-game save at the Iron Boots, past the Fire Mountain it has done', () => {
        const next = findNextStep(walkthrough, midGame, ctxOf(midGame));
        expect([next?.chapter.id, next?.step.id]).toEqual(['fire_and_ice', 'iron_boots']);
    });

    it('TWW-16: counts the sword and shield steps done through their upgrades', () => {
        const ctx = ctxOf(midGame);
        expect(getStepStatus(getStep('outset', 'sword'), midGame, ctx)).toBe('done');
        const mirror = base({
            ...midGame,
            inventory: [
                ...(midGame.inventory ?? []).filter(i => i !== 'heros-shield'),
                'mirror-shield',
            ],
        });
        expect(getStepStatus(getStep('outset', 'shield'), mirror, ctxOf(mirror))).toBe('done');
    });

    it('TWW-16: counts the Fairy Queen done on a save whose bow holds the Light Arrows', () => {
        const late = base({
            ...midGame,
            inventory: [
                ...(midGame.inventory ?? []).filter(i => i !== 'magic-arrows'),
                'light-arrows',
            ],
        });
        expect(
            getStepStatus(getStep('fire_and_ice', 'fire_and_ice_arrows'), late, ctxOf(late)),
        ).toBe('done');
        const before = base({
            ...midGame,
            inventory: (midGame.inventory ?? []).filter(i => i !== 'magic-arrows'),
        });
        expect(
            getStepStatus(getStep('fire_and_ice', 'fire_and_ice_arrows'), before, ctxOf(before)),
        ).toBe('not_done');
    });

    it('TWW-16: offers Ganondorf, which the save never marks, once the Light Arrows are held', () => {
        const end = base({
            ...midGame,
            inventory: [
                ...(midGame.inventory ?? []),
                'light-arrows',
                'iron-boots',
                'mirror-shield',
                'hookshot',
                'earth-gods-lyric',
                'wind-gods-aria',
            ],
            counters: { ...midGame.counters, triforceShards: 8, walletCapacity: 1000 },
            flagSets: { triforce: [0xff], collect: [0x08] },
        });
        const next = findNextStep(walkthrough, end, ctxOf(end));
        expect([next?.chapter.id, next?.step.id, next?.tracked]).toEqual([
            'ganons_tower',
            'puppet_ganon',
            false,
        ]);
    });
});

describe('the item guide', () => {
    const grids = catalogue.inventoryLayouts.flatMap(l =>
        l.kind === 'slotGrid' && ['items', 'equipment'].includes(l.id) ? l.slots : [],
    );

    it.each(grids.map(s => (typeof s === 'string' ? s : s.id)))(
        'TWW-17: the %s slot opens an entry',
        id => expect(ITEM_GUIDE.map(e => e.item)).toContain(id),
    );

    it('TWW-17: names only the pack’s items', () => {
        const known = new Set([
            ...TWW_ITEMS.map(i => i.id),
            ...TWW_EQUIPMENT.map(([, , i]) => i.id),
        ]);
        for (const e of ITEM_GUIDE) expect(known.has(e.item ?? '')).toBe(true);
    });

    it.each([
        ['heros-sword', 'master-sword'],
        ['heros-shield', 'mirror-shield'],
        ['picto-box', 'deluxe-picto-box'],
        ['magic-arrows', 'light-arrows'],
    ])('TWW-17: %s counts as held once %s replaces it', (id, upgrade) => {
        const s = base({ inventory: [upgrade] });
        expect(getReferenceEntryStatus(getEntry(id), s, ctxOf(s))).toBe('done');
    });

    it('TWW-17: an item not held reads not done, and not tracked without an inventory', () => {
        const s = base({ inventory: ['telescope'] });
        expect(getReferenceEntryStatus(getEntry('hookshot'), s, ctxOf(s))).toBe('not_done');
        expect(getReferenceEntryStatus(getEntry('hookshot'), today, ctxOf(today))).toBe(
            'untracked',
        );
    });
});

describe('Quest', () => {
    const songs = QUEST.find(s => s.id === 'songs');
    const pearls = QUEST.find(s => s.id === 'pearls');

    it('TWW-18: shows the six songs as slots, in the save’s order', () =>
        expect(songs?.entries.map(e => e.item)).toEqual(TWW_SONGS.map(s => s.id)));

    it.each([
        ['winds-requiem', ['up', 'left', 'right'], 'In 3/4'],
        ['ballad-of-gales', ['down', 'right', 'left', 'up'], 'In 4/4'],
        ['command-melody', ['left', 'centre', 'right', 'centre'], 'In 4/4'],
        ['earth-gods-lyric', ['down', 'down', 'centre', 'right', 'left', 'centre'], 'In 6/4'],
        ['wind-gods-aria', ['up', 'up', 'down', 'right', 'left', 'right'], 'In 6/4'],
        ['song-of-passing', ['right', 'left', 'down'], 'In 3/4'],
    ])('TWW-18: %s is conducted %j, %s', (id, beats, time) => {
        const e = getEntry(id);
        expect(e.sequence).toEqual(beats);
        expect(e.notes?.[0]).toMatch(new RegExp(`^${time}:`));
        expect(e.where).toBeTruthy();
        expect(e.uses?.length).toBeGreaterThan(0);
    });

    it('TWW-18: shows the three pearls with where each comes from', () => {
        expect(pearls?.entries.map(e => e.item).sort()).toEqual(TWW_PEARLS.map(p => p.id).sort());
        for (const e of pearls?.entries ?? []) expect(e.where).toBeTruthy();
    });
});

describe('Secrets', () => {
    it('TWW-19: lists the Great Fairies, the Fairy Queen, the charts and the Labyrinth', () =>
        expect(REFERENCE.find(s => s.id === 'secrets')?.entries.map(e => e.id)).toEqual(
            expect.arrayContaining([
                'great-fairies',
                'fairy-queen',
                'triforce-charts',
                'savage-labyrinth',
            ]),
        ));

    it('TWW-19: lists eight Triforce Charts', () =>
        expect(getEntry('triforce-charts').rows).toHaveLength(8));
});

describe('AI chips', () => {
    const ids = (s: GameState, location = 'here') =>
        getActiveChips(catalogue, s, { location }, ctxOf(s)).map(c => c.id);

    it('TWW-20: offers none at the menus', () =>
        expect(ids(base({ locationId: 'menus' }))).toEqual([]));

    it('TWW-20: in a dungeon, offers where next and a nudge', () => {
        expect(DUNGEON_PLACES).toContain('dragon-roost-cavern');
        expect(ids(base({ locationId: 'dragon-roost-cavern' }))).toEqual([
            'where-next',
            'dungeon-stuck',
        ]);
    });

    it('TWW-20: at sea, asks about the island passed', () =>
        expect(ids(base({ locationId: 'star-island' }))).toEqual(['where-next', 'island-here']));

    it('TWW-20: counts no sea sector or cutscene stage as a dungeon', () => {
        expect(DUNGEON_PLACES).not.toContain('forsaken-fortress-sector');
        expect(DUNGEON_PLACES).not.toContain('tower-of-the-gods-sector');
        expect(DUNGEON_PLACES.some(id => id.includes('cutscene'))).toBe(false);
    });

    it('TWW-20: offers help when hearts or magic run out', () => {
        expect(ids(base({ counters: { hearts: 0.75, heartsMax: 5 } }))).toContain('low-hearts');
        expect(ids(base({ counters: { hearts: 1.25, heartsMax: 5 } }))).not.toContain('low-hearts');
        expect(ids(base({ counters: { magic: 0, magicMax: 16 } }))).toContain('no-magic');
        /* no meter yet reads 0 of 0: nothing to refill */
        expect(ids(base({ counters: { magic: 0, magicMax: 0 } }))).not.toContain('no-magic');
    });

    it('TWW-20: hides the pearl chip while the pearls are not tracked, and fills it once they are', () => {
        expect(ids(today)).not.toContain('next-pearl');
        const one = base({ counters: { pearls: 1 } });
        const chip = getActiveChips(
            catalogue,
            one,
            { location: 'Windfall Island' },
            ctxOf(one),
        ).find(c => c.id === 'next-pearl');
        expect(chip?.prompt).toMatch(/^I have 1 of the three goddess pearls/);
    });

    it('TWW-20: asks about the tower with all three pearls and no bow, and the next shard after the sword', () => {
        expect(ids(midGame)).not.toContain('raise-tower');
        const tower = base({ inventory: ['dins-pearl'], counters: { pearls: 3 } });
        expect(ids(tower)).toContain('raise-tower');
        expect(ids(midGame)).toContain('next-shard');
    });
});

describe('curated hints', () => {
    const read = (file: string): unknown =>
        JSON.parse(
            fs.readFileSync(
                path.resolve(import.meta.dirname, '../registry/games/wind-waker', file),
                'utf8',
            ),
        );
    const graph = HintGraphSchema.parse(read('hints.json'));
    const manifest = GameManifestSchema.parse(read('manifest.json'));
    const itemIds = new Set(catalogue.items.map(i => i.id));
    const shown = (s: GameState) =>
        filterHintGraph(graph, s, 3, { shuffled: false }).map(h => h.id);

    it.each(graph.hints.map(h => [h.id, h]))(
        'TWW-21: %s names known places and items, in three tiers',
        (_, h) => {
            for (const id of h.locationIds) expect(Object.keys(manifest.locations)).toContain(id);
            for (const id of [...(h.requires.inventory ?? []), ...(h.excludes.inventory ?? [])])
                expect(itemIds.has(id)).toBe(true);
            expect(h.tiers['3']).toBeTruthy();
        },
    );

    it('TWW-21: holds back a hint once the save shows it done', () => {
        const before = base({ locationId: 'fire-mountain', inventory: ['bow', 'magic-arrows'] });
        const after = base({
            locationId: 'fire-mountain',
            inventory: ['bow', 'magic-arrows', 'power-bracelets'],
        });
        expect(shown(before)).toEqual(['tww-power-bracelets']);
        expect(shown(after)).toEqual([]);
    });

    it('TWW-21: holds back every hint while the inventory is not tracked', () => {
        for (const h of graph.hints)
            for (const at of h.locationIds)
                expect(shown(base({ ...today, locationId: at }))).toEqual([]);
    });
});
