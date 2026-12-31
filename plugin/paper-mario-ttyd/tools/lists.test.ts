import { evaluate, ActorNotesFileSchema, CollectibleEntrySchema, type GameState, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { FLAG_BYTES, FLAG_SET, flagSet } from '../flags.js';
import { STORY } from '../guide/story.js';
import { getRoom } from '../rooms.js';
import { foeCards, type Foe } from './foe-notes.js';
import { buildLists, GIVEN_SHINES, GIVEN_STAR_PIECES } from './lists.js';
import type { ItemText } from './names.js';

const state = (story: number, flag?: number): GameState => {
    const bytes = Array.from({ length: FLAG_BYTES }, (_, i) => (flag !== undefined && i === flag >> 3 ? 1 << (flag & 7) : 0));
    return { phase: 'in_stage', locationId: 'gor_01', position: null, objectives: {}, flags: {}, provenance: { source: 'ram', asOf: 1 }, counters: { [STORY]: story }, flagSets: { [FLAG_SET]: bytes } };
};
const pin = (id: string, category: string, flag: number, more: Partial<MapLandmark> = {}): MapLandmark => ({ id, kind: 'poi', label: 'Chest', category, world: [0, 0, 0], collectedBy: flagSet(flag), ...more });

const items: ItemText[] = Array.from({ length: 330 }, (_, i) => ({ name: `Thing ${i}`, told: i === 180 ? 'Tasty. Made by mixing two of them.' : 'Tasty.', icon: 0 }));
const lists = buildLists(
    [
        { room: getRoom('hei_00'), pins: [pin('panel_0', 'stars', 5570, { context: 'Under it.' }), pin('chest_0', 'items', 9)] },
        { room: getRoom('jon_00'), pins: [pin('chest_1', 'stars', 5571, { holds: 'Star Piece' })] },
        { room: getRoom('rsh_04'), pins: [] },
    ],
    items,
);

describe('TTYD-27: the checklists', () => {
    it('list what lies in the rooms and what someone there gives, and tick by the thing’s own flag', () => {
        const rows = lists['star-pieces'] ?? [];
        expect(rows.map(r => [r.locationName, r.name, r.where])).toEqual([
            ['Petal Meadows', 'stone faces', 'Under it.'],
            ['Pit of 100 Trials', 'floors 1 to 49', 'In a chest.'],
            ['Excess Express', 'cabins 6 to 8', 'On the shelf of one of the cabins.'],
        ]);
        expect(rows.map(r => r.collectedBy && evaluate(r.collectedBy, state(0, 5570)))).toEqual(['met', 'unmet', 'unmet']);
        expect(lists['shine-sprites']).toHaveLength(1);
        for (const row of Object.values(lists).flat()) CollectibleEntrySchema.parse(row);
    });

    it('tell of a place only once the story has been there, or the thing is found', () => {
        const [meadow, pit] = lists['star-pieces'] ?? [];
        const told = (row: typeof meadow, s: GameState) => row?.revealWhen && evaluate(row.revealWhen, s);
        expect([told(meadow, state(22)), told(meadow, state(23)), told(meadow, state(0, 5570))]).toEqual(['unmet', 'met', 'met']);
        expect([told(pit, state(405)), told(pit, state(0, 5571))]).toEqual(['unmet', 'met']);
    });

    it('name each given one once', () => {
        const flags = [...GIVEN_STAR_PIECES, ...GIVEN_SHINES].map(g => g.flag);
        expect(new Set(flags).size).toBe(6);
    });

    it('have every dish, with how the menu says it is made', () => {
        const dishes = lists['recipes'] ?? [];
        expect(dishes).toHaveLength(57);
        expect(dishes[1]).toMatchObject({ id: 'shroom-roast', where: 'Made by mixing two of them.' });
        expect(dishes[1]?.collectedBy && evaluate(dishes[1].collectedBy, state(0, 0x42))).toBe('met');
    });
});

describe('TTYD-28: the foes’ cards', () => {
    const foe = (unit: number, name: string, told: string): Foe => ({ unit, order: unit, name, place: 'The Moor', told });
    const cards = foeCards([foe(1, 'Lump', 'Max HP: 12  Attack: 3\nDefense is 1\nIt sits\nthere.'), foe(2, 'Dame', 'Max HP: 9, Attack: 2\nDefense: Unknown\nRude.'), foe(3, '?????', 'Defense: 0\nWho?'), foe(9, 'Dame', 'Max HP: 30  Attack: 5\nDefense: 0.\nRuder.')]);

    it('have a foe’s numbers apart from what is told of it, and name whoever comes back twice', () => {
        ActorNotesFileSchema.parse({ actors: cards });
        expect(Object.keys(cards)).toEqual(['lump', 'dame', 'the_moor', 'dame_2']);
        expect(cards['lump']).toMatchObject({ name: 'Lump', where: ['The Moor'], hp: 12, stats: [{ label: 'Attack', value: '3' }, { label: 'Defense', value: '1' }], tip: 'It sits there.' });
        expect(cards['dame']).toMatchObject({ hp: 9, tip: 'Rude.', stats: [{ label: 'Attack', value: '2' }, { label: 'Defense', value: 'Unknown' }] });
        expect(cards['the_moor']).not.toHaveProperty('hp');
    });

    it('are told by the log’s own mark', () => {
        const shown = (flag: number) => Object.values(cards).filter(c => c.seenWhen && evaluate(c.seenWhen, state(0, flag)) === 'met').map(c => c.name);
        expect(shown(4474 + 9)).toEqual(['Dame 2']);
        expect(shown(4474)).toEqual([]);
    });
});
