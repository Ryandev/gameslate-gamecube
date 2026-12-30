import {
    createEvaluationContext,
    evaluate,
    padUses,
    referenceFound,
    spoilerProblems,
    spoilerView,
    type GameState,
    type ReferenceEntry,
    type ReferenceSection,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { foeFacts } from '../tools/foe-notes.js';
import { TWW_ALL_GROUPS, TWW_TRACKED, type TwwEvidenceGroup } from '../evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from '../fixtures/fake-tww.js';
import { twwPack } from '../pack.js';
import { TWW_PLACES } from '../places.js';
import { TWW_BOSS_TABLES } from '../save-flags.js';
import { readTwwRaw, twwState } from '../source.js';
import { TWW_ITEM_HOW_TO, type TwwStoryPart } from './manual-text.js';
import { storyEntryId, TWW_STORY_ORDER, TWW_STORY_SECTION_ID } from './manual.js';
import { REFERENCE } from './reference.js';

/*
 * TWW-51 to TWW-54: the Ref page reads like the game's manual, and each part of it shows only once the save
 * proves the player has reached it. The saves are decoded from hand-made memory, a playthrough
 * built up a step at a time, so every gate is read the way the live pack reads it.
 */

const cat = twwPack.catalogue;
const MANUAL_SECTIONS = ['backstory', TWW_STORY_SECTION_ID, 'people', 'how_to_play'];
const manual = (): ReferenceSection[] => cat.reference.filter(s => MANUAL_SECTIONS.includes(s.id));
const section = (id: string): ReferenceSection => {
    const s = cat.reference.find(x => x.id === id);
    if (!s) throw new Error(`no Ref section ${id}`);
    return s;
};
const entry = (sectionId: string, id: string): ReferenceEntry => {
    const e = section(sectionId).entries.find(x => x.id === id);
    if (!e) throw new Error(`no Ref entry ${sectionId}/${id}`);
    return e;
};
/* the enemies' list is a file the build writes (tools/foe-notes.ts): each as an entry, held to the same rules */
const foes: ReferenceEntry[] = Object.values(foeFacts()).flatMap(({ name, seenWhen, where, filters, tip }) =>
    name ? [{ id: `enemy_${name.toLowerCase().replaceAll(' ', '-')}`, title: name, notes: [...(where ?? []), ...(tip ? [tip] : [])], ...(seenWhen ? { revealWhen: seenWhen } : {}), ...(filters ? { filters } : {}) }] : [],
);
const foe = (id: string): ReferenceEntry => {
    const e = foes.find(x => x.id === id);
    if (!e) throw new Error(`no enemy ${id}`);
    return e;
};
const texts = (e: ReferenceEntry): string[] => [
    e.title,
    e.summary ?? '',
    e.where ?? '',
    ...(e.notes ?? []),
    ...(e.rows ?? []).flatMap(r => [r.label, r.detail]),
];

function decode(f: FakeTww, groups: ReadonlySet<TwwEvidenceGroup> = TWW_ALL_GROUPS): GameState {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), groups);
    if (!raw) throw new Error('no read');
    return twwState(raw, 0, groups);
}

/* dItemNo of what the slots hold (items.ts, TWW_SLOT_HOLDS) */
const TELESCOPE = 0x20;
const SAIL = 0x78;
const WIND_WAKER = 0x22;
const GRAPPLING_HOOK = 0x25;
const BOOMERANG = 0x2d;
const DEKU_LEAF = 0x34;
const BOW = 0x27;
const LIGHT_ARROWS = 0x36;
const HOOKSHOT = 0x2f;
const SKULL_HAMMER = 0x33;
/* mCollect byte 0: 0x01 the Hero's Sword, 0x03 the Master Sword drawn, 0x0f fully woken;
 * byte 1: 0x01 the Hero's Shield, 0x03 the Mirror Shield */
const HERO = [0x01, 0x01, 0, 0, 0] as const;
const DRAWN = [0x03, 0x01, 0, 0, 0] as const;
const MIRROR = [0x03, 0x03, 0, 0, 0] as const;
const WOKEN = [0x0f, 0x03, 0, 0, 0] as const;
/* mTact: bit 0 the Wind's Requiem, bit 3 the Earth God's Lyric, bit 4 the Wind God's Aria */
const REQUIEM = 0x01;
const LYRIC = 0x08;
const ARIA = 0x10;
const BOSS_BIT = 0x08;

const beaten = (...bosses: (keyof typeof TWW_BOSS_TABLES)[]): FakeTww['savedTables'] =>
    Object.fromEntries(bosses.map(b => [TWW_BOSS_TABLES[b], { dungeonItem: BOSS_BIT }]));

/*
 * A playthrough: each step adds to the save before it (what it holds stays held, the Hero's Bow
 * turning into the Light Arrows in its slot at the end) and names the story part it opens (null:
 * none). Pinned as literals, not through TWW_STORY_REACH.
 */
const STEPS: readonly (readonly [string, FakeTww, TwwStoryPart | null])[] = [
    ['waking', { collect: [0, 0, 0, 0, 0] }, null],
    ['the woods', { items: { 0: TELESCOPE }, collect: [0x01, 0, 0, 0, 0], event: { 0x0e: 0x20 } }, null],
    ['shield', { collect: HERO }, 'outset'],
    ['sail', { items: { 1: SAIL } }, 'castaway'],
    ['requiem', { items: { 2: WIND_WAKER }, tact: REQUIEM }, null],
    ['grappling hook', { items: { 3: GRAPPLING_HOOK } }, null],
    ['Din’s Pearl', { symbol: 0x02, savedTables: beaten('gohma') }, 'dragon-roost'],
    ['leaf and boomerang', { items: { 5: BOOMERANG, 6: DEKU_LEAF } }, null],
    ['Farore’s Pearl', { symbol: 0x06, savedTables: beaten('gohma', 'kalleDemos') }, 'forest-haven'],
    ['Nayru’s Pearl', { symbol: 0x07 }, 'jabun'],
    ['bow', { items: { 12: BOW } }, null],
    ['Gohdan beaten', { savedTables: beaten('gohma', 'kalleDemos', 'gohdan') }, 'tower'],
    ['Master Sword', { collect: DRAWN }, 'master-sword'],
    ['Skull Hammer', { items: { 20: SKULL_HAMMER } }, null],
    ['Helmaroc King beaten', { savedTables: beaten('gohma', 'kalleDemos', 'gohdan', 'helmarocKing') }, 'fortress-return'],
    ['Lyric', { tact: REQUIEM | LYRIC }, 'earth-temple'],
    ['Mirror Shield', { collect: MIRROR }, null],
    ['Jalhalla beaten', { savedTables: beaten('gohma', 'kalleDemos', 'gohdan', 'helmarocKing', 'jalhalla') }, null],
    ['Aria', { tact: REQUIEM | LYRIC | ARIA }, 'wind-temple'],
    ['hookshot', { items: { 19: HOOKSHOT } }, null],
    ['Molgera beaten', { savedTables: beaten('gohma', 'kalleDemos', 'gohdan', 'helmarocKing', 'jalhalla', 'molgera') }, null],
    ['sword woken', { collect: WOKEN }, 'triforce-hunt'],
    ['all shards', { triforce: 0xff }, 'triforce-whole'],
    ['Light Arrows', { items: { 12: LIGHT_ARROWS } }, null],
];
const PLAY: readonly (readonly [string, FakeTww, TwwStoryPart | null])[] = STEPS.reduce<(readonly [string, FakeTww, TwwStoryPart | null])[]>((out, [name, add, part]) => {
    const prev = out.at(-1)?.[1] ?? { stayNo: 44 };
    return [...out, [name, { ...prev, ...add, items: { ...prev.items, ...add.items } }, part] as const];
}, []);
const SAVES = PLAY.map(([name, f]) => [name, decode(f)] as const);
const saveAt = (name: string): GameState => {
    const s = SAVES.find(([n]) => n === name)?.[1];
    if (!s) throw new Error(`no save ${name}`);
    return s;
};
/* the title screen: nothing of the save is read */
const UNREAD: GameState = { phase: 'title', provenance: { source: 'ram', asOf: 1 }, locationId: 'title', position: null, objectives: {}, flags: {} };

const reveal = (e: ReferenceEntry, s: GameState) => (e.revealWhen ? evaluate(e.revealWhen, s, createEvaluationContext(cat, s)) : 'met');
const views = (e: ReferenceEntry, s: GameState) => {
    const ctx = createEvaluationContext(cat, s);
    return (['found', 'left', 'all'] as const).map(level =>
        spoilerView(level, { found: referenceFound(e, s, ctx), safe: e.revealWhen ? evaluate(e.revealWhen, s, ctx) : undefined, kind: 'title' }),
    );
};
/** An entry as the app draws it: a row held back is left out at every level. */
const drawnOf = (e: ReferenceEntry, s: GameState): ReferenceEntry => {
    const ctx = createEvaluationContext(cat, s);
    return { ...e, rows: e.rows?.filter(r => !r.revealWhen || evaluate(r.revealWhen, s, ctx) === 'met') };
};
const wordIn = (name: string) => new RegExp(`(?<![\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u', );
const openParts = (s: GameState) => section(TWW_STORY_SECTION_ID).entries.filter(e => reveal(e, s) === 'met').map(e => e.id);

describe('TWW-51: Ref reads like the game’s manual', () => {
    it('TWW-51: the manual follows the quest screen and the secrets, in a manual’s order', () =>
        expect(cat.reference.map(s => s.id)).toEqual(['songs', 'pearls', 'secrets', 'found_items', 'way_on', ...MANUAL_SECTIONS]));

    it('TWW-51: leaves no TODO in any entry', () =>
        expect(manual().flatMap(s => [s.title, s.intro ?? '', ...s.entries.flatMap(texts)]).filter(t => /TODO/.test(t))).toEqual([]));

    it('TWW-51: gives every person a Where line and a one-line summary that doesn’t repeat its title', () => {
        for (const e of section('people').entries) {
            expect(e.rows?.[0]?.label, e.id).toBe('Where');
            expect([e.where, e.notes], e.id).toEqual([undefined, undefined]);
            expect(e.summary, e.id).toMatch(/^[^\n]{1,80}$/);
            /* any three words of the title in a row, or the whole of a shorter one */
            const words = e.title.toLowerCase().split(/[^\p{L}’']+/u).filter(Boolean);
            const run = Math.min(3, words.length);
            for (let i = 0; i + run <= words.length; i++)
                expect(e.summary?.toLowerCase(), e.id).not.toMatch(wordIn(words.slice(i, i + run).join(' ')));
        }
    });

    it('TWW-51: names every How to Play item by the inventory’s own label, ticked by the item', () => {
        for (const id of Object.keys(TWW_ITEM_HOW_TO)) {
            const e = entry('how_to_play', `how_${id}`);
            expect(e.item).toBe(id);
            expect(e.title).toBe(cat.items.find(i => i.id === id)?.label);
        }
    });
});

describe('TWW-52: the story so far opens with the save', () => {
    it('TWW-52: tells the parts in the game’s order', () => {
        expect(TWW_STORY_ORDER).toEqual(PLAY.flatMap(([, , part]) => (part ? [part] : [])));
        expect(section(TWW_STORY_SECTION_ID).entries.map(e => e.id)).toEqual(TWW_STORY_ORDER.map(storyEntryId));
    });

    it.each(PLAY.map(([name], i) => [name, i] as const))('TWW-52: at “%s”, exactly the parts lived so far are open', (name, i) => {
        const lived = PLAY.slice(0, i + 1).flatMap(([, , part]) => (part ? [storyEntryId(part)] : []));
        expect(openParts(saveAt(name))).toEqual(lived);
    });

    it('TWW-52: with the shield in hand, Outset is drawn at every level and the rest is a "?" at level 2, left out at level 1', () => {
        const [first, ...rest] = section(TWW_STORY_SECTION_ID).entries;
        if (!first) throw new Error('no story');
        expect(views(first, saveAt('shield'))).toEqual(['shown', 'shown', 'shown']);
        for (const e of rest) expect(views(e, saveAt('shield')), e.id).toEqual(['withheld', 'masked', 'shown']);
    });

    it('TWW-52: either temple may come first: each song opens its own temple’s part only', () => {
        const helm = PLAY.find(([n]) => n === 'Helmaroc King beaten')?.[1];
        if (!helm) throw new Error('no save');
        const windFirst = decode({ ...helm, tact: REQUIEM | ARIA });
        expect(openParts(windFirst)).toContain(storyEntryId('wind-temple'));
        expect(openParts(windFirst)).not.toContain(storyEntryId('earth-temple'));
    });

    it('TWW-52: holds every part back while the save isn’t read', () => {
        for (const e of section(TWW_STORY_SECTION_ID).entries) expect(reveal(e, UNREAD), e.id).toBe('unknown');
    });

    it.each(PLAY.map(([name], i) => [name, i] as const))('TWW-52: at “%s”, the shipped pack opens the same parts, none unknown', (_, i) => {
        const f = PLAY[i]?.[1];
        if (!f) throw new Error('no save');
        const s = decode(f, TWW_TRACKED);
        const lived = PLAY.slice(0, i + 1).flatMap(([, , part]) => (part ? [storyEntryId(part)] : []));
        expect(openParts(s)).toEqual(lived);
        expect(section(TWW_STORY_SECTION_ID).entries.filter(e => reveal(e, s) === 'unknown').map(e => e.id)).toEqual([]);
    });

    it('TWW-52: every part opens from a group the shipped pack tracks', () => {
        const last = PLAY.at(-2)?.[1];
        if (!last) throw new Error('no save');
        expect(openParts(decode(last, TWW_TRACKED))).toEqual(TWW_STORY_ORDER.map(storyEntryId));
    });
});

describe('TWW-53: characters and enemies are named once met', () => {
    /* the step each is first named at, pinned as literals */
    const FIRST_NAMED: Readonly<Record<string, string>> = {
        person_link: 'waking',
        person_grandma: 'waking',
        person_aryll: 'waking',
        person_tetra: 'the woods',
        person_pirates: 'the woods',
        person_orca: 'waking',
        'person_king-of-red-lions': 'sail',
        person_tingle: 'sail',
        person_medli: 'Din’s Pearl',
        person_komali: 'Din’s Pearl',
        person_valoo: 'Din’s Pearl',
        'person_great-deku-tree': 'Farore’s Pearl',
        person_makar: 'Farore’s Pearl',
        person_jabun: 'Nayru’s Pearl',
        person_ganondorf: 'Helmaroc King beaten',
        'person_princess-zelda': 'Helmaroc King beaten',
        'person_king-of-hyrule': 'Helmaroc King beaten',
        person_laruto: 'Lyric',
        person_fado: 'Aria',
        enemy_bokoblin: 'waking',
        enemy_moblin: 'sail',
        enemy_miniblin: 'sail',
        enemy_rat: 'sail',
        enemy_kargaroc: 'grappling hook',
        enemy_keese: 'grappling hook',
        enemy_chuchu: 'grappling hook',
        enemy_magtail: 'grappling hook',
        'enemy_boko-baba': 'leaf and boomerang',
        enemy_octorok: 'sail',
        enemy_peahat: 'leaf and boomerang',
        enemy_gyorg: 'sail',
        'enemy_big-octo': 'sail',
        enemy_mothula: 'leaf and boomerang',
        enemy_morth: 'leaf and boomerang',
        enemy_dexivine: 'leaf and boomerang',
        enemy_armos: 'bow',
        'enemy_armos-knight': 'bow',
        enemy_beamos: 'bow',
        enemy_bubble: 'bow',
        enemy_wizzrobe: 'bow',
        enemy_darknut: 'bow',
        enemy_floormaster: 'Mirror Shield',
        enemy_poe: 'Mirror Shield',
        enemy_redead: 'Mirror Shield',
        enemy_stalfos: 'Mirror Shield',
        enemy_gohma: 'grappling hook',
        'enemy_kalle-demos': 'leaf and boomerang',
        enemy_gohdan: 'bow',
        'enemy_phantom-ganon': 'Master Sword',
        'enemy_helmaroc-king': 'Skull Hammer',
        enemy_jalhalla: 'Mirror Shield',
        enemy_molgera: 'hookshot',
        'enemy_puppet-ganon': 'Light Arrows',
        enemy_ganondorf: 'Light Arrows',
    };
    const all = [...section('people').entries, ...foes];

    it('TWW-53: lists every person and enemy the text holds', () =>
        expect(all.map(e => e.id).sort()).toEqual(Object.keys(FIRST_NAMED).sort()));

    it.each(Object.entries(FIRST_NAMED))('TWW-53: %s is first named at “%s”', (id, step) => {
        const e = all.find(x => x.id === id);
        if (!e) throw new Error(`no entry ${id}`);
        const i = PLAY.findIndex(([n]) => n === step);
        for (const [later] of PLAY.slice(i)) expect(reveal(e, saveAt(later)), `${id} at ${later}`).toBe('met');
        const before = PLAY[i - 1];
        if (before) expect(reveal(e, saveAt(before[0]))).toBe('unmet');
    });

    /* what the Story and Characters pages say at the default level: a row held back is never drawn */
    const told = (s: GameState): string => {
        const shown = [...section(TWW_STORY_SECTION_ID).entries, ...section('people').entries].filter(e => views(e, s)[1] === 'shown');
        return shown.flatMap(e => texts(drawnOf(e, s))).join('\n');
    };
    it('TWW-53: the opening isn’t told before it happens: no Tetra, pirates or bird as Link wakes, nor Aryll taken before she is', () => {
        expect(told(saveAt('waking'))).toContain('lends him her telescope');
        expect(told(saveAt('waking'))).not.toMatch(/Tetra|pirate|\bbird\b|sister back/i);
        expect(told(saveAt('the woods'))).toContain('Tetra');
        expect(told(saveAt('the woods'))).not.toMatch(/\bbird\b|sister back/i);
        for (const [name] of PLAY.slice(2)) {
            expect(told(saveAt(name)), name).toContain('bring his sister back');
            expect(told(saveAt(name)), name).toContain('thinking she was Tetra');
        }
    });

    it('TWW-53: Puppet Ganon is named in the shipped pack once the Light Arrows are held, and not before', () => {
        const [before, last] = [PLAY.at(-2)?.[1], PLAY.at(-1)?.[1]];
        if (!before || !last) throw new Error('no save');
        expect(reveal(foe('enemy_puppet-ganon'), decode(before, TWW_TRACKED))).toBe('unmet');
        expect(reveal(foe('enemy_puppet-ganon'), decode(last, TWW_TRACKED))).toBe('met');
    });

    it('TWW-53: an item’s How to Play is found once the item is held, and below level 3 left out until then', () => {
        const e = entry('how_to_play', 'how_grappling-hook');
        const found = (s: GameState) => referenceFound(e, s, createEvaluationContext(cat, s));
        expect(found(saveAt('requiem'))).toBe('unmet');
        expect(found(saveAt('grappling hook'))).toBe('met');
        expect(views(e, saveAt('requiem'))[0]).toBe('withheld');
        expect(views(e, saveAt('grappling hook'))).toEqual(['shown', 'shown', 'shown']);
    });

    /* the C-Stick's only gated use, and X's: at the level that shows only what's found */
    it('PAD-03: on the pad, a button tells of no item before it is held', () => {
        const usesOf = (s: GameState, button: string) =>
            (padUses('gamecube', section('how_to_play').entries, e => views(e, s)[0] ?? 'withheld').byButton.get(button) ?? []).map(u => u.text);
        const label = cat.items.find(i => i.id === 'grappling-hook')?.label;
        expect(label).toBeDefined();
        expect(usesOf(saveAt('shield'), 'X')).toContain('Use an item');
        expect(usesOf(saveAt('shield'), 'X')).not.toContain(label);
        expect(usesOf(saveAt('shield'), 'cstick')).toEqual(['Move the camera']);
        expect(usesOf(saveAt('requiem'), 'X')).not.toContain(label);
        expect(usesOf(saveAt('requiem'), 'cstick')).toEqual(['Move the camera', 'Play a song’s notes']);
        expect(usesOf(saveAt('grappling hook'), 'X')).toContain(label);
    });

    it('TWW-53: the Wind Waker’s entry is drawn, not tracked, while the save isn’t read', () => {
        const e = entry('how_to_play', 'how_wind-waker');
        expect(referenceFound(e, UNREAD, createEvaluationContext(cat, UNREAD))).toBe('unknown');
        const s = decode({ stayNo: 44, items: { 1: SAIL, 2: WIND_WAKER }, collect: HERO, tact: REQUIEM }, TWW_TRACKED);
        expect(referenceFound(e, s, createEvaluationContext(cat, s))).toBe('met');
    });
});

describe('TWW-66, TWW-67: the filters on Ref’s Enemies', () => {
    const enemies = { filters: cat.actorNotes?.reference?.filters, entries: foes };
    const choices = (filterId: string) => enemies.filters?.find(f => f.id === filterId)?.choices ?? [];
    const inChoice = (filterId: string, choice: string) => enemies.entries.filter(e => e.filters?.[filterId]?.includes(choice));

    /* the step each place is first offered at, pinned as literals */
    const FIRST_OFFERED: Readonly<Record<string, string>> = {
        'Outset Island': 'waking',
        'The Great Sea': 'sail',
        'Forsaken Fortress': 'sail',
        'Dragon Roost Cavern': 'grappling hook',
        'Forest Haven': 'leaf and boomerang',
        'Forbidden Woods': 'leaf and boomerang',
        'Tower of the Gods': 'bow',
        'Earth Temple': 'Mirror Shield',
        'Wind Temple': 'hookshot',
        'Ganon’s Tower': 'Light Arrows',
    };
    const offered = (s: GameState) =>
        choices('place').filter(c => !c.revealWhen || evaluate(c.revealWhen, s, createEvaluationContext(cat, s)) === 'met');

    it('TWW-66: offers the bosses, then the places in the story’s order', () => {
        expect(enemies.filters?.map(f => [f.label, f.startsOnHere])).toEqual([['Kind', undefined], ['Place', true]]);
        expect(choices('kind').map(c => c.label)).toEqual(['Bosses']);
        expect(choices('place').map(c => c.label)).toEqual(Object.keys(FIRST_OFFERED));
    });

    it('TWW-66: the bosses are the eight with a gate of their own and Ganondorf, and no common enemy', () =>
        expect(inChoice('kind', 'boss').map(e => e.title)).toEqual(
            ['Phantom Ganon', 'Helmaroc King', 'Gohma', 'Kalle Demos', 'Gohdan', 'Jalhalla', 'Molgera', 'Puppet Ganon', 'Ganondorf']));

    it('TWW-66: every enemy is in a place, and in the one its Where line names', () => {
        for (const e of enemies.entries) {
            const places = choices('place').filter(c => e.filters?.place?.includes(c.id));
            expect(places.length, e.id).toBeGreaterThan(0);
            const named = choices('place').filter(c => e.notes?.[0]?.includes(c.label));
            expect(named.length, e.id).toBe(1);
            for (const c of named) expect(places, `${e.id}: ${c.label}`).toContain(c);
        }
    });

    it('TWW-66: every place offered has an enemy in it', () => {
        for (const c of choices('place')) expect(inChoice('place', c.id).length, c.id).toBeGreaterThan(0);
    });

    it.each([
        ['outset', ['Bokoblin', 'Moblin']],
        ['great-sea', ['Bokoblin', 'Octorok', 'Peahat', 'Gyorg', 'Big Octo']],
        ['forsaken-fortress', ['Bokoblin', 'Moblin', 'Miniblin', 'Rat', 'Floormaster', 'Phantom Ganon', 'Helmaroc King']],
        ['dragon-roost-cavern', ['Bokoblin', 'Moblin', 'Rat', 'Keese', 'Kargaroc', 'Magtail', 'ChuChu', 'Gohma']],
        ['forest-haven', ['ChuChu', 'Boko Baba', 'Octorok', 'Peahat']],
        ['forbidden-woods', ['Moblin', 'ChuChu', 'Boko Baba', 'Octorok', 'Peahat', 'Mothula', 'Morth', 'Dexivine', 'Kalle Demos']],
        ['tower-of-the-gods', ['ChuChu', 'Rat', 'Keese', 'Kargaroc', 'Armos', 'Armos Knight', 'Beamos', 'Bubble', 'Wizzrobe', 'Darknut', 'Gohdan']],
        ['earth-temple', ['Moblin', 'ChuChu', 'Keese', 'Bubble', 'Floormaster', 'Poe', 'ReDead', 'Stalfos', 'Jalhalla']],
        ['wind-temple', ['Bokoblin', 'Moblin', 'ChuChu', 'Peahat', 'Dexivine', 'Armos', 'Armos Knight', 'Bubble', 'Wizzrobe', 'Darknut', 'Floormaster', 'Stalfos', 'Molgera']],
        ['ganons-tower', ['Bokoblin', 'Moblin', 'Miniblin', 'Keese', 'ChuChu', 'Bubble', 'Wizzrobe', 'Darknut', 'Poe', 'Stalfos', 'Gohma', 'Kalle Demos', 'Phantom Ganon', 'Jalhalla', 'Molgera', 'Puppet Ganon', 'Ganondorf']],
    ])('TWW-66: who is met in %s', (place, titles) =>
        expect(inChoice('place', place).map(e => e.title).sort()).toEqual([...titles].sort()));

    it('TWW-67: a place stands for the one the game reports there', () => {
        for (const c of choices('place')) if (c.locationId) expect(TWW_PLACES.has(c.locationId), c.id).toBe(true);
        expect(Object.fromEntries(choices('place').map(c => [c.label, c.locationId]))).toEqual({
            'Outset Island': 'outset-island',
            'The Great Sea': undefined,
            'Forsaken Fortress': 'forsaken-fortress-sector',
            'Dragon Roost Cavern': 'dragon-roost-cavern',
            'Forest Haven': 'forest-haven',
            'Forbidden Woods': 'forbidden-woods',
            'Tower of the Gods': 'tower-of-the-gods',
            'Earth Temple': 'earth-temple',
            'Wind Temple': 'wind-temple',
            'Ganon’s Tower': undefined,
        });
    });

    it.each(Object.entries(FIRST_OFFERED))('TWW-67: %s is first offered at “%s”', (label, step) => {
        const first = PLAY.findIndex(([n]) => n === step);
        SAVES.forEach(([name, s], i) => expect(offered(s).some(c => c.label === label), name).toBe(i >= first));
    });

    it.each(SAVES.map(([name, s]) => [name, s] as const))('TWW-67: at “%s”, each place offered has an enemy already named', (_, s) => {
        for (const c of offered(s)) expect(inChoice('place', c.id).filter(e => reveal(e, s) === 'met').length, c.id).toBeGreaterThan(0);
    });
});

describe('TWW-54: no entry tells what the save hasn’t reached', () => {
    /* the twists: the names and words the part past the Helmaroc King first tells */
    const TWISTS: readonly RegExp[] = [/Hyrule/, /Zelda/, /Ganon/, /\bsages?\b/i, /Triforce/];
    const TWIST_GATE = entry(TWW_STORY_SECTION_ID, storyEntryId('fortress-return'));
    /* a gated entry's own name: its title before any description ("Jabun" of "Jabun, the water
     * spirit"), less "The" and a rank ("Prince Komali" is Komali) */
    const nameOf = (e: ReferenceEntry) => (e.title.split(',')[0] ?? e.title).trim().replace(/^The /, '').replace(/^Prince /, '');
    const gated = [...section('people').entries, ...foes].filter(e => e.revealWhen !== undefined);
    const shownAt = (s: GameState) => [...manual().flatMap(sec => sec.entries), ...foes].filter(e => reveal(e, s) === 'met');

    it('TWW-54: the names checked include the late ones', () =>
        expect(gated.map(nameOf)).toEqual(expect.arrayContaining(['Komali', 'Great Deku Tree', 'King of Red Lions', 'Laruto', 'Molgera', 'Jabun'])));

    it.each(SAVES.map(([name, s]) => [name, s] as const))('TWW-54: at “%s”, no entry shown names anyone not yet met', (_, s) => {
        /* a met name may hold a twist's word (Phantom Ganon): it is told, so it doesn't count */
        const met = gated.filter(e => reveal(e, s) === 'met').map(nameOf);
        /* Ganondorf is among the characters long before he is fought */
        const unmet = gated.filter(e => reveal(e, s) !== 'met').map(nameOf).filter(n => !met.includes(n));
        const twistsHidden = reveal(TWIST_GATE, s) !== 'met';
        for (const e of shownAt(s))
            for (const t of texts(drawnOf(e, s))) {
                for (const n of unmet) expect(t, `${e.id} names ${n}`).not.toMatch(wordIn(n));
                const told = met.reduce((rest, n) => rest.replace(new RegExp(wordIn(n).source, 'gu'), ''), t);
                if (twistsHidden) for (const r of TWISTS) expect(told, `${e.id} tells ${String(r)}`).not.toMatch(r);
            }
    });

    it('TWW-54: the section intros name no gated name and no twist', () => {
        for (const s of manual())
            for (const t of [s.title, s.intro ?? '']) {
                for (const n of gated.map(nameOf)) expect(t, s.id).not.toMatch(wordIn(n));
                for (const r of TWISTS) expect(t, s.id).not.toMatch(r);
            }
    });

    it('TWW-54: the twist list catches the twists', () => {
        expect(TWISTS.filter(r => r.test('Tetra is Princess Zelda, heir to Hyrule.')).length).toBe(2);
        expect(TWISTS.some(r => r.test('Laruto was the Earth sage'))).toBe(true);
        expect(TWISTS.some(r => r.test('the evil king Ganon'))).toBe(true);
        expect(TWISTS.some(r => r.test('the Tower of Ganon’s'))).toBe(true);
    });

    it('TWW-54: the pack draws no gated name in always-drawn text', () => expect(spoilerProblems(cat)).toEqual([]));

    it('TWW-54: TWW-48’s always-shown Ref text is still the quest screen and the secrets alone', () =>
        expect(REFERENCE.map(s => s.id)).toEqual(['songs', 'pearls', 'secrets']));
});
