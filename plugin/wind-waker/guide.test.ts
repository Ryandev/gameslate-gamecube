import type { GameState, ReferenceEntry } from '@mabelguide/sdk';
import {
    GameManifestSchema,
    HintGraphSchema,
    checkCatalogue,
    evaluate,
    createEvaluationContext,
    filterHintGraph,
    findNextStep,
    getActiveChips,
    getMissionStatus,
    getReferenceEntryStatus,
    findInventoryContradiction,
    getStepStatus,
    slotItemIds,
} from '@mabelguide/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DUNGEON_NAMES, DUNGEON_PLACES, chips } from './guide/chips.js';
import { ITEM_GUIDE } from './guide/item-guide.js';
import { FIGURINE_GUIDE } from './guide/figurines.js';
import { HEART_PIECES } from './guide/heart-pieces.js';
import { SHARDS, DECIPHER, SHARD_SUMMARY } from './guide/triforce.js';
import { TREASURE_CHARTS } from './guide/charts.js';
import { EVENT_BYTES, EVENTS_SET } from './events.js';
import { missions, missionSections } from './guide/missions.js';
import { QUEST, REFERENCE } from './guide/reference.js';
import { walkthrough } from './guide/walkthrough.js';
import { TWW_PEARLS, TWW_SONGS } from './items.js';
import { catalogue, twwPack } from './pack.js';
import { TWW_ALL_GROUPS, TWW_TRACKED, type TwwEvidenceGroup } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { placeId, TWW_PLACES } from './places.js';
import { readTwwRaw, twwState } from './source.js';
import { bossBeatenBy, TWW_BOSS_TABLES } from './save-flags.js';
import { TWW_SEA_ROOMS } from './stages.js';

const NO_EVENTS = EVENT_BYTES.map(() => 0);
const NOTHING_YET = { [EVENTS_SET]: NO_EVENTS, itemsGot: Array(21).fill(0), chartsSalvaged: Array(16).fill(0) };
const base = (over: Partial<GameState>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'windfall-island',
    position: null,
    objectives: {},
    flags: {},
    ...over,
});

/* a state as the decoder sends it, from hand-made memory, with the groups given */
function decode(f: FakeTww, tracked: ReadonlySet<TwwEvidenceGroup>): GameState {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), tracked);
    if (!raw) throw new Error('no read');
    const state = twwState(raw, 0, tracked);
    expect(findInventoryContradiction(state)).toBeUndefined();
    return state;
}

const seaRoom = (name: string) => TWW_SEA_ROOMS.indexOf(name) + 1;

/*
 * A save after the Tower of the Gods, the Forsaken Fortress and Fire Mountain, at Headstone
 * Island: the bow upgraded with Fire and Ice Arrows, the Master Sword asleep over the Hero's
 * Sword, the Hero's Shield, the bracelets and the Pirate's Charm, three songs and three pearls,
 * and the first four dungeons' bosses beaten (beside each table's other dungeon bits).
 */
const MID_GAME: FakeTww = {
    stayNo: seaRoom('Headstone Island'),
    maxLife: 32,
    life: 24,
    items: {
        0: 0x20 /* telescope */,
        1: 0x78 /* sail */,
        2: 0x22 /* wind waker */,
        3: 0x25 /* grappling hook */,
        4: 0x24 /* spoils bag */,
        5: 0x2d /* boomerang */,
        6: 0x34 /* deku leaf */,
        8: 0x23 /* picto box */,
        12: 0x35 /* bow with fire and ice arrows */,
        13: 0x31 /* bombs */,
        18: 0x30 /* delivery bag */,
        20: 0x33 /* skull hammer */,
    },
    collect: [0x03, 0x01, 0x01, 0x01, 0x00],
    tact: 0x07,
    symbol: 0x07,
    triforce: 0,
    /* out of the castle with the sword, back in it with Tetra, and Zelda awake: he sails again */
    event: { 0x18: 0x20, 0x2d: 0x03, 0x38: 0x14 },
    savedTables: {
        [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: 0x3b },
        [TWW_BOSS_TABLES.gohma]: { dungeonItem: 0x3f },
        [TWW_BOSS_TABLES.kalleDemos]: { dungeonItem: 0x3f },
        [TWW_BOSS_TABLES.gohdan]: { dungeonItem: 0x3f },
        /* the Earth Temple's map and compass, its boss not yet beaten */
        [TWW_BOSS_TABLES.jalhalla]: { dungeonItem: 0x03 },
    },
};

/* the groups the pack ships less the inventory's: no inventory, pearls, shards or sword byte, as
 * before the pause-menu reads shipped (TWW-22) and as the title screen and a load still are */
const INVENTORY_GROUPS: readonly TwwEvidenceGroup[] = ['items', 'equipment', 'songs', 'quest'];
const NO_INVENTORY = new Set([...TWW_TRACKED].filter(g => !INVENTORY_GROUPS.includes(g)));
const today = decode(MID_GAME, NO_INVENTORY);
/* the groups the pack ships today */
const shipped = decode(MID_GAME, TWW_TRACKED);
/* every group on: what the guide reads once the reads ship */
const midGame = decode(MID_GAME, TWW_ALL_GROUPS);
const withSword = (sword: number) =>
    decode({ ...MID_GAME, collect: [sword, 0x01, 0x01, 0x01, 0x00] }, TWW_ALL_GROUPS);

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
        expect(missions.filter(m => m.group === 'side').map(m => m.id)).toEqual([
            'fire-and-ice-arrows',
            'song-of-passing',
            'tingle-tuner',
            'deluxe-picto-box',
            'magic-armor',
            'heros-charm',
        ]);
    });

    it.each(missions.map(m => [m.id, m]))(
        'TWW-15: %s reads not tracked with the inventory unread, never not done',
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
        const half = withSword(0x07);
        const full = withSword(0x0f);
        expect(getMissionStatus(sages, half, ctxOf(half))).toBe('active');
        expect(getMissionStatus(sages, full, ctxOf(full))).toBe('done');
        /* a byte with only the full-power bit still has one sage awake */
        const fullOnly = withSword(0x08);
        const oneSage = sages.steps?.find(st => st.id === 'one-sage')?.done;
        if (!oneSage) throw new Error('no one-sage step');
        expect(evaluate(oneSage, fullOnly, ctxOf(fullOnly))).toBe('met');
        expect(evaluate(oneSage, midGame, ctxOf(midGame))).toBe('unmet');
        expect(evaluate(oneSage, half, ctxOf(half))).toBe('met');
        expect(evaluate(oneSage, full, ctxOf(full))).toBe('met');
    });

    it.each([
        ['light-arrows', 0x27, false],
        ['fire-and-ice-arrows', 0x27, false],
        ['fire-and-ice-arrows', 0x35, true],
        ['light-arrows', 0x35, false],
        ['fire-and-ice-arrows', 0x36, true],
        ['light-arrows', 0x36, true],
    ])('TWW-22: on the shipped groups %s, with the bow slot at %i, reads done: %s', (id, bow, done) => {
        const m = missions.find(x => x.id === id);
        if (!m) throw new Error(`no mission ${id}`);
        const s = decode({ ...MID_GAME, items: { ...MID_GAME.items, 12: bow } }, TWW_TRACKED);
        const status = getMissionStatus(m, s, ctxOf(s));
        expect(status).not.toBe('unknown');
        expect(status === 'done').toBe(done);
    });

    it('TWW-15: the temples are done on a save holding the Light Arrows, even without the sword byte', () => {
        const sages = missions.find(m => m.id === 'sages');
        if (!sages) throw new Error('no sages mission');
        const late = decode(
            { ...MID_GAME, items: { ...MID_GAME.items, 12: 0x36 } },
            TWW_ALL_GROUPS,
        );
        const noSword = base({ ...late, flagSets: { triforce: [0] } });
        expect(getMissionStatus(sages, noSword, ctxOf(noSword))).toBe('done');
        const before = base({ ...midGame, flagSets: { triforce: [0] } });
        expect(getMissionStatus(sages, before, ctxOf(before))).toBe('unknown');
    });

    it('TWW-15: with the pearls and shards read but not the items, the item quests stay not tracked', () => {
        const questOnly = decode(MID_GAME, new Set<TwwEvidenceGroup>([...NO_INVENTORY, 'quest']));
        expect(questOnly.counters?.['pearls']).toBe(3);
        const ctx = ctxOf(questOnly);
        for (const id of ['dins-pearl', 'master-sword', 'sages', 'light-arrows', 'tingle-tuner']) {
            const m = missions.find(x => x.id === id);
            if (!m) throw new Error(`no mission ${id}`);
            expect(getMissionStatus(m, questOnly, ctx)).toBe('unknown');
        }
    });
});

describe('the walkthrough', () => {
    it('TWW-16: runs from Outset Island to Ganondorf', () => {
        expect(walkthrough.chapters[0]?.id).toBe('outset');
        expect(walkthrough.chapters.at(-1)?.steps.at(-1)?.id).toBe('ganondorf');
    });

    it('TWW-16: with the inventory unread every step but the bosses’, the castle’s scenes’ and the last two fights’ reads not tracked', () => {
        const ctx = ctxOf(today);
        for (const c of walkthrough.chapters)
            for (const s of c.steps)
                if (!BOSS_STEPS.some(([chapter, step]) => chapter === c.id && step === s.id) && !READ_WITHOUT_ITEMS.has(s.id))
                    expect(getStepStatus(s, today, ctx), s.id).toBe('untracked');
        /* a small wallet says nothing alone: all eight shards may be up, which only the inventory tells (TWW-69) */
        expect(getStepStatus(getStep('triforce', 'bigger_wallet'), today, ctx)).toBe('untracked');
        /* the bosses read from their own bits, which need no inventory */
        for (const [chapter, step, table] of BOSS_STEPS)
            expect(getStepStatus(getStep(chapter, step), today, ctx)).toBe(table === TWW_BOSS_TABLES.jalhalla || table === TWW_BOSS_TABLES.molgera ? 'not_done' : 'done');
        /* the first boss the save hasn't marked is the only step left to offer */
        const next = findNextStep(walkthrough, today, ctx);
        expect([next?.chapter.id, next?.step.id]).toEqual(['earth_temple', 'jalhalla']);
    });

    it('TWW-68: a pearl’s step ticks as its statue takes it, not as the pearl is held', () => {
        const status = (id: string, s: GameState) => getStepStatus(getStep('tower_of_the_gods', id), s, ctxOf(s));
        const PLACES = ['place_dins_pearl', 'place_farores_pearl', 'place_nayrus_pearl'];
        const before = decode({ ...MID_GAME, tact: 0 }, TWW_TRACKED);
        expect(PLACES.map(id => status(id, before))).toEqual(['not_done', 'not_done', 'not_done']);
        const one = decode({ ...MID_GAME, tact: 0, event: { 0x14: 0x40 } }, TWW_TRACKED);
        expect(PLACES.map(id => status(id, one))).toEqual(['not_done', 'done', 'not_done']);
        const raised = decode({ ...MID_GAME, tact: 0, event: { 0x1e: 0x40 } }, TWW_TRACKED);
        expect(PLACES.map(id => status(id, raised))).toEqual(['done', 'done', 'done']);
    });

    it('TWW-16: points a mid-game save at the Earth Temple’s song, past the Fire Mountain it has done', () => {
        const next = findNextStep(walkthrough, midGame, ctxOf(midGame));
        expect([next?.chapter.id, next?.step.id]).toEqual(['earth_temple', 'earth_gods_lyric']);
    });

    it('TWW-85: a save at sea with neither of the castle’s scenes is still owed the room at the tower’s top', () => {
        const owed = decode({ ...MID_GAME, event: {} }, TWW_ALL_GROUPS);
        expect(findNextStep(walkthrough, owed, ctxOf(owed))?.step.id).toBe('fortress_top');
    });

    it('TWW-16: counts the sword and shield steps done through their upgrades', () => {
        const ctx = ctxOf(midGame);
        expect(getStepStatus(getStep('outset', 'sword'), midGame, ctx)).toBe('done');
        const mirror = decode(
            { ...MID_GAME, collect: [0x03, 0x03, 0x01, 0x01, 0x00] },
            TWW_ALL_GROUPS,
        );
        expect(mirror.inventory).not.toContain('heros-shield');
        expect(getStepStatus(getStep('outset', 'shield'), mirror, ctxOf(mirror))).toBe('done');
    });

    it('TWW-16: counts the Fairy Queen done on a save whose bow holds the Light Arrows', () => {
        const late = decode(
            { ...MID_GAME, items: { ...MID_GAME.items, 12: 0x36 } },
            TWW_ALL_GROUPS,
        );
        expect(
            getStepStatus(getStep('fire_and_ice', 'fire_and_ice_arrows'), late, ctxOf(late)),
        ).toBe('done');
        const before = decode(
            { ...MID_GAME, items: { ...MID_GAME.items, 12: 0x27 } },
            TWW_ALL_GROUPS,
        );
        expect(
            getStepStatus(getStep('fire_and_ice', 'fire_and_ice_arrows'), before, ctxOf(before)),
        ).toBe('not_done');
    });

    it('TWW-16: offers Puppet Ganon once the Light Arrows are held', () => {
        const end = decode(
            {
                ...MID_GAME,
                items: { ...MID_GAME.items, 9: 0x29, 12: 0x36, 19: 0x2f },
                collect: [0x0f, 0x03, 0x01, 0x01, 0x00],
                tact: 0x1f,
                triforce: 0xff,
                walletSize: 1,
                savedTables: Object.fromEntries(Object.values(TWW_BOSS_TABLES).map(t => [t, { dungeonItem: 0x3f }])),
            },
            TWW_ALL_GROUPS,
        );
        const next = findNextStep(walkthrough, end, ctxOf(end));
        expect([next?.chapter.id, next?.step.id, next?.tracked]).toEqual([
            'ganons_tower',
            'puppet_ganon',
            true,
        ]);
    });
});

/* read from events alone, which need no inventory */
const READ_WITHOUT_ITEMS: ReadonlySet<string> = new Set(['castle_way_out', 'fortress_top', 'sword_chamber', 'castle_left_again', 'puppet_ganon', 'ganondorf']);

/* each boss step, by chapter and step id, with the table its bit is in */
const BOSS_STEPS: ReadonlyArray<readonly [string, string, number]> = [
    ['dragon_roost_cavern', 'gohma', TWW_BOSS_TABLES.gohma],
    ['forbidden_woods', 'kalle_demos', TWW_BOSS_TABLES.kalleDemos],
    ['tower_of_the_gods', 'gohdan', TWW_BOSS_TABLES.gohdan],
    ['forsaken_fortress_2', 'helmaroc', TWW_BOSS_TABLES.helmarocKing],
    ['earth_temple', 'jalhalla', TWW_BOSS_TABLES.jalhalla],
    ['wind_temple', 'molgera', TWW_BOSS_TABLES.molgera],
];
/* each mission's boss step, with the table its bit is in */
const MISSION_BOSSES: ReadonlyArray<readonly [string, string, number]> = [
    ['dins-pearl', 'gohma', TWW_BOSS_TABLES.gohma],
    ['farores-pearl', 'kalle-demos', TWW_BOSS_TABLES.kalleDemos],
    ['master-sword', 'gohdan', TWW_BOSS_TABLES.gohdan],
    ['sages', 'jalhalla', TWW_BOSS_TABLES.jalhalla],
    ['sages', 'molgera', TWW_BOSS_TABLES.molgera],
];

describe('the bosses', () => {
    /* the mid-game save with the shipped groups: four bosses beaten, Jalhalla and Molgera not */
    const beaten = new Set<number>([TWW_BOSS_TABLES.helmarocKing, TWW_BOSS_TABLES.gohma, TWW_BOSS_TABLES.kalleDemos, TWW_BOSS_TABLES.gohdan]);
    const noBosses = decode(MID_GAME, new Set([...TWW_TRACKED].filter(g => g !== 'bosses')));

    it.each(BOSS_STEPS)('TWW-36: the walkthrough step %s/%s ticks from its own table\'s boss bit', (chapter, step, table) => {
        const s = getStep(chapter, step);
        expect(s.done).toEqual(bossBeatenBy(table));
        expect(getStepStatus(s, shipped, ctxOf(shipped))).toBe(beaten.has(table) ? 'done' : 'not_done');
        expect(getStepStatus(s, noBosses, ctxOf(noBosses))).toBe('untracked');
    });

    it.each(MISSION_BOSSES)('TWW-36: the %s mission\'s %s step ticks from its own table\'s boss bit', (id, stepId, table) => {
        const m = missions.find(x => x.id === id);
        const step = m?.steps?.find(st => st.id === stepId);
        if (!step?.done) throw new Error(`no ${id}/${stepId} step`);
        expect(step.done).toEqual(bossBeatenBy(table));
        expect(evaluate(step.done, shipped, ctxOf(shipped))).toBe(beaten.has(table) ? 'met' : 'unmet');
        expect(evaluate(step.done, noBosses, ctxOf(noBosses))).toBe('unknown');
    });

    it('TWW-36: a boss beaten in the dungeon Link is in ticks before the save has it', () => {
        const inTemple = decode({ ...MID_GAME, currentTable: { dungeonItem: 0x0b }, danStageNo: TWW_BOSS_TABLES.jalhalla }, TWW_TRACKED);
        expect(getStepStatus(getStep('earth_temple', 'jalhalla'), inTemple, ctxOf(inTemple))).toBe('done');
        expect(getStepStatus(getStep('wind_temple', 'molgera'), inTemple, ctxOf(inTemple))).toBe('not_done');
    });

    it('TWW-68: Puppet Ganon and Ganondorf tick from the scenes their defeat leads to', () => {
        const read = (event: Record<number, number>) => {
            const s = decode({ ...MID_GAME, event }, TWW_TRACKED);
            return ['puppet_ganon', 'ganondorf'].map(step => getStepStatus(getStep('ganons_tower', step), s, ctxOf(s)));
        };
        expect(read({})).toEqual(['not_done', 'not_done']);
        /* the scene before Puppet Ganon is no defeat */
        expect(read({ 0x3b: 0x02 })).toEqual(['not_done', 'not_done']);
        expect(read({ 0x40: 0x02 })).toEqual(['done', 'not_done']);
        expect(read({ 0x3f: 0x40 })).toEqual(['done', 'done']);
    });
});

describe('the item guide', () => {
    const grids = catalogue.inventoryLayouts.flatMap(l =>
        l.kind === 'slotGrid' && ['items', 'equipment'].includes(l.id) ? l.slots : [],
    );

    it.each(grids.flatMap(slotItemIds))(
        'TWW-17: the %s slot opens an entry',
        id => expect(ITEM_GUIDE.map(e => e.item)).toContain(id),
    );

    it('TWW-17: names only the pack’s items', () => {
        const known = new Set(catalogue.items.map(i => i.id));
        for (const e of ITEM_GUIDE) expect(known.has(e.item ?? '')).toBe(true);
    });

    it.each<[string, FakeTww]>([
        ['bow', { items: { 12: 0x36 } }],
        ['magic-arrows', { items: { 12: 0x36 } }],
        ['light-arrows', { items: { 12: 0x36 } }],
        ['picto-box', { items: { 8: 0x26 } }],
        ['heros-sword', { collect: [0x03, 0, 0, 0, 0] }],
        ['heros-shield', { collect: [0, 0x03, 0, 0, 0] }],
    ])('TWW-17: %s counts as held on a decoded save that holds its upgrade', (id, f) => {
        const s = decode(f, TWW_ALL_GROUPS);
        expect(getReferenceEntryStatus(getEntry(id), s, ctxOf(s))).toBe('done');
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

    it('draws a secret about one item with that item’s picture (design rule 1)', () => {
        expect(getEntry('fairy-queen').item).toBe('magic-arrows');
        expect(getEntry('joy-pendants').item).toBe('joy-pendant');
        for (const id of ['fairy-queen', 'joy-pendants']) expect(catalogue.items.find(i => i.id === getEntry(id).item)?.icon, id).toBeTruthy();
    });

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
        expect(ids(base({ locationId: 'dragon-roost-cavern' }))).toEqual(['dungeon-stuck']);
    });

    it.each(DUNGEON_NAMES)('TWW-20: counts %s as a dungeon', name =>
        expect(DUNGEON_PLACES.some(id => id.startsWith(placeId(name)))).toBe(true),
    );

    it('TWW-20: asks where next only once the progress it names is read', () => {
        expect(ids(today)).not.toContain('where-next');
        expect(ids(midGame)).toContain('where-next');
        expect(ids(base({ locationId: 'menus', counters: { pearls: 3 } }))).not.toContain(
            'where-next',
        );
    });

    it('TWW-20: at sea, asks about the island passed', () =>
        expect(ids(base({ locationId: 'star-island' }))).toEqual(['island-here']));

    it('TWW-20: counts no sea sector or cutscene stage as a dungeon', () => {
        expect(DUNGEON_PLACES).not.toContain('forsaken-fortress-sector');
        expect(DUNGEON_PLACES).not.toContain('tower-of-the-gods-sector');
        expect(DUNGEON_PLACES.some(id => id.includes('cutscene'))).toBe(false);
    });

    it.each<[string, string, GameState, boolean]>([
        ['low-hearts', 'a heart left', base({ counters: { hearts: 1, heartsMax: 3 } }), true],
        ['low-hearts', 'a quarter left', base({ counters: { hearts: 0.25, heartsMax: 5 } }), true],
        ['low-hearts', 'more than one', base({ counters: { hearts: 1.25, heartsMax: 5 } }), false],
        [
            'low-hearts',
            'a cut-down maximum',
            base({ counters: { hearts: 0.75, heartsMax: 2 } }),
            false,
        ],
        ['no-magic', 'an empty meter', base({ counters: { magic: 0, magicMax: 16 } }), true],
        /* no meter yet reads 0 of 0: nothing to refill */
        ['no-magic', 'no meter', base({ counters: { magic: 0, magicMax: 0 } }), false],
        ['no-magic', 'some left', base({ counters: { magic: 1, magicMax: 16 } }), false],
        [
            'next-pearl',
            'two pearls',
            base({ inventory: ['wind-waker'], counters: { pearls: 2 } }),
            true,
        ],
        [
            'next-pearl',
            'all three',
            base({ inventory: ['wind-waker'], counters: { pearls: 3 } }),
            false,
        ],
        [
            'next-pearl',
            'no Wind Waker yet',
            base({ inventory: ['telescope'], counters: { pearls: 0 } }),
            false,
        ],
        [
            'raise-tower',
            'inside the risen tower',
            base({
                locationId: 'tower-of-the-gods',
                inventory: ['dins-pearl'],
                counters: { pearls: 3 },
            }),
            false,
        ],
        [
            'raise-tower',
            'three pearls, no bow',
            base({ inventory: ['dins-pearl'], counters: { pearls: 3 } }),
            true,
        ],
        [
            'raise-tower',
            'two pearls, no bow',
            base({ inventory: ['dins-pearl'], counters: { pearls: 2 } }),
            false,
        ],
        [
            'raise-tower',
            'three pearls and the bow',
            base({ inventory: ['bow'], counters: { pearls: 3 } }),
            false,
        ],
        [
            'next-shard',
            'the sword fully woken and no shards',
            base({ inventory: ['master-sword'], flagSets: { collect: [0x08] }, counters: { triforceShards: 0 } }),
            true,
        ],
        [
            /* the hunt isn't set yet: the chip would tell of it (TWW-48) */
            'next-shard',
            'the sword asleep and no shards',
            base({ inventory: ['master-sword'], flagSets: { collect: [0x00] }, counters: { triforceShards: 0 } }),
            false,
        ],
        [
            'next-shard',
            'all eight',
            base({ inventory: ['master-sword'], counters: { triforceShards: 8 } }),
            false,
        ],
        [
            'next-shard',
            'no Master Sword',
            base({ inventory: ['heros-sword'], counters: { triforceShards: 0 } }),
            false,
        ],
    ])('TWW-20: %s with %s: shown %s', (chip, _, state, shownNow) =>
        /* no scene played, nothing ever got and no chart salvaged, as a real read says too */
        expect(ids({ ...state, flagSets: { ...NOTHING_YET, ...state.flagSets } }).includes(chip)).toBe(shownNow),
    );

    it.each(['where-next', 'low-hearts', 'no-magic', 'next-pearl', 'raise-tower', 'next-shard'])(
        'TWW-20: hides %s while its state is not read',
        chip => expect(ids(base({ locationId: 'dragon-roost-cavern' }))).not.toContain(chip),
    );

    it('TWW-20: hides the pearl chip while the pearls are not tracked, and fills it once they are', () => {
        expect(ids(today)).not.toContain('next-pearl');
        const one = base({ inventory: ['wind-waker'], counters: { pearls: 1 }, flagSets: { [EVENTS_SET]: NO_EVENTS } });
        const chip = getActiveChips(
            catalogue,
            one,
            { location: 'Windfall Island' },
            ctxOf(one),
        ).find(c => c.id === 'next-pearl');
        expect(chip?.prompt).toMatch(/^I have 1 of the three goddess pearls/);
    });

    it('TWW-20: on a decoded mid-game save, offers neither the tower nor a shard before the shards are sought (TWW-48)', () => {
        expect(ids(midGame)).not.toContain('raise-tower');
        expect(ids(midGame)).not.toContain('next-shard');
    });

    it('TWW-20: offers the next shard once both temples are done, or once a shard is held', () => {
        expect(ids(withSword(0x08))).toContain('next-shard');
        const oneShard = decode({ ...MID_GAME, triforce: 0x01 }, TWW_ALL_GROUPS);
        expect(ids(oneShard)).toContain('next-shard');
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

    it.each(graph.hints.map(h => [h.id, h]))(
        'TWW-21: %s shows with what it needs, and each thing that marks it done holds it back',
        (_, h) => {
            const at = h.locationIds[0];
            if (!at) throw new Error(`${h.id} has no place`);
            const needs = h.requires.inventory ?? [];
            const done = h.excludes.inventory ?? [];
            expect(done.length).toBeGreaterThan(0);
            expect(shown(base({ locationId: at, inventory: needs }))).toContain(h.id);
            for (const item of done)
                expect(shown(base({ locationId: at, inventory: [...needs, item] }))).not.toContain(
                    h.id,
                );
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

describe('guide text states amounts, never a table of them', () => {
    /* A price, payout or trade count written into our own sentence may be committed; a whole
     * table from the disc stays on the PC (data-licensing.md, decided 2026-12-16, which replaced
     * the 2026-12-15 ban on any amount here). A line listing more amounts than a sentence needs
     * is that table pasted in: this catches it in any guide string or hint. */
    const strings = (value: unknown): string[] =>
        typeof value === 'string'
            ? [value]
            : Array.isArray(value)
              ? value.flatMap(strings)
              : value !== null && typeof value === 'object'
                ? Object.values(value).flatMap(strings)
                : [];
    const hints: unknown = JSON.parse(
        fs.readFileSync(
            path.resolve(import.meta.dirname, '../registry/games/wind-waker/hints.json'),
            'utf8',
        ),
    );
    const text = strings([walkthrough, ITEM_GUIDE, QUEST, REFERENCE, missions, chips, hints, [...FIGURINE_GUIDE.values()], HEART_PIECES, SHARDS, DECIPHER]);
    const amounts = /\b\d+\s*(rupees?|joy pendants?|pendants?|skull necklaces?|knight[’']s crests?)\b/gi;
    /* two: a price and a total, or this trade and the one before it */
    const maxAmountsPerLine = 2;

    it('reads every guide string', () => expect(text.length).toBeGreaterThan(300));

    const amountsIn = (line: string): number => line.match(amounts)?.length ?? 0;
    const asTable = (line: string): boolean => amountsIn(line) > maxAmountsPerLine;

    it.each([
        ['Zunari sells the sail for 80 rupees.', false],
        ['40 Joy Pendants, given after the 20 that earn the Cabana Deed.', false],
        ['The fee is more than your first wallet holds.', false],
        ['In 3/4: up, left, right.', false],
        ['Sail 80 rupees; Bait Bag 20 rupees; Hyoi Pear 40 rupees.', true],
        ['10 Joy Pendants: a shield; 20 pendants: a deed; 40 pendants: a charm.', true],
    ])('flags %j as a table: %s', (line, flagged) => expect(asTable(line)).toBe(flagged));

    it('lists no table of amounts in one line', () => {
        expect(text.filter(asTable)).toEqual([]);
    });

    it('keeps the player’s place in the tower chip’s prompt', () => {
        expect(chips.find(c => c.id === 'raise-tower')?.prompt).toContain('{location}');
    });
});

/* each row's where, needs and reward as the detail draws them apart (the old text had them in one
 * sentence: a row here fails on it) */
describe('TWW-47: an item’s or Ref entry’s where, needs and reward on their own lines', () => {
    const facts = (e: ReferenceEntry) => ({ where: e.where, needs: e.needs, needsText: e.needsText, reward: e.reward });
    it.each<[string, ReturnType<typeof facts>]>([
        ['deku-leaf', { where: 'The Great Deku Tree gives it to you near his top, in Forest Haven.', needs: undefined, needsText: undefined, reward: 'Your magic meter.' }],
        ['deluxe-picto-box', { where: 'Lenzo on Windfall Island upgrades your Picto Box.', needs: ['picto-box'], needsText: 'His photo tasks done, and a Forest Firefly from Forest Haven brought to him.', reward: undefined }],
        ['magic-armor', { where: 'Zunari on Windfall Island.', needs: undefined, needsText: 'His flower-trading errand out to the island merchants, finished.', reward: undefined }],
        ['magic-arrows', { where: 'The Fairy Queen gives them to you inside the Mother and Child Isles. Warp there with the Ballad of Gales.', needs: ['ballad-of-gales', 'bow'], needsText: 'Aryll freed first.', reward: undefined }],
        ['heros-charm', { where: 'Mrs. Marie at the school on Windfall Island.', needs: ['spoils-bag'], needsText: '40 Joy Pendants in all, those for the Cabana Deed among them.', reward: undefined }],
        ['triforce-shard-1', { where: 'Sunk at Greatfish Isle: haul it up with the Grappling Hook.', needs: ['bombs', 'grappling-hook', 'wind-waker', 'winds-requiem'], needsText: 'Its Triforce Chart, deciphered.', reward: undefined }],
        ['dins-pearl', { where: 'On Dragon Roost Island, from Prince Komali.', needs: undefined, needsText: 'Dragon Roost Cavern cleared.', reward: undefined }],
        ['farores-pearl', { where: 'The Great Deku Tree, in Forest Haven.', needs: undefined, needsText: 'The Forbidden Woods cleared.', reward: undefined }],
        ['fairy-queen', { where: 'Within the Mother and Child Isles, behind a wall of rock; the Ballad of Gales is the only way in.', needs: ['ballad-of-gales', 'bow'], needsText: 'Aryll rescued first.', reward: 'Fire and Ice Arrows.' }],
        ['savage-labyrinth', {
            where: 'Float over on the Deku Leaf to a remote clifftop, lift the big stone head there with the Power Bracelets and drop into the hole.',
            needs: ['power-bracelets'],
            needsText: undefined,
            reward: [{ count: 30, text: 'A Triforce Chart' }, { count: 50, text: 'The bottom floor’s Piece of Heart' }],
        }],
        ['joy-pendants', {
            where: 'Every Bokoblin carries one: steal it with the Grappling Hook. Some dungeon chests and pots hold them too.',
            needs: ['grappling-hook'],
            needsText: undefined,
            reward: [{ count: 20, text: 'The Cabana Deed' }, { count: 40, text: 'The Hero’s Charm' }],
        }],
        ['nintendo-gallery', { where: 'On a tall island next to Forest Haven; a seagull (Hyoi Pear) flies into the switch that opens it.', needs: ['deluxe-picto-box'], needsText: 'Colour pictographs only, so the Deluxe Picto Box.', reward: undefined }],
    ])('TWW-47: %s', (id, want) => expect(facts(getEntry(id))).toEqual(want));

    it('TWW-47: what an entry says after its lines no longer repeats its where, needs or reward', () => {
        for (const id of ['fairy-queen', 'savage-labyrinth', 'joy-pendants', 'nintendo-gallery']) {
            const e = getEntry(id);
            const rest = [e.summary ?? '', ...(e.notes ?? [])].join(' ');
            expect(rest, id).not.toMatch(/Ballad of Gales is the only way in|thirtieth|Piece of Heart|Cabana Deed|steal it|colour pictographs are taken/);
        }
    });

    it('TWW-47: the songs and pearls that take an item name it on their Needs line', () => {
        expect(getEntry('ballad-of-gales').needs).toEqual(['bow']);
        expect(getEntry('earth-gods-lyric').needs).toEqual(['power-bracelets']);
        expect(getEntry('wind-gods-aria').needs).toEqual(['iron-boots', 'skull-hammer']);
        expect(getEntry('nayrus-pearl').needs).toEqual(['bombs']);
        expect(getEntry('iron-boots').needs).toEqual(['magic-arrows']);
        expect(getEntry('power-bracelets').needs).toEqual(['magic-arrows']);
    });

    it('TWW-47: the Grappling Hook is Medli’s gift at the top of Dragon Roost Cavern, not a chest (d_a_npc_md.cpp hands over dItemNo_GRAPPLING_HOOK_e)', () =>
        expect(getEntry('grappling-hook').where).toMatch(/^Medli gives it to you at the top of Dragon Roost Cavern/));
});

/*
 * The story's twists stay out of what shows before the player reaches them (the maintainer,
 * 2026-12-16: a spoiler level per game is coming; this text is wrong under any level). Shown at
 * the Everything level whatever the gates (TWW-49): Ref, the missions' titles, places, steps and asks, the
 * section notes, the walkthrough's chapter titles (listed as "Still ahead"), the chips, the item
 * and checklist lines and the figurine guide. A walkthrough step's own title and text show only
 * once its chapter is reached or tapped open, so they're left out, all but the last step's text,
 * which names the ally it describes. Figurine names ("Princess Zelda") and pins are the game's
 * own names: they wait for their meeting by revealWhen instead (TWW-49, spoilers.test.ts).
 * The manual Ref ends with (guide/manual.ts) tells the twists on purpose, in the story part past
 * the Helmaroc King: guide/manual.test.ts (TWW-54) holds every manual entry, always-shown or
 * gated, to naming nothing its save hasn't reached.
 */
describe('TWW-48: always-shown text names no late-game reveal', () => {
    const REVEALS: readonly RegExp[] = [/Hyrule/, /\bGanon/, /Zelda/, /\bsages?\b/i, /\bLaruto\b/, /\bFado\b/];
    /* ids, conditions and picture keys aren't text a player reads */
    const NOT_TEXT: ReadonlySet<string> = new Set(['id', 'item', 'locationId', 'needs', 'needItems', 'done', 'revealWhen', 'when', 'icon', 'sequence', 'progress', 'steps']);
    const prose = (value: unknown): string[] =>
        typeof value === 'string'
            ? [value]
            : Array.isArray(value)
              ? value.flatMap(prose)
              : value !== null && typeof value === 'object'
                ? Object.entries(value).flatMap(([k, v]) => (NOT_TEXT.has(k) ? [] : prose(v)))
                : [];
    const lastStep = walkthrough.chapters.at(-1)?.steps.at(-1);
    if (!lastStep) throw new Error('no last step');
    const shown: readonly [string, string][] = [
        ...prose(REFERENCE).map(t => ['Ref', t] as [string, string]),
        ...missions.flatMap(m => [...prose(m), ...(m.steps ?? []).map(s => s.label)].map(t => [`mission ${m.id}`, t] as [string, string])),
        ...prose(missionSections).map(t => ['mission section', t] as [string, string]),
        ...walkthrough.chapters.map(c => [`chapter ${c.id}`, c.title] as [string, string]),
        ['last step', lastStep.text],
        ...prose(chips).map(t => ['chip', t] as [string, string]),
        ...prose(ITEM_GUIDE).map(t => ['item guide', t] as [string, string]),
        ['shard summary', SHARD_SUMMARY],
        ...prose(TREASURE_CHARTS).map(t => ['chart', t] as [string, string]),
        ...[...FIGURINE_GUIDE].map(([no, g]) => [`figurine ${no}`, g.where] as [string, string]),
    ];

    it('reads the text it checks', () => {
        expect(shown.length).toBeGreaterThan(300);
        expect(shown.map(([, t]) => t)).toContain('Clear Dragon Roost Cavern');
    });

    it.each(REVEALS.map(r => [String(r), r]))('names no %s', (_, reveal) =>
        expect(shown.filter(([, t]) => reveal.test(t))).toEqual([]),
    );

    it.each<[string, string]>([
        ['Wakes Medli as the Earth Sage.', '/\\bsages?\\b/i'],
        ['Draw the sword in Hyrule', '/Hyrule/'],
        ['How do I get through Ganon’s Tower from here?', '/\\bGanon/'],
        ['Zelda fires Light Arrows', '/Zelda/'],
        ['She becomes the passage’s keeper.', ''],
    ])('flags %j: %s', (line, want) => expect(REVEALS.filter(r => r.test(line)).map(String).join()).toBe(want));

    it('a pearl quest names its dungeon, not the boss inside, before the dungeon', () => {
        for (const id of ['dins-pearl', 'farores-pearl']) {
            const labels = missions.find(m => m.id === id)?.steps?.map(s => s.label) ?? [];
            expect(labels.join(' '), id).not.toMatch(/Defeat|Gohma|Kalle Demos/);
        }
    });

    it('tells the AI the shards only once their hunt has begun', () => {
        const facts = (s: GameState) => twwPack.describeState?.(s) ?? [];
        expect(facts(midGame).join(' ')).not.toMatch(/Triforce/);
        expect(facts(withSword(0x08))).toContain('0/8 Triforce shards');
        expect(facts(decode({ ...MID_GAME, triforce: 0x01 }, TWW_ALL_GROUPS))).toContain('1/8 Triforce shards');
        /* the sword's power unread and no shard: not known to have begun, so not told */
        expect(facts(base({ counters: { triforceShards: 0 } })).join(' ')).not.toMatch(/Triforce/);
    });
});
