import { createEvaluationContext, evaluate, findRowPin, getMissionReach, getMissionStatus, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS } from '../evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from '../fixtures/fake-tww.js';
import { twwPack } from '../pack.js';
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
/** Where a quest's button goes at the level the app starts at, as the core finds it; undefined for no button: a quest
 * not named yet is a "?" row, which has none. */
function goesTo(id: string, s: GameState): string | undefined {
    const m = side.find(x => x.id === id);
    if (!m) throw new Error(`no side quest ${id}`);
    const ctx = createEvaluationContext(cat, s);
    if (getMissionStatus(m, s, ctx) !== 'active') return undefined;
    if (getMissionReach(m, s, ctx) !== 'reached' && !(m.revealWhen && evaluate(m.revealWhen, s, ctx) === 'met')) return undefined;
    const pin = findRowPin(m.pins ?? [], s, ctx);
    return pin ? `${pin.locationId}/${pin.pinId.slice('spot_'.length)}` : undefined;
}

const SAIL = 0x78;
const [BATON, BOW, MAGIC_BOW, PICTO, DELUXE, TUNER, BAG] = [0x22, 0x27, 0x35, 0x23, 0x26, 0x21, 0x30];
const [BALLAD, PASSING] = [0x02, 0x20];
const [TOWN, SEA, EXOTIC] = [0x8c, 0x8d, 0x8e];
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
        ['heros-charm', 'a slot of none', { beast: [0x1f], beastNum: [0, 0, 0, 0, 0, 0, 0, 0] }, undefined],
        ['heros-charm', 'a pendant', { beast: [0x1f], beastNum: [0, 0, 0, 0, 0, 0, 0, 1] }, 'windfall-island/school'],
        ['heros-charm', 'the deed and more pendants', { beast: [0x1f], beastNum: [0, 0, 0, 0, 0, 0, 0, 1], deliveriesGot: 0x10000 }, 'windfall-island/school'],
        ['heros-charm', 'the deed and none left', { beast: [0x1f], beastNum: [0, 0, 0, 0, 0, 0, 0, 0], deliveriesGot: 0x10000 }, undefined],
    ])('TWW-81: %s, with %s', (id, _, save, to) => expect(goesTo(id, decode(save))).toBe(to));

    it('TWW-81: every one has a button at some point, and none before the save is read', () => {
        const title: GameState = { phase: 'title', provenance: { source: 'ram', asOf: 1 }, locationId: 'menus', position: null, objectives: {}, flags: {} };
        for (const m of side) {
            expect(m.pins?.length, m.id).toBeGreaterThan(0);
            expect(goesTo(m.id, title), m.id).toBeUndefined();
        }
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
