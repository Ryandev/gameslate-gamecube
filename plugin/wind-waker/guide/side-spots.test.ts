import { createEvaluationContext, evaluate, findRowPin, getMissionReach, getMissionStatus, namesMatcher, spoilerView, unseenNames, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS } from '../evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from '../fixtures/fake-tww.js';
import { twwPack } from '../pack.js';
import { TWW_PLACES } from '../places.js';
import { TWW_BOSS_TABLES } from '../save-flags.js';
import { readTwwRaw, twwState } from '../source.js';
import { SIDE_SPOTS } from './side-spots.js';
import { STEP_SPOTS } from './step-spots.js';
import { walkthrough } from './walkthrough.js';

/* TWW-81: each side quest's Show on map, on saves decoded from hand-made memory. */

const cat = twwPack.catalogue;
const side = cat.missions.filter(m => m.group === 'side');
const decode = (f: FakeTww): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 11, ...f })), TWW_ALL_GROUPS);
    if (!raw) throw new Error('no read');
    return twwState(raw, 0, TWW_ALL_GROUPS);
};
/** Whether the core draws a title at the level the app starts at, or leaves a "?": one that has the name of anything
 * unseen is a "?", whatever its own gate, and no area has been visited. */
function isNamed(title: string, found: 'met' | 'unmet', gate: Condition | undefined, s: GameState): boolean {
    const ctx = createEvaluationContext(cat, s);
    const unvisitedAreas = [...TWW_PLACES.values()].map(p => p.name);
    const names = namesMatcher(unseenNames({ catalogue: cat, state: s, ctx, level: 'left', isRevealed: () => false, unvisitedAreas }));
    return spoilerView('left', { found, kind: 'title', namesUnseen: names(title), ...(gate ? { safe: evaluate(gate, s, ctx) } : {}) }) === 'shown';
}
/** Where a quest's button goes, as the core finds it; undefined for no button: a quest not named yet is a "?" row,
 * which has none. */
function goesTo(id: string, s: GameState): string | undefined {
    const m = side.find(x => x.id === id);
    if (!m) throw new Error(`no side quest ${id}`);
    const ctx = createEvaluationContext(cat, s);
    if (getMissionStatus(m, s, ctx) !== 'active') return undefined;
    if (!isNamed(m.title, getMissionReach(m, s, ctx) === 'reached' ? 'met' : 'unmet', m.revealWhen, s)) return undefined;
    const pin = findRowPin(m.pins ?? [], s, ctx);
    if (!pin) return undefined;
    const spot = pin.pinId.slice('spot_'.length);
    /* the Map's pin says what it is there too */
    const { label, gate } = pinOf(spot);
    expect(isNamed(label, 'unmet', gate, s), label).toBe(true);
    return `${pin.locationId}/${spot}`;
}

/** What a spot's pin is called, and when: a side quest's own, or its step's (step-pins.ts). */
function pinOf(spot: string): { label: string; gate: Condition | undefined } {
    const own = SIDE_SPOTS.get(spot);
    if (own) return { label: own.label, gate: own.revealWhen };
    const [found] = walkthrough.chapters.flatMap(c => c.steps.flatMap(s => (s.id === spot ? [{ c, s }] : [])));
    if (!found) throw new Error(`no spot ${spot}`);
    const gates = [found.c.revealWhen, found.s.revealWhen].flatMap(g => g ?? []);
    return { label: found.s.title, gate: gates.length > 0 ? { all: gates } : undefined };
}

const SAIL = 0x78;
const [BATON, BOW, MAGIC_BOW, PICTO, DELUXE, TUNER, BAG] = [0x22, 0x27, 0x35, 0x23, 0x26, 0x21, 0x30];
const [BALLAD, PASSING] = [0x02, 0x20];
const [TOWN, SEA, EXOTIC] = [0x8c, 0x8d, 0x8e];
/* one found, so many in the bag: a slot empties with its last */
const pendants = (n: number): FakeTww => ({ spoilsGot: 0x80, beast: [n > 0 ? 0x1f : 0xff], beastNum: [0, 0, 0, 0, 0, 0, 0, n] });
const FREED = { savedTables: { [TWW_BOSS_TABLES.helmarocKing]: { dungeonItem: 0x08 } } };

describe('TWW-81: every side quest shows where to go now', () => {
    it.each<[string, string, FakeTww, string | undefined]>([
        ['fire-and-ice-arrows', 'no bow yet', {}, undefined],
        ['fire-and-ice-arrows', 'the bow', { items: { 12: BOW } }, 'the-great-sea/ballad_of_gales'],
        ['fire-and-ice-arrows', 'the bow and the song, his sister not freed', { items: { 12: BOW }, tact: BALLAD }, undefined],
        ['fire-and-ice-arrows', 'his sister freed without the song', { items: { 12: BOW }, ...FREED }, 'the-great-sea/ballad_of_gales'],
        ['fire-and-ice-arrows', 'all three', { items: { 12: BOW }, tact: BALLAD, ...FREED }, 'mother-and-child-isles/fire_and_ice_arrows'],
        ['fire-and-ice-arrows', 'done', { items: { 12: MAGIC_BOW }, tact: BALLAD, ...FREED }, undefined],
        ['song-of-passing', 'the baton', { items: { 2: BATON } }, 'windfall-island/tott'],
        ['song-of-passing', 'done', { items: { 2: BATON }, tact: PASSING }, undefined],
        ['tingle-tuner', 'a new file', {}, undefined],
        ['tingle-tuner', 'the sail', { items: { 1: SAIL } }, 'windfall-island/jail'],
        ['tingle-tuner', 'done', { items: { 7: TUNER } }, undefined],
        ['deluxe-picto-box', 'the sail and no box', { items: { 1: SAIL } }, 'windfall-island/jail'],
        ['deluxe-picto-box', 'the box', { items: { 8: PICTO } }, 'windfall-island/lenzo'],
        ['deluxe-picto-box', 'done', { items: { 8: DELUXE } }, undefined],
        ['magic-armor', 'no bag', {}, undefined],
        ['magic-armor', 'the bag', { items: { 18: BAG } }, 'windfall-island/zunari'],
        ['magic-armor', 'the first flower', { items: { 18: BAG }, reserve: [TOWN], deliveriesGot: 0x1 }, 'bomb-island/trader_bomb'],
        ['magic-armor', 'the second flower', { items: { 18: BAG }, reserve: [SEA], deliveriesGot: 0x3 }, 'greatfish-isle/trader_greatfish'],
        ['magic-armor', 'both, bought again', { items: { 18: BAG }, reserve: [TOWN, SEA], deliveriesGot: 0x3 }, 'greatfish-isle/trader_greatfish'],
        ['magic-armor', 'three goods', { items: { 18: BAG }, reserve: [EXOTIC], deliveriesGot: 0x7 }, 'windfall-island/zunari'],
        ['magic-armor', 'three goods, a flower in hand', { items: { 18: BAG }, reserve: [TOWN], deliveriesGot: 0x803 }, 'windfall-island/zunari'],
        ['heros-charm', 'no pendant', {}, undefined],
        ['heros-charm', 'the first pendant', pendants(1), 'windfall-island/school'],
        ['heros-charm', 'the first given and none left', { ...pendants(0), event: { 0xc0: 1 } }, undefined],
        ['heros-charm', 'the first given and 19 more', { ...pendants(19), event: { 0xc0: 1 } }, undefined],
        ['heros-charm', 'the first given and 20 more', { ...pendants(20), event: { 0xc0: 1 } }, 'windfall-island/school'],
        ['heros-charm', 'the deed and one more', { ...pendants(1), event: { 0xc0: 21 }, deliveriesGot: 0x10000 }, 'windfall-island/school'],
        ['heros-charm', 'the deed and none left', { ...pendants(0), event: { 0xc0: 21 }, deliveriesGot: 0x10000 }, undefined],
    ])('TWW-81: %s, with %s', (id, _, save, to) => expect(goesTo(id, decode(save))).toBe(to));

    it('TWW-81: every one has a button at some point, and none before the save is read', () => {
        const title: GameState = { phase: 'title', provenance: { source: 'ram', asOf: 1 }, locationId: 'menus', position: null, objectives: {}, flags: {} };
        for (const m of side) {
            expect(m.pins?.length, m.id).toBeGreaterThan(0);
            expect(goesTo(m.id, title), m.id).toBeUndefined();
        }
    });

    it('TWW-81: the school’s quest keeps its name once the last pendant is given', () => {
        const charm = side.find(m => m.id === 'heros-charm');
        expect(charm && isNamed(charm.title, 'unmet', charm.revealWhen, decode({ ...pendants(0), event: { 0xc0: 1 } }))).toBe(true);
    });

    /* at "Everything" the row is drawn from the start, so the button's own rule has to wait */
    it.each(['song-of-passing', 'tingle-tuner', 'deluxe-picto-box'])('TWW-81: %s has no button on a new file, whatever the spoiler level', id => {
        const s = decode({});
        expect(findRowPin(side.find(m => m.id === id)?.pins ?? [], s, createEvaluationContext(cat, s))).toBeNull();
    });

    it('TWW-81: the steps say one pendant, then twenty at once, and after the pictures a firefly', () => {
        const steps = (id: string, f: FakeTww) => {
            const s = decode(f);
            return (side.find(m => m.id === id)?.steps ?? []).filter(x => x.done && evaluate(x.done, s, createEvaluationContext(cat, s)) === 'met').map(x => x.id);
        };
        expect(steps('heros-charm', { ...pendants(20), event: { 0xc0: 1 } })).toEqual(['first-pendant']);
        expect(steps('heros-charm', { event: { 0xc0: 21 }, deliveriesGot: 0x10000 })).toEqual(['first-pendant', 'cabana-deed']);
        expect(steps('deluxe-picto-box', { items: { 8: PICTO }, event: { 0xc4: 5 } })).toEqual(['picto-box']);
        expect(steps('deluxe-picto-box', { items: { 8: PICTO }, event: { 0xc4: 6 } })).toEqual(['picto-box', 'pictures']);
        expect(steps('deluxe-picto-box', { items: { 8: DELUXE } })).toEqual(['picto-box', 'pictures', 'firefly']);
    });

    /* the Map prints the pin's own name on the way there */
    it('TWW-81: a pin says nothing its quest’s own row doesn’t', () => {
        const plain = (t: string) => (t.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) ?? []).map(w => w.replace(/s$/, ''));
        for (const m of side) {
            const said = new Set(plain([m.title, m.location, m.detail, ...(m.steps ?? []).map(s => s.label)].join(' ')));
            for (const p of m.pins ?? []) {
                const label = SIDE_SPOTS.get(p.pinId.slice('spot_'.length))?.label;
                if (label === undefined) continue;
                expect(plain(label).filter(w => !['the', 'of', 'on', 'house'].includes(w) && !said.has(w)), `${m.id}: ${label}`).toEqual([]);
            }
        }
    });

    it('TWW-81: a spot whose name is held back shows it with its quest, never before', () => {
        for (const m of side) for (const p of m.pins ?? []) {
            const spot = SIDE_SPOTS.get(p.pinId.slice('spot_'.length));
            if (spot) expect(spot.revealWhen, `${m.id}: ${p.pinId}`).toEqual(m.revealWhen);
        }
    });

    it('TWW-81: a pin of the story’s is sent to only once its step is named', () => {
        const gates = new Map(walkthrough.chapters.flatMap(c => c.steps.map(s => [s.id, [c.revealWhen, s.revealWhen]] as const)));
        const s = decode({ items: { 12: BOW } });
        const after = decode({ items: { 12: BOW }, tact: BALLAD, ...FREED });
        for (const [id, state] of [['ballad_of_gales', s], ['fire_and_ice_arrows', after]] as const) {
            expect(STEP_SPOTS.has(id)).toBe(true);
            for (const g of gates.get(id) ?? []) if (g) expect(evaluate(g, state, createEvaluationContext(cat, state)), id).toBe('met');
        }
    });
});
