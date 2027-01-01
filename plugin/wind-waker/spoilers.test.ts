import {
    createEvaluationContext,
    evaluate,
    findInventoryContradiction,
    getActiveChips,
    getCollectibleStatus,
    getMissionReach,
    getMissionStatus,
    isChipWithheld,
    isMissionAvailable,
    isMissionSectionWithheld,
    referenceFound,
    slotItemIds,
    spoilerProblems,
    spoilerView,
    walkthroughReach,
    type CatalogueLayout,
    type Condition,
    type ConditionResult,
    type GameState,
    type MapLandmark,
    type SpoilerFacts,
    type SpoilerView,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { figurineChecklist, twwPack } from './pack.js';
import { readTwwRaw, twwState } from './source.js';
import { TWW_BOSS_TABLES } from './save-flags.js';
import { TWW_FIGURINES } from './figurines.js';
import { STORY_NAMES } from './guide/conditions.js';
import { actorPins } from './tools/pins.js';
import type { ActorEntry } from './tools/actors.js';

/*
 * TWW-49: what each spoiler level draws of the pack's gated things, before and after the moment
 * each gate names, on saves decoded from hand-made memory with every group on. The views are the
 * sdk's (spoilerView, walkthroughReach, getMissionReach, referenceFound), given the facts the core
 * gives them (docs/specs/spoilers.md in the core: SPOILERS-05 to 12, 18, 19). Each row is
 * [level 1, level 2, level 3]: "Only what I've found", "What's left, not what it is", "Everything".
 */

const cat = twwPack.catalogue;
const LEVELS = ['found', 'left', 'all'] as const;
type Views = readonly [SpoilerView, SpoilerView, SpoilerView];
const HELD_BACK: Views = ['withheld', 'masked', 'shown'];
const DRAWN: Views = ['shown', 'shown', 'shown'];
const views = (facts: SpoilerFacts): SpoilerView[] => LEVELS.map(level => spoilerView(level, facts));

function decode(f: FakeTww): GameState {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), TWW_ALL_GROUPS);
    if (!raw) throw new Error('no read');
    const state = twwState(raw, 0, TWW_ALL_GROUPS);
    expect(findInventoryContradiction(state)).toBeUndefined();
    return state;
}

/* dItemNo of what the slots below hold (treasure.ts) */
const TELESCOPE = 0x20;
const SAIL = 0x78;
const WIND_WAKER = 0x22;
const GRAPPLING_HOOK = 0x25;
const BOOMERANG = 0x2d;
const BOW = 0x27;
const LIGHT_ARROWS = 0x36;
const HOOKSHOT = 0x2f;
const SKULL_HAMMER = 0x33;
/* mCollect byte 0: bit 0 the Hero's Sword, bits 1-3 the Master Sword (bit 3 fully woken) */
const SWORD_DRAWN = 0x03;
const SWORD_WOKEN = 0x0f;
const MIRROR_SHIELD = 0x03;
/* the boss bit of a save table's mDungeonItem */
const BOSS_BIT = 0x08;
/* mTact: bit 3 the Earth God's Lyric, bit 4 the Wind God's Aria */
const LYRIC = 0x08;
const ARIA = 0x10;
/* mSymbol: bit 1 Din's Pearl, bit 2 Farore's, all three 0x07 */
const DINS = 0x02;
const DINS_AND_FARORES = 0x06;
const ALL_THREE = 0x07;

/* a save on Outset with the telescope and nothing after it */
const FRESH: FakeTww = { stayNo: 44, items: { 0: TELESCOPE }, collect: [0x01, 0x01, 0, 0, 0] };
const save = (over: FakeTww): GameState => decode({ ...FRESH, ...over, items: { ...FRESH.items, ...over.items } });
const fresh = save({});
/* before the shield: the telescope just lent, then the girl in the woods found (event 0x0E20) */
const LOOKOUT = save({ collect: [0, 0, 0, 0, 0] });
const WOODS = save({ collect: [0x01, 0, 0, 0, 0], event: { 0x0e: 0x20 } });

/* the save just past each gate's moment, the gated thing itself not yet found */
const AT = {
    sail: save({ items: { 1: SAIL } }),
    baton: save({ items: { 1: SAIL, 2: WIND_WAKER } }),
    dinsPearl: save({ items: { 1: SAIL, 2: WIND_WAKER }, symbol: DINS }),
    faroresPearl: save({ items: { 1: SAIL, 2: WIND_WAKER }, symbol: DINS_AND_FARORES }),
    allPearls: save({ items: { 1: SAIL, 2: WIND_WAKER }, symbol: ALL_THREE }),
    bow: save({ items: { 12: BOW }, symbol: ALL_THREE }),
    sword: save({ items: { 12: BOW }, symbol: ALL_THREE, collect: [SWORD_DRAWN, 0x01, 0, 0, 0] }),
    /* both temples done, no shard yet: the hunt is set */
    woken: save({ items: { 12: BOW }, symbol: ALL_THREE, collect: [SWORD_WOKEN, MIRROR_SHIELD, 0x01, 0, 0] }),
    sevenShards: save({ collect: [SWORD_WOKEN, MIRROR_SHIELD, 0x01, 0, 0], triforce: 0x7f }),
    allShards: save({ collect: [SWORD_WOKEN, MIRROR_SHIELD, 0x01, 0, 0], triforce: 0xff }),
};

const ctxOf = (s: GameState) => createEvaluationContext(cat, s);
const safeOf = (gate: Condition | undefined, s: GameState): ConditionResult | undefined =>
    gate === undefined ? undefined : evaluate(gate, s, ctxOf(s));

function getRef(sectionId: string, id: string) {
    const e = cat.reference.find(s => s.id === sectionId)?.entries.find(x => x.id === id);
    if (!e) throw new Error(`no Ref entry ${sectionId}/${id}`);
    return e;
}
const refViews = (sectionId: string, id: string, s: GameState) => {
    const e = getRef(sectionId, id);
    return views({ found: referenceFound(e, s, ctxOf(s)), safe: safeOf(e.revealWhen, s), kind: 'title' });
};

describe('TWW-49: Ref holds back songs and pearls until the story names them', () => {
    it.each<[string, string, GameState, GameState]>([
        ['songs', 'winds-requiem', fresh, AT.baton],
        ['songs', 'song-of-passing', fresh, AT.baton],
        ['songs', 'ballad-of-gales', AT.allPearls, AT.bow],
        ['songs', 'command-melody', AT.faroresPearl, AT.allPearls],
        ['songs', 'earth-gods-lyric', AT.bow, AT.sword],
        ['songs', 'wind-gods-aria', AT.bow, AT.sword],
        ['pearls', 'dins-pearl', fresh, AT.sail],
        ['pearls', 'farores-pearl', AT.sail, AT.dinsPearl],
        ['pearls', 'nayrus-pearl', AT.dinsPearl, AT.faroresPearl],
        ['secrets', 'triforce-charts', AT.sword, AT.woken],
    ])('%s/%s: a "?" (level 2) or left out (level 1) before its moment, drawn after', (section, id, before, after) => {
        expect(refViews(section, id, before)).toEqual(HELD_BACK);
        expect(refViews(section, id, after)).toEqual(DRAWN);
    });

    it('draws a song once it is learned, whatever its gate', () =>
        expect(refViews('songs', 'earth-gods-lyric', save({ tact: LYRIC }))).toEqual(DRAWN));
});

function getMission(id: string) {
    const m = cat.missions.find(x => x.id === id);
    if (!m) throw new Error(`no mission ${id}`);
    return m;
}
const reachOf = (r: string): ConditionResult => (r === 'reached' ? 'met' : r === 'ahead' ? 'unmet' : 'unknown');
const missionViews = (id: string, s: GameState) => {
    const m = getMission(id);
    return views({ found: reachOf(getMissionReach(m, s, ctxOf(s))), safe: safeOf(m.revealWhen, s), kind: 'title' });
};

describe('TWW-49: Missions keep the quests ahead hidden until reached', () => {
    it.each<[string, GameState, GameState]>([
        /* one pearl held no longer reaches the sword's quest: only the tower does */
        ['master-sword', AT.dinsPearl, AT.allPearls],
        ['triforce', AT.sword, AT.woken],
        ['light-arrows', AT.sevenShards, AT.allShards],
        ['dins-pearl', fresh, AT.sail],
        ['farores-pearl', AT.sail, AT.dinsPearl],
        ['nayrus-pearl', AT.dinsPearl, AT.faroresPearl],
        ['song-of-passing', fresh, AT.baton],
        ['tingle-tuner', fresh, AT.sail],
        ['deluxe-picto-box', fresh, AT.sail],
        ['heros-charm', fresh, save({ spoilsGot: 0x80 })],
    ])('%s: held back before, drawn after', (id, before, after) => {
        expect(missionViews(id, before)).toEqual(HELD_BACK);
        expect(missionViews(id, after)).toEqual(DRAWN);
    });

    it('heads the gated quests with places, not what they find', () => {
        expect(getMission('master-sword').section).toBe('Tower of the Gods');
        expect(getMission('triforce').section).toBe('The Great Sea');
    });
});

function getChapter(id: string) {
    const c = cat.walkthrough?.chapters.find(x => x.id === id);
    if (!c) throw new Error(`no chapter ${id}`);
    return c;
}
const chapterViews = (id: string, s: GameState) => {
    if (!cat.walkthrough) throw new Error('no walkthrough');
    const c = getChapter(id);
    return views({ found: walkthroughReach(cat.walkthrough, s, ctxOf(s)).chapter(id), safe: safeOf(c.revealWhen, s), kind: 'title' });
};
const stepViews = (chapterId: string, stepId: string, s: GameState) => {
    if (!cat.walkthrough) throw new Error('no walkthrough');
    const step = getChapter(chapterId).steps.find(x => x.id === stepId);
    if (!step) throw new Error(`no step ${stepId}`);
    return views({ found: walkthroughReach(cat.walkthrough, s, ctxOf(s)).step(stepId), safe: safeOf(step.revealWhen, s), kind: 'title' });
};

describe('TWW-49: the walkthrough holds back chapters and steps ahead', () => {
    it.each<[string, GameState, GameState]>([
        ['tower_of_the_gods', AT.faroresPearl, AT.allPearls],
        ['hyrule', AT.faroresPearl, AT.allPearls],
        ['earth_temple', AT.bow, AT.sword],
        ['wind_temple', AT.bow, AT.sword],
        ['triforce', AT.sword, AT.woken],
        ['ganons_tower', AT.sevenShards, AT.allShards],
    ])('chapter %s: held back before its moment, drawn after', (id, before, after) => {
        expect(chapterViews(id, before)).toEqual(HELD_BACK);
        expect(chapterViews(id, after)).toEqual(DRAWN);
    });

    const hammer = save({ items: { 12: BOW, 20: SKULL_HAMMER }, symbol: ALL_THREE, collect: [SWORD_DRAWN, 0x01, 0, 0, 0] });
    const helmarocBeaten = decode({
        ...FRESH,
        items: { 12: BOW, 20: SKULL_HAMMER },
        symbol: ALL_THREE,
        collect: [SWORD_DRAWN, 0x01, 0, 0, 0],
        savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } },
    });
    it.each<[string, string, GameState, GameState]>([
        ['dragon_roost', 'winds_requiem', fresh, AT.baton],
        ['dragon_roost_cavern', 'gohma', fresh, save({ items: { 3: GRAPPLING_HOOK } })],
        ['dragon_roost_cavern', 'dins_pearl', fresh, AT.sail],
        ['forbidden_woods', 'kalle_demos', fresh, save({ items: { 5: BOOMERANG } })],
        ['forbidden_woods', 'farores_pearl', AT.sail, AT.dinsPearl],
        ['jabun', 'nayrus_pearl', AT.dinsPearl, AT.faroresPearl],
        ['tower_of_the_gods', 'gohdan', fresh, save({ items: { 12: BOW } })],
        ['forsaken_fortress_2', 'helmaroc', AT.sword, hammer],
        ['fire_and_ice', 'ballad_of_gales', fresh, save({ items: { 12: BOW } })],
        ['earth_temple', 'jalhalla', fresh, save({ collect: [0x01, MIRROR_SHIELD, 0, 0, 0] })],
        ['wind_temple', 'molgera', fresh, save({ items: { 19: HOOKSHOT } })],
        ['ganons_tower', 'puppet_ganon', fresh, save({ items: { 12: LIGHT_ARROWS } })],
        ['ganons_tower', 'ganondorf', hammer, helmarocBeaten],
    ])('%s step %s: held back before its moment, drawn after', (chapterId, stepId, before, after) => {
        expect(stepViews(chapterId, stepId, before)).toEqual(HELD_BACK);
        expect(stepViews(chapterId, stepId, after)).toEqual(DRAWN);
    });
});

function getLayout(id: string): CatalogueLayout {
    const l = cat.inventoryLayouts.find(x => x.id === id);
    if (!l) throw new Error(`no layout ${id}`);
    return l;
}
/* SPOILERS-18: a grid is seen once a slot in it is held, or its reveal holds */
const gridViews = (id: string, s: GameState) => {
    const l = getLayout(id);
    if (l.kind !== 'slotGrid') throw new Error(`${id} is no grid`);
    const held = l.slots.some(slot => slotItemIds(slot).some(item => evaluate({ has: item }, s) === 'met'));
    return views({ found: held ? 'met' : 'none', safe: safeOf(l.revealWhen, s), kind: 'title' });
};
/* a counter card is seen once above nought, or its reveal (or its set's) holds */
const counterViews = (id: string, s: GameState) => {
    const c = cat.counters.find(x => x.id === id);
    if (!c) throw new Error(`no counter ${id}`);
    const value = s.counters?.[id];
    if (value === undefined) throw new Error(`${id} isn't read`);
    const reveal = c.revealWhen ?? cat.collectibles.find(x => x.counter === id)?.revealWhen;
    return views({ found: value > 0 ? 'met' : 'none', safe: safeOf(reveal, s), kind: 'title' });
};

describe('TWW-49: Items holds back the counts of a hunt not yet set', () => {
    it.each<[string, GameState, GameState]>([
        ['triforce', AT.sword, AT.woken],
        ['songs', AT.sail, AT.baton],
        ['pearls', fresh, AT.sail],
    ])('the %s grid: one "?" (level 2) or left out (level 1) before, drawn after', (id, before, after) => {
        expect(gridViews(id, before)).toEqual(HELD_BACK);
        expect(gridViews(id, after)).toEqual(DRAWN);
    });

    it.each<[string, GameState, GameState]>([
        ['triforceShards', AT.sword, AT.woken],
        ['songs', AT.sail, AT.baton],
        ['pearls', fresh, AT.sail],
        ['triforceCharts', AT.sword, AT.woken],
        ['chartsDeciphered', AT.sword, AT.woken],
    ])('the %s counter: held back at 0 before, drawn after', (id, before, after) => {
        expect(counterViews(id, before)).toEqual(HELD_BACK);
        expect(counterViews(id, after)).toEqual(DRAWN);
    });

    it('draws a gated count once it is above nought, before its moment', () =>
        expect(counterViews('triforceCharts', save({ chartsHeld: [3] }))).toEqual(DRAWN));

    it.each(['triforce', 'triforce-charts-held', 'deciphered-charts'])('the %s checklist waits for the hunt with its counter', id =>
        expect(cat.collectibles.find(c => c.id === id)?.revealWhen).toEqual(getLayoutGate()));

    /* a row can be tapped once it is found; the list it opens is drawn where its own counter is (ITEMS-89 in the core) */
    const waysToShards = (s: GameState): Array<[string, number]> =>
        cat.collectibles.flatMap(set => {
            const rows = (set.entries ?? []).filter(e => e.opens?.checklist === 'triforce' && spoilerView('left', { found: getCollectibleStatus(e, s) === 'collected' ? 'met' : 'unmet', kind: 'find' }) === 'shown');
            return rows.length > 0 && set.counter !== undefined && counterViews(set.counter, s)[1] === 'shown' && counterViews('triforceShards', s)[1] === 'shown' ? [[set.id, rows.length]] : [];
        });
    it('TWW-38: at "Where to go next" the shards’ list opens from any chart held or deciphered, once the hunt has begun', () => {
        const all = [1, 2, 3, 4, 5, 6, 7, 8];
        const hunt: FakeTww = { collect: [SWORD_WOKEN, MIRROR_SHIELD, 0x01, 0, 0], chartsHeld: all };
        expect(waysToShards(save({ chartsHeld: all }))).toEqual([]);
        /* all eight held and none read by Tingle yet, which is when he needs it */
        expect(waysToShards(save(hunt))).toEqual([['triforce-charts-held', 8]]);
        expect(waysToShards(save({ ...hunt, chartsDeciphered: 0b1 }))).toEqual([['triforce-charts-held', 8], ['deciphered-charts', 1]]);
    });

    /* the Charts card's counts each level draws, with the total each gives, and the same of the
     * checklists the card opens: a Treasure Chart held, before the shards' hunt */
    const chartsCard = getLayout('charts');
    if (chartsCard.kind !== 'counters') throw new Error('the Charts card is no counters row');
    const drawnTotals = (s: GameState): Array<Array<[string, number | string | undefined]>> =>
        LEVELS.map((_, level) => [
            ...chartsCard.counters
                .filter(id => counterViews(id, s)[level] === 'shown')
                .map((id): [string, number | string | undefined] => [id, cat.counters.find(c => c.id === id)?.max]),
            ...cat.collectibles
                .filter(set => set.counter !== undefined && chartsCard.counters.includes(set.counter) && counterViews(set.counter, s)[level] === 'shown')
                .map((set): [string, number] => [set.id, set.entries?.length ?? 0]),
        ]);
    const treasureOnly: Array<[string, number]> = [
        ['treasureCharts', 41],
        ['chartTreasure', 41],
        ['treasure-charts-held', 41],
        ['chart-treasure', 41],
    ];

    it('counts no Triforce Chart in a total drawn before their hunt, with a Treasure Chart held', () => {
        const [found, left, all] = drawnTotals(save({ chartsHeld: [24] }));
        expect(found).toEqual(treasureOnly);
        expect(left).toEqual(treasureOnly);
        /* Everything draws all four, as before */
        expect(all?.map(([id]) => id).sort()).toEqual(
            ['chartTreasure', 'chartsDeciphered', 'treasureCharts', 'triforceCharts', 'chart-treasure', 'deciphered-charts', 'treasure-charts-held', 'triforce-charts-held'].sort(),
        );
    });

    it('draws the Triforce Charts\' own count of 8 once their hunt is set', () => {
        const [found, left] = drawnTotals(AT.woken);
        for (const drawn of [found, left]) expect(drawn).toEqual(expect.arrayContaining([['triforceCharts', 8], ['triforce-charts-held', 8]]));
    });
});
const getLayoutGate = () => getLayout('triforce').revealWhen;

describe('TWW-49: a figurine naming a boss or a twist waits for the meeting', () => {
    /* every figurine verified, so the rows read made or not, as a run's would */
    const set = figurineChecklist(new Set(TWW_FIGURINES.map(f => f.no)));
    const rowViews = (name: string, s: GameState) => {
        const e = set.entries?.find(x => x.name === name);
        if (!e) throw new Error(`no figurine ${name}`);
        return views({ found: foundOf(getCollectibleStatus(e, s)), safe: safeOf(e.revealWhen, s), kind: 'find' });
    };
    /* the core's foundOf (widgets/Spoilers.tsx) */
    const foundOf = (status: string): ConditionResult => (status === 'collected' ? 'met' : status === 'missing' ? 'unmet' : 'unknown');

    /* Tetra's crew have a figurine each, by their own names */
    it('gates every story name the figurines carry', () =>
        expect([...STORY_NAMES.keys()].filter(n => !TWW_FIGURINES.some(f => f.name === n))).toEqual(['Pirate']));

    it.each<[string, GameState, GameState]>([
        ['Princess Zelda', AT.sword, decode({ ...FRESH, collect: [SWORD_DRAWN, 0x01, 0, 0, 0], savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } } })],
        ['King of Hyrule', AT.sword, decode({ ...FRESH, collect: [SWORD_DRAWN, 0x01, 0, 0, 0], savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } } })],
        ['Ganondorf', AT.sword, decode({ ...FRESH, collect: [SWORD_DRAWN, 0x01, 0, 0, 0], savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } } })],
        ['Laruto', AT.sword, save({ tact: LYRIC })],
        ['Fado', AT.sword, save({ tact: ARIA })],
        ['Phantom Ganon', AT.bow, AT.sword],
        ['Puppet Ganon', AT.allShards, save({ items: { 12: LIGHT_ARROWS } })],
    ])('%s: held back on a save not yet past the meeting, named after', (name, before, after) => {
        expect(rowViews(name, before)).toEqual(HELD_BACK);
        expect(rowViews(name, after)).toEqual(DRAWN);
    });

    it('leaves a figurine naming nothing ahead ungated', () =>
        expect(set.entries?.find(e => e.name === 'Aryll')).not.toHaveProperty('revealWhen'));
});

type PinContextOf = Parameters<typeof actorPins>[1];
const entry = (name: string, params = 0, angleZ = 0): ActorEntry => ({ name, chunk: 'ACTR', params, x: 100, y: 50, z: -200, angleX: 0, angleY: 0, angleZ });
/* what the core draws of a pin (pinSpoilers.ts): a collected state makes it a find, the rest
 * (a person, a boss) nobody finds; an unvisited area hides it as a name of it would */
const pinViews = (pin: MapLandmark, s: GameState, visited = true) => {
    const found: SpoilerFacts['found'] = pin.collectedBy ? evaluate(pin.collectedBy, s) : 'none';
    return views({ found, safe: safeOf(pin.revealWhen, s), kind: 'title', namesUnseen: !visited || undefined });
};
const contextViews = (pin: MapLandmark, s: GameState) => {
    const found: SpoilerFacts['found'] = pin.collectedBy ? evaluate(pin.collectedBy, s) : 'none';
    return views({ found, safe: safeOf(pin.contextRevealWhen, s), kind: 'title' });
};

describe('TWW-49: the map', () => {
    const ctx = { saveTable: 3, room: 5 };
    const pinOf = (actor: ActorEntry, at = ctx) => {
        const [pin] = actorPins([actor], at);
        if (!pin) throw new Error(`no pin for ${actor.name}`);
        return pin;
    };

    it('holds back what a closed chest holds, and says it once opened', () => {
        /* chest 4 of table 3 holding the Hookshot */
        const chest = pinOf(entry('takara', 4 << 7, HOOKSHOT << 8));
        expect(chest.context).toBe('Inside: Hookshot.');
        const closed = save({});
        const opened = save({ savedTables: { 3: { tbox: 1 << 4 } } });
        expect(contextViews(chest, closed)).toEqual(HELD_BACK);
        expect(contextViews(chest, opened)).toEqual(DRAWN);
        /* the pin itself is drawn either way: "Chest" names nothing */
        expect(pinViews(chest, closed)[1]).toBe('shown');
    });

    it.each<[string, string, GameState, GameState]>([
        ['p_zelda', 'Princess Zelda', AT.sword, decode({ ...FRESH, savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } } })],
        ['Hi1', 'King of Hyrule', AT.sword, decode({ ...FRESH, savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } } })],
        ['Gnd', 'Ganondorf', AT.sword, decode({ ...FRESH, savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: BOSS_BIT } } })],
        ['Zl1', 'Tetra', LOOKOUT, WOODS],
        ['P1a', 'Pirate', LOOKOUT, WOODS],
        ['P2b', 'Pirate', LOOKOUT, fresh],
        ['Bwds', 'Molgera Larva', fresh, save({ items: { 19: HOOKSHOT } })],
    ])("a %s pin (%s) waits for the meeting", (actor, label, before, after) => {
        const pin = pinOf(entry(actor));
        expect(pin.label).toBe(label);
        expect(pinViews(pin, before)).toEqual(HELD_BACK);
        expect(pinViews(pin, after)).toEqual(DRAWN);
    });

    it("leaves a character pin naming nothing ahead ungated", () =>
        expect(pinOf(entry('Ko1'))).not.toHaveProperty('revealWhen'));

    /* daSalvage_prm: kind, save number, room and item (tools/pins.ts) */
    const salvage = (kind: number, saveNo: number, itemNo: number, angleZ = 0) =>
        entry('Salvag2', ((kind << 28) | (saveNo << 20) | (itemNo << 4)) >>> 0, angleZ);
    const PURPLE_RUPEE = 0x05;
    const HEART_PIECE = 0x07;

    it('holds back what a sunken treasure holds, and says it once brought up', () => {
        /* sector 23's spot 9 */
        const spot = pinOf(salvage(3, 9, PURPLE_RUPEE), { saveTable: 0, room: 23 });
        expect(spot.label).toBe('Sunken treasure');
        expect(spot.context).toBe('Inside: Purple Rupee.');
        const sunk = save({});
        const up = save({ ocean: { 23: 1 << 9 } });
        expect(contextViews(spot, sunk)).toEqual(HELD_BACK);
        expect(contextViews(spot, up)).toEqual(DRAWN);
        /* the pin itself is drawn either way at level 2: "Sunken treasure" names nothing */
        expect(pinViews(spot, sunk)[1]).toBe('shown');
    });

    it("holds back what a chart's spot holds until its treasure is up, the chart named all along", () => {
        /* Treasure Chart 1 (collect map 24) holding a Purple Rupee */
        const spot = pinOf(salvage(0, 24, PURPLE_RUPEE), { saveTable: 0, room: 30 });
        expect(spot.label).toBe("Treasure Chart 1's treasure");
        expect(contextViews(spot, save({ chartsHeld: [24] }))).toEqual(HELD_BACK);
        expect(contextViews(spot, save({ chartsHeld: [24], chartsSalvaged: [24] }))).toEqual(DRAWN);
        expect(pinViews(spot, fresh)[1]).toBe('shown');
    });

    it.each<[string, ActorEntry, PinContextOf]>([
        ['a sunken Piece of Heart', salvage(3, 9, HEART_PIECE), { saveTable: 0, room: 23 }],
        ["a chart's Piece of Heart", salvage(0, 24, HEART_PIECE), { saveTable: 0, room: 30 }],
    ])('names %s on its pin, as a chest pin does, so it stays findable', (_, actor, at) => {
        const pin = pinOf(actor, at);
        expect(pin.label).toMatch(/Piece of Heart$/);
        expect(pin).not.toHaveProperty('contextRevealWhen');
        expect(pinViews(pin, fresh)).toEqual(['withheld', 'shown', 'shown']);
    });

    it('holds back a Triforce Chart spot until the hunt is set', () => {
        /* a chart spot (kind 0) of collect map 3 holding shard 1 */
        const spot = pinOf(entry('Salvag2', (3 << 20) | (0x61 << 4)), { saveTable: 0, room: 30 });
        expect(spot.category).toBe('triforce-charts');
        expect(pinViews(spot, AT.sword)).toEqual(HELD_BACK);
        expect(pinViews(spot, AT.woken)).toEqual(DRAWN);
    });

});

/* the maintainer, 2026-12-17 ("1, hide both until the pearls"): the heading names the tower the
 * pearls call up, so below level 3 it waits for them, and so does the chip that names it */
describe('TWW-49: the Tower of the Gods heading and its chip wait for the pearls', () => {
    const TOWER = 'Tower of the Gods';
    const withheld = (level: (typeof LEVELS)[number], s: GameState) =>
        isMissionSectionWithheld(level, { section: TOWER, sections: cat.missionSections }, s, ctxOf(s));
    /* what the core offers (its SPOILERS-26): the chip's `when`, then the sdk's isChipWithheld,
     * the rule the core's chat chips ask. The `when` already needs the pearls, so these rows hold
     * the `when`; the chip's own reveal is held by the gate test and the spoilerProblems contract */
    const offered = (level: (typeof LEVELS)[number], s: GameState) => {
        const chip = cat.chips.find(c => c.id === 'raise-tower');
        if (!chip) throw new Error('no raise-tower chip');
        const active = getActiveChips(cat, s, { location: 'Windfall Island' }, ctxOf(s)).some(c => c.id === chip.id);
        return active && !isChipWithheld(level, chip, s, ctxOf(s));
    };

    it.each([AT.sail, AT.dinsPearl, AT.faroresPearl])('before all three pearls: left out at levels 1 and 2, drawn at 3', before => {
        expect(LEVELS.map(level => withheld(level, before))).toEqual([true, true, false]);
        expect(isMissionAvailable(getMission('master-sword'), before, ctxOf(before))).toBe(false);
        expect(LEVELS.map(level => offered(level, before))).toEqual([false, false, false]);
    });

    it('with all three: drawn at every level, its quest open and the chip offered', () => {
        expect(LEVELS.map(level => withheld(level, AT.allPearls))).toEqual([false, false, false]);
        expect(isMissionAvailable(getMission('master-sword'), AT.allPearls, ctxOf(AT.allPearls))).toBe(true);
        expect(LEVELS.map(level => offered(level, AT.allPearls))).toEqual([true, true, true]);
    });

    it.each([AT.sword, AT.woken])('once the sword is drawn: still listed, done, at every level', after => {
        const sword = getMission('master-sword');
        expect(LEVELS.map(level => withheld(level, after))).toEqual([false, false, false]);
        expect(isMissionAvailable(sword, after, ctxOf(after))).toBe(true);
        expect(getMissionStatus(sword, after, ctxOf(after))).toBe('done');
    });

    it("gates the heading and the chip on the tower chapter's own reveal", () => {
        const section = cat.missionSections?.find(s => s.section === TOWER);
        expect(section?.revealWhen).toEqual(getChapter('tower_of_the_gods').revealWhen);
        expect(cat.chips.find(c => c.id === 'raise-tower')?.revealWhen).toEqual(section?.revealWhen);
    });
});

describe('TWW-49: the contract', () => {
    it('lists no always-drawn text giving a gated name away', () => expect(spoilerProblems(cat)).toEqual([]));
});
