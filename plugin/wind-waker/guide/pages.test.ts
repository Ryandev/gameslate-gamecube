import {
    createEvaluationContext,
    evaluate,
    listedManualSections,
    manualProblems,
    manualReachProblems,
    manualSectionRevealed,
    padUses,
    referenceNow,
    namesMatcher,
    referenceFound,
    slotItemIds,
    spoilerView,
    unseenNames,
    type GameState,
    type ReferenceEntry,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS } from '../evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from '../fixtures/fake-tww.js';
import { twwPack } from '../pack.js';
import { readTwwRaw, twwState } from '../source.js';
import { ITEM_GUIDE } from './item-guide.js';

/* TWW-74 to TWW-76: Ref page by page, on saves decoded from hand-made memory. */

const cat = twwPack.catalogue;
const decode = (f: FakeTww): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1(f)), TWW_ALL_GROUPS);
    if (!raw) throw new Error('no read');
    return twwState(raw, 0, TWW_ALL_GROUPS);
};
/* on Outset (stage 44) with nothing, and well into the voyage */
const NEW_FILE = decode({ stayNo: 44 });
const VOYAGE = decode({ stayNo: 44, items: { 0: 0x20, 1: 0x78, 2: 0x22, 3: 0x25, 12: 0x35, 14: 0x50 }, collect: [0x03, 0x03, 0, 0, 0], symbol: 0x07 });
const UNREAD: GameState = { phase: 'title', provenance: { source: 'ram', asOf: 1 }, locationId: 'title', position: null, objectives: {}, flags: {} };

const ctx = (s: GameState) => createEvaluationContext(cat, s);
const section = (id: string) => {
    const s = cat.reference.find(x => x.id === id);
    if (!s) throw new Error(`no Ref section ${id}`);
    return s;
};
const pages = (s: GameState, showsAll = false): string[] =>
    listedManualSections(cat.manual, cat.reference, {
        shown: e => !e.when || evaluate(e.when, s, ctx(s)) !== 'unmet',
        actorCount: 1,
        whenHolds: w => !w || evaluate(w, s, ctx(s)) !== 'unmet',
    })
        .filter(p => manualSectionRevealed(p, { result: p.revealWhen ? evaluate(p.revealWhen, s, ctx(s)) : 'met', showsAll }))
        .map(p => p.title);

const PAGES = ['Story', 'Characters', 'Controls', 'Songs', 'Items', 'Quest status', 'Enemies', 'The way on', 'Secrets'];

describe('TWW-74: Ref is the game’s manual, page by page', () => {
    it('TWW-74: every section is on a page, and every page has what its kind needs', () => {
        expect(manualProblems(cat)).toEqual([]);
        expect(manualReachProblems(cat)).toEqual([]);
    });

    it('TWW-74: is under a tab called Manual, with Ocarina of Time’s page names in its order', () => {
        expect(twwPack.theme?.tabTitles?.reference).toBe('Manual');
        expect(pages(VOYAGE)).toEqual(PAGES);
        expect(pages(UNREAD, true)).toEqual(PAGES);
    });

    it('TWW-78: Enemies is a list of pictures, the boxes the page opens as', () => {
        const page = cat.manual?.sections.find(p => p.id === 'enemies');
        expect(page).toMatchObject({ kind: 'bestiary', ref: cat.actorNotes?.reference?.id });
        expect(cat.reference.map(s => s.id)).not.toContain('enemies');
        /* nobody is met at the title, so there is no page of them; Outset has the first */
        const title: GameState = { ...VOYAGE, phase: 'title', locationId: 'menus' };
        expect(page?.revealWhen && [title, NEW_FILE].map(s => evaluate(page.revealWhen ?? { all: [] }, s, ctx(s)))).toEqual(['unmet', 'met']);
    });

    it('TWW-74: a page of nothing but names waits for the first, on a new file and at the title', () => {
        const early = PAGES.filter(p => !['Songs', 'Items', 'Quest status'].includes(p));
        expect(pages(NEW_FILE)).toEqual(early);
        expect(pages(UNREAD)).toEqual(early);
    });

    /* the app keeps back a title that has the name of anything unseen: an item not held, or a quest or entry ahead */
    it.each([
        ['the sail', { items: { 1: 0x78 } }, ['Quest status']],
        ['the baton', { items: { 1: 0x78, 2: 0x22 } }, ['Songs', 'Quest status']],
        ['Din’s Pearl', { items: { 1: 0x78, 2: 0x22 }, symbol: 0x02 }, ['Songs', 'Quest status']],
    ] satisfies [string, FakeTww, string[]][])('TWW-74: with %s, the pages of names that open have one to show', (_, f, open) => {
        const s = decode({ stayNo: 44, ...f });
        expect(pages(s)).toEqual(expect.arrayContaining(open));
        for (const level of ['found', 'left'] as const) {
            const names = namesMatcher(unseenNames({ catalogue: cat, state: s, ctx: ctx(s), level, isRevealed: () => false, unvisitedAreas: [] }));
            const shown = (e: ReferenceEntry) =>
                spoilerView(level, { found: referenceFound(e, s, ctx(s)), kind: 'title', namesUnseen: names(e.title), ...(e.revealWhen ? { safe: evaluate(e.revealWhen, s, ctx(s)) } : {}) }) === 'shown';
            for (const title of open) {
                const page = cat.manual?.sections.find(p => p.title === title);
                const named = section(page && 'ref' in page && page.ref ? page.ref : title).entries.filter(e => e.revealWhen && evaluate(e.revealWhen, s, ctx(s)) === 'met');
                expect(named.length, title).toBeGreaterThan(0);
                expect(named.filter(e => !shown(e)).map(e => e.title), `${title}, ${level}`).toEqual([]);
            }
        }
    });

    it('TWW-74: every page but Story opens with a line on what it holds', () => {
        const refs = (cat.manual?.sections ?? []).flatMap(s => ('ref' in s && s.kind !== 'story' ? [s.ref] : []));
        expect(refs.length).toBeGreaterThan(7);
        const enemies = cat.actorNotes?.reference;
        expect(refs.filter(id => !(id === enemies?.id ? enemies : section(id)).intro)).toEqual([]);
    });
});

describe('TWW-75: Items has what has been found', () => {
    const listed = (s: GameState) => referenceNow(cat.reference, s, ctx(s)).find(r => r.id === 'found_items')?.entries.map(e => e.title) ?? [];

    it('TWW-75: nothing before the first thing, then just what is held or was before an upgrade', () => {
        expect(listed(NEW_FILE)).toEqual([]);
        expect(listed(VOYAGE)).toEqual([
            'Telescope', 'Sail', 'Wind Waker', 'Grappling Hook', 'Hero’s Bow', 'Fire and Ice Arrows', 'Bottle',
            'Hero’s Sword', 'Master Sword', 'Hero’s Shield', 'Mirror Shield',
        ]);
    });

    it('TWW-75: has every item of the inventory but the shards, a bottle once, in the slot’s own words', () => {
        const found = section('found_items').entries;
        const shown = ITEM_GUIDE.filter(e => !/^(bottle-\d|triforce-shard-)/.test(e.id));
        expect(found.map(e => e.id)).toEqual(shown.map(e => `found_${e.id}`));
        expect(found.map(e => [e.summary, e.where])).toEqual(shown.map(e => [e.summary, e.where]));
    });
});

/* what the item screen and the equipment hold: the bags' own things are no way past anything */
const TWW_SLOT_AND_WORN = cat.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' && ['items', 'equipment'].includes(l.id) ? l.slots.flatMap(slotItemIds) : []));

describe('TWW-76: The way on', () => {
    const cards = section('way_on').entries;
    const texts = (e: ReferenceEntry) => [e.title, e.summary ?? '', e.needsText ?? '', ...(e.notes ?? [])];

    it('TWW-76: a card names no item on what is drawn before the item is held', () => {
        const labels = [...TWW_SLOT_AND_WORN].flatMap(id => cat.items.find(i => i.id === id)?.label ?? []);
        for (const e of cards) {
            for (const t of texts(e)) for (const l of labels) expect(t, `${e.id}: ${l}`).not.toContain(l);
            for (const r of e.rows ?? []) expect(evaluate(r.revealWhen ?? { any: [] }, NEW_FILE, ctx(NEW_FILE)), `${e.id}: ${r.label}`).toBe('unmet');
        }
    });

    it.each([
        ['gate_posts', { items: { 3: 0x25 } }],
        ['gate_crystals', { items: { 5: 0x2d } }],
        ['gate_crystals', { items: { 12: 0x27 } }],
        ['gate_stakes', { items: { 20: 0x33 } }],
        ['gate_hook', { items: { 19: 0x2f } }],
        ['gate_light', { collect: [0, 0x03, 0, 0, 0] }],
        ['gate_stone_heads', { collect: [0, 0, 0x01, 0, 0] }],
    ] satisfies [string, FakeTww][])('TWW-76: %s is open with its item, and shut without', (id, f) => {
        const done = cards.find(e => e.id === id)?.done;
        if (!done) throw new Error(`nothing opens ${id}`);
        expect(evaluate(done, decode({ stayNo: 44, ...f }))).toBe('met');
        expect(evaluate(done, NEW_FILE)).toBe('unmet');
    });

    it.each(['gate_wide_gaps', 'gate_pinwheels', 'gate_ice'])('TWW-76: %s takes a magic meter too', id => {
        const done = cards.find(e => e.id === id)?.done;
        if (!done) throw new Error(`nothing opens ${id}`);
        const items = { 6: 0x34, 12: 0x35 };
        expect(evaluate(done, decode({ stayNo: 44, items, maxMagic: 0 }))).toBe('unmet');
        expect(evaluate(done, decode({ stayNo: 44, items, maxMagic: 16 }))).toBe('met');
    });

    it('TWW-76: what gets him past is named only once it is held', () => {
        const rows = section('way_on').entries.flatMap(e => e.rows ?? []);
        expect(rows.length).toBeGreaterThan(10);
        for (const r of rows) {
            const id = cat.items.find(i => i.label === r.label)?.id ?? '';
            const reads = [[], [id]].map(inventory => evaluate(r.revealWhen ?? { all: [] }, { ...NEW_FILE, inventory }, ctx(NEW_FILE)));
            expect(reads, r.label).toEqual(['unmet', 'met']);
        }
    });

    it('TWW-76: a door never says it is open: a room or a key decides it', () =>
        expect(cards.filter(e => !e.done).map(e => e.id)).toEqual(['gate_barred_doors', 'gate_locked_doors']));
});

/*
 * What each row says a button does, and the game's own function that does it (zeldaret/tww, d_a_player_*): facts read
 * there, none of its words.
 */
const DONE_BY: Readonly<Record<string, string>> = {
    'how_moves/Roll': 'checkNextActionFromButton: dActStts_ATTACK_e to procFrontRoll',
    'how_moves/Jump attack': 'checkNextActionFromButton: 0x43 to procJumpCut',
    'how_moves/Back-flip': 'checkNextActionFromButton: dActStts_JUMP_e backward to procBackJump',
    'how_moves/Side-hop': 'checkNextActionFromButton: dActStts_JUMP_e left or right to procSideStep',
    'how_moves/Parry': 'changeSpecialBattle: dActStts_PARRY_e to procBtJump, procBtRoll, procBtVerticalJump',
    'how_moves/Spin attack': 'checkNextActionFromButton: procCutTurnCharge',
    'how_moves/Quick spin': 'checkNextActionFromButton: swordTrigger after a full turn of the stick to procCutTurn',
    'how_moves/Put your sword away': 'setDoStatusBasic: dActStts_PUT_AWAY_e',
    'how_moves/Crouch and crawl': 'checkNextActionFromButton: dActStts_CROUCH_e to procCrouch, then procCrawlStart',
    'how_moves/Sidle along a wall': 'setDoStatus: dActStts_SIDLE_e to procWHideReady',
    'how_moves/Climb up': 'setDoStatus: dActStts_CLIMB_e to procHangWallCatch or procVerticalJump',
    'how_moves/Drop down': 'd_a_player_hang, ladder and climb: dActStts_LET_GO_e',
};

describe('TWW-77: Controls has the moves, each one the game’s own', () => {
    const howTo = section('how_to_play');
    it('TWW-77: names the function for each move, and no move has gone', () =>
        expect(howTo.entries.filter(e => e.id === 'how_moves').flatMap(e => (e.rows ?? []).map(r => `${e.id}/${r.label}`))).toEqual(Object.keys(DONE_BY)));

    it('TWW-77: says something of every button of the GameCube pad', () =>
        expect([...padUses('gamecube', howTo.entries, () => 'shown').byButton.keys()].sort()).toEqual(['A', 'B', 'L', 'R', 'X', 'Y', 'Z', 'cstick', 'dpad', 'start', 'stick'].sort()));
});
