import { createEvaluationContext, evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { TWW_ALL_GROUPS, TWW_TRACKED, type TwwEvidenceGroup } from './evidence.js';
import { spoilGotBy } from './bags.js';
import { deliveryHandedOver, eventBit, EVENT_BYTES, LENZO_PICTURES_DONE, letterRead, PENDANT_GIVEN, STORY_EVENTS } from './events.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { GREAT_FAIRY_EVENTS } from './great-fairies.js';
import { HEART_PIECE_SLOTS } from './heart-pieces.js';
import { catalogue } from './pack.js';
import { readTwwRaw, twwState } from './source.js';

const decode = (f: FakeTww, tracked: ReadonlySet<TwwEvidenceGroup> = TWW_TRACKED): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 11, ...f })), tracked);
    if (!raw) throw new Error('no read');
    return twwState(raw, 1, tracked);
};
const read = (c: Parameters<typeof evaluate>[0], s: GameState) => evaluate(c, s, createEvaluationContext(catalogue, s));

describe('the save’s events (TWW-55)', () => {
    it('TWW-55: an event reads from its own byte and mask, whatever the other bits and bytes hold', () => {
        const others = Object.fromEntries(Array.from({ length: 256 }, (_, i) => [i, 0xff]));
        expect(read(eventBit(0x1b20), decode({ event: { 0x1b: 0x20 } }))).toBe('met');
        expect(read(eventBit(0x1b20), decode({ event: { ...others, 0x1b: 0xff & ~0x20 } }))).toBe('unmet');
    });

    it.each([
        [0, 'not sent', 'unmet'],
        [1, 'sent', 'unmet'],
        [2, 'waiting at the postbox', 'unmet'],
        [3, 'read', 'met'],
    ])('TWW-55: a letter whose register is %i (%s) reads %s', (value, _, expected) =>
        expect(read(letterRead(0xac), decode({ event: { 0xac: 0xfc | value } }))).toBe(expected));

    it.each<[string, FakeTww, string]>([
        ['never received', { deliveriesGot: ~(1 << 15) >>> 0 }, 'unmet'],
        ['in the bag', { deliveriesGot: 1 << 15, reserve: [0xff, 0x9b] }, 'unmet'],
        ['handed over', { deliveriesGot: 1 << 15, reserve: [0x98] }, 'met'],
    ])('TWW-55: a delivery %s', (_, f, expected) => expect(read(deliveryHandedOver(0xf, 'moblins-letter'), decode(f))).toBe(expected));

    it('TWW-55: with the group off nothing of it streams, so its conditions read unknown, never false', () => {
        const without = new Set([...TWW_ALL_GROUPS].filter(g => g !== 'events'));
        const state = decode({ event: { 0x1b: 0xff }, deliveriesGot: 0xffffffff }, without);
        expect(state.flagSets).toHaveProperty('tbox');
        for (const c of [eventBit(0x1b20), letterRead(0xac), deliveryHandedOver(0xf, 'moblins-letter'), spoilGotBy('joy-pendant')]) expect(read(c, state)).toBe('unknown');
    });

    it('TWW-55: the deliveries’ word streams low byte first, so delivery i is bit i', () =>
        expect(decode({ deliveriesGot: 0x04030201 }).flagSets?.['deliveries']).toEqual([1, 2, 3, 4]));

    it.each([
        [0, 'unmet'],
        [1, 'met'],
        [0x40, 'met'],
        [99, 'met'],
    ])('TWW-81: %i Joy Pendants given to Mrs. Marie: one has been, %s', (given, expected) => expect(read(PENDANT_GIVEN, decode({ event: { 0xc0: given, 0xbf: 0xff, 0xc1: 0xff } }))).toBe(expected));

    it.each([0, 1, 2, 3, 4, 5, 6])('TWW-81: Lenzo has his three pictures at 6 of his count alone (%i)', count =>
        expect(read(LENZO_PICTURES_DONE, decode({ event: { 0xc4: 0xf8 | count } }))).toBe(count === 6 ? 'met' : 'unmet'));

    it('TWW-81: a spoil ever got reads from its own bit, with none in the bag', () => {
        expect(read(spoilGotBy('joy-pendant'), decode({ spoilsGot: 0x80 }))).toBe('met');
        expect(read(spoilGotBy('joy-pendant'), decode({ spoilsGot: 0x7f, deliveriesGot: 0xffffffff }))).toBe('unmet');
        expect(read(spoilGotBy('skull-necklace'), decode({ spoilsGot: 0x01 }))).toBe('met');
    });

    it('TWW-55: streams the bytes a piece, a fairy, a scene of the story or a side quest reads, and no more', () => {
        const pieces = [...HEART_PIECE_SLOTS.values()].flatMap(s => (s.kind === 'event' ? [s.no >> 8] : s.kind === 'letter' ? [s.byte] : []));
        const fairies = [...GREAT_FAIRY_EVENTS.values()].map(no => no >> 8);
        expect([...EVENT_BYTES].sort()).toEqual([...new Set([...pieces, ...fairies, ...Object.values(STORY_EVENTS).map(no => no >> 8), 0xc0, 0xc4])].sort());
    });

    /* a built map's pins hold a byte's place: a new byte goes at the end of this list too */
    it('TWW-55: each streamed byte keeps its place', () =>
        expect(EVENT_BYTES).toEqual([
            0x0f, 0x10, 0x13, 0x1b, 0x20, 0x22, 0x25, 0x2b, 0x2e, 0x3e, 0x30, 0x31, 0xac, 0xae, 0xb5, 0x0e, 0x14, 0x1e, 0x21, 0x16, 0x2c, 0x32, 0x40, 0x3f, 0x0c, 0xc0, 0xc4, 0x0a, 0x0b,
            0x2d, 0x38, 0x18,
        ]));

    it.each(Object.entries(STORY_EVENTS))('TWW-68: the scene %s reads from its own bit alone', (_, no) => {
        const [byte, mask] = [no >> 8, no & 0xff];
        const others = Object.fromEntries(EVENT_BYTES.map(b => [b, b === byte ? 0xff & ~mask : 0xff]));
        expect(read(eventBit(no), decode({ event: { [byte]: mask } }))).toBe('met');
        expect(read(eventBit(no), decode({ event: others }))).toBe('unmet');
    });

    it('TWW-55: refuses an event whose byte isn’t streamed, and one that isn’t a single bit', () => {
        expect(() => eventBit(0x0120)).toThrow(/0x120.*EVENT_BYTES/);
        expect(() => eventBit(0x1b30)).toThrow(/one bit/);
        expect(() => eventBit(0x1b00)).toThrow(/one bit/);
        expect(new Set(EVENT_BYTES).size).toBe(EVENT_BYTES.length);
    });
});
