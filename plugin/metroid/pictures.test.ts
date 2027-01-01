import { describe, expect, it } from 'vitest';
import { itemGuideOf } from './item-guide.js';
import { pictureId, pictureRules, SIGNS, stepShows, withPictures } from './pictures.js';

const BUILT = new Set(['ice-beam', 'varia-suit', 'bombs']);

describe('PRIME-23, ECHOES-23: which picture goes where', () => {
    it('an expansion goes by its words, an item by its id, and only what is built gets one', () => {
        expect([pictureId({ name: 'Energy Tank' }), pictureId({ itemId: 'ice-beam', name: 'Ice Beam' })]).toEqual(['energy-tank', 'ice-beam']);
        expect(withPictures([{ id: 'ice-beam', label: 'Ice Beam' }, { id: 'scan-visor', label: 'Scan Visor' }], BUILT).map(i => i.icon)).toEqual(['ice-beam', undefined]);
        expect(pictureRules(new Map([['energy-tank', 'Energy Tank']]))).toEqual([{ id: 'picture-energy-tank', match: { label: 'Energy Tank' }, icon: 'energy-tank' }]);
    });
});

describe('PRIME-27, ECHOES-27: the signs', () => {
    it('each is the one of its name on the game’s map screen', () => {
        expect(SIGNS).toEqual({ elevator: 'TXTR_ElevatorIcon', 'save-station': 'TXTR_SaveStationIcon' });
    });
});

describe('PRIME-27, ECHOES-27: a step’s pictures', () => {
    it.each([
        ['nothing', {}, {}],
        ['what has no picture', { items: ['scan-visor'] }, {}],
        ['an elevator and what it takes', { sign: 'elevator' as const, items: ['scan-visor', 'ice-beam'] }, { shows: [{ icon: 'elevator' }, { item: 'ice-beam' }] }],
        ['the first two of many', { items: ['ice-beam', 'varia-suit', 'bombs'] }, { shows: [{ item: 'ice-beam' }, { item: 'varia-suit' }] }],
    ])('%s', (_, of, expected) => expect(stepShows(of, BUILT)).toEqual(expected));
});

describe('PRIME-26, ECHOES-26: an item’s page', () => {
    const items = [{ id: 'ice-beam', label: 'Ice Beam' }];

    it('says a use a sentence, where it lies, and has its pin', () => {
        expect(itemGuideOf(items, { 'ice-beam': ['Freezes. Opens white doors.', 'In a chapel.'] }, new Map([['ice-beam', { pinId: 'p', locationId: 'l' }]]))).toEqual([
            { id: 'ice-beam', title: 'Ice Beam', item: 'ice-beam', summary: 'Freezes. Opens white doors.', uses: ['Freezes', 'Opens white doors'], where: 'In a chapel.', done: { has: 'ice-beam' }, pinId: 'p', locationId: 'l' },
        ]);
    });

    it('refuses an item with no page and a page for no item', () => {
        expect(() => itemGuideOf(items, {}, new Map())).toThrow(/ice-beam has no page/);
        expect(() => itemGuideOf([], { 'ice-beam': ['a', 'b'] }, new Map())).toThrow(/pages for no item: ice-beam/);
    });
});
