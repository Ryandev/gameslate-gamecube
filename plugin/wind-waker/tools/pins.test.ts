import { describe, expect, it } from 'vitest';
import type { ActorEntry } from './actors.js';
import { actorPins } from './pins.js';

const entry = (name: string, params = 0, angleZ = 0, at: [number, number, number] = [100, 50, -200]): ActorEntry => ({
    name,
    chunk: 'ACTR',
    params,
    x: at[0],
    y: at[1],
    z: at[2],
    angleX: 0,
    angleY: 0,
    angleZ,
});
const ctx = { saveTable: 3, room: 5 };
/* a chest's params: its number in bits 7..11, its function in 0..6; its item in angle z's high byte */
const chest = (no: number, func: number, itemNo: number) => entry('takara', (no << 7) | func, itemNo << 8);

describe('TWW-25: chests', () => {
    it.each([
        ['a Piece of Heart', chest(10, 0, 0x07), { id: 'chest_3_10', label: 'Piece of Heart Chest', category: 'heart-pieces', collectedBy: { bit: { set: 'tbox', index: 3 * 4 + 1, mask: 1 << 2 } } }],
        ['a Heart Container', chest(0, 0, 0x08), { id: 'chest_3_0', label: 'Heart Container Chest', category: 'heart-pieces', collectedBy: { bit: { set: 'tbox', index: 12, mask: 1 } } }],
        ['a dungeon map', chest(31, 1, 0x4c), { id: 'chest_3_31', label: 'Chest', category: 'chests', collectedBy: { bit: { set: 'tbox', index: 15, mask: 0x80 } }, context: 'Inside: Dungeon Map.', contextRevealWhen: { bit: { set: 'tbox', index: 15, mask: 0x80 } } }],
        ['an item the table lacks', chest(4, 0, 0x99), { id: 'chest_3_4', label: 'Chest', category: 'chests', collectedBy: { bit: { set: 'tbox', index: 12, mask: 0x10 } } }],
        ['a treasure chart, saved in the second sea table (function 7)', chest(6, 7, 0xd0), { id: 'chest_1_6', label: 'Chest', category: 'chests', collectedBy: { bit: { set: 'tbox', index: 4, mask: 0x40 } }, context: 'Inside: Treasure Chart.', contextRevealWhen: { bit: { set: 'tbox', index: 4, mask: 0x40 } } }],
        ['one that spawns, saved in the second sea table (function 8)', chest(9, 8, 0x01), { id: 'chest_1_9', label: 'Chest', category: 'chests', collectedBy: { bit: { set: 'tbox', index: 5, mask: 0x02 } }, context: 'Inside: Green Rupee.', contextRevealWhen: { bit: { set: 'tbox', index: 5, mask: 0x02 } } }],
    ])('TWW-48, TWW-49: pins %s, naming only a heart it holds, saying what else it holds once opened, and which bit opens it', (_, actor, pin) => {
        expect(actorPins([actor], ctx)).toEqual([{ ...pin, kind: 'poi', world: [100, 50, -200] }]);
    });

    it('is one pin however many story layers place it', () => {
        const pins = actorPins([chest(2, 0, 0x01), { ...chest(2, 0, 0x01), layer: '3' }, chest(3, 0, 0x01)], ctx);
        expect(pins.map(p => p.id)).toEqual(['chest_3_2', 'chest_3_3']);
    });
});

describe('field items', () => {
    /* daItem_prm: the item in the low byte, its bit in the next */
    it('pins a Piece of Heart on the ground with its save bit, as isItem reads it', () => {
        expect(actorPins([entry('item', (12 << 8) | 0x07)], ctx)).toEqual([
            {
                id: 'item_3_12',
                label: 'Piece of Heart',
                world: [100, 50, -200],
                kind: 'poi',
                category: 'heart-pieces',
                collectedBy: { bit: { set: 'fieldItems', index: 3 * 8 + 1, mask: 1 << 4 } },
            },
        ]);
    });

    /* bits 32 to 63 are mVisitedRoom[0]'s, which a room's first visit sets too: unverified */
    it("gives mItem's last bit (31) its bit, and bits past the word (32, 63) and the first zone bit (64) none", () => {
        const pins = actorPins([31, 32, 63, 64].map(b => entry('item', (b << 8) | 0x07)), ctx);
        expect(pins.map(p => p.id)).toEqual(['item_3_31', 'item_3_32', 'item_3_63', 'item_5_64']);
        expect(pins[0]?.collectedBy).toEqual({ bit: { set: 'fieldItems', index: 3 * 8 + 3, mask: 0x80 } });
        for (const p of pins.slice(1)) expect(p).not.toHaveProperty('collectedBy');
    });

    it('reads the bit as the game does, from the low 7 bits of its byte', () => {
        const [pin] = actorPins([entry('item', (0x85 << 8) | 0x07)], ctx);
        expect(pin?.collectedBy).toEqual({ bit: { set: 'fieldItems', index: 3 * 8 + 0, mask: 1 << 5 } });
    });

    it("pins a zone's Heart Container with no save bit: the game forgets the zone", () => {
        const [pin] = actorPins([entry('itemFLY', (0x45 << 8) | 0x08)], ctx);
        expect(pin).toMatchObject({ id: 'item_5_69', label: 'Heart Container' });
        expect(pin).not.toHaveProperty('collectedBy');
    });

    it("gives an item saved under no bit (0xFF and 127) an id of its spot, and no save bit: two in a room stay two", () => {
        const pins = actorPins([entry('item', (0xff << 8) | 0x07), entry('item', (0x7f << 8) | 0x07, 0, [300, 0, 300])], ctx);
        expect(pins.map(p => [p.id, 'collectedBy' in p])).toEqual([
            ['item_5_100_-200', false],
            ['item_5_300_300', false],
        ]);
    });

    it('refuses a bit past the zone bits, which the game has none of', () =>
        expect(() => actorPins([entry('item', (0x50 << 8) | 0x07)], ctx)).toThrow(/bit 80/));

    it('leaves out rupees and the rest lying about', () => {
        expect(actorPins([entry('item', (2 << 8) | 0x01), entry('item', 0x15)], ctx)).toEqual([]);
    });
});

describe('what a pig digs up', () => {
    /* daTagKbItem_prm: the item in the low byte, its bit in the next */
    it('TWW-25, TWW-37: pins a Piece of Heart where the pig digs, with the bit its save table keeps', () =>
        expect(actorPins([entry('TagKb', (0xffff << 16) | (9 << 8) | 0x07)], ctx)).toEqual([
            {
                id: 'item_3_9',
                label: 'Buried Piece of Heart',
                world: [100, 50, -200],
                kind: 'poi',
                category: 'heart-pieces',
                collectedBy: { bit: { set: 'fieldItems', index: 3 * 8 + 1, mask: 1 << 1 } },
            },
        ]));

    it('leaves out a dig that turns up nothing (0xFF) or a rupee', () =>
        expect(actorPins([entry('TagKb', (0xe201 << 16) | 0xffff), entry('TagKb', (3 << 8) | 0x04)], ctx)).toEqual([]));

    it.each([0x1f, 0x20, 0xff])('refuses a buried heart saved under bit %i, which no run or disc has shown', bit =>
        expect(() => actorPins([entry('TagKb', (bit << 8) | 0x07)], ctx)).toThrow(`under bit ${bit}`));
});

describe('sunken treasure', () => {
    /* daSalvage_prm: kind in the top nibble, save number in the next byte, room in the next, item
     * in the next, type in the low nibble */
    const salvage = (kind: number, saveNo: number, roomNo: number, itemNo: number, angleZ = 0) =>
        entry('Salvag2', ((kind << 28) | (saveNo << 20) | (roomNo << 12) | (itemNo << 4)) >>> 0, angleZ);

    it("TWW-49: pins a saved spot with its sector's bit (the room's own sector), plainly, what it holds held back until it's up", () => {
        const salvaged = { bit: { set: 'salvage', index: 23 * 2 + 1, mask: 0x02 } };
        expect(actorPins([salvage(3, 9, 0, 0x05)], { saveTable: 0, room: 23 })).toEqual([
            {
                id: 'salvage_23_9_100_-200',
                label: 'Sunken treasure',
                world: [100, 50, -200],
                kind: 'poi',
                category: 'sunken-treasure',
                collectedBy: salvaged,
                context: 'Inside: Purple Rupee.',
                contextRevealWhen: salvaged,
            },
        ]);
    });

    it.each([
        ['a Piece of Heart', 0x07, 'Sunken Piece of Heart'],
        ['a Heart Container', 0x08, 'Sunken Heart Container'],
    ])('TWW-48, TWW-49: names %s it holds and files it with the hearts, as a chest pin does', (_, itemNo, label) => {
        const [pin] = actorPins([salvage(3, 9, 0, itemNo)], { saveTable: 0, room: 23 });
        expect(pin).toEqual({
            id: 'salvage_23_9_100_-200',
            label,
            world: [100, 50, -200],
            kind: 'poi',
            category: 'heart-pieces',
            collectedBy: { bit: { set: 'salvage', index: 23 * 2 + 1, mask: 0x02 } },
        });
    });

    it('TWW-49: says nothing of what a spot holds when the table lacks its item, or no bit saves it', () => {
        const [unnamed, unsaved] = actorPins([salvage(3, 9, 0, 0x99), salvage(3, 31, 0, 0x05)], { saveTable: 0, room: 23 });
        expect([unnamed?.label, unnamed?.context]).toEqual(['Sunken treasure', undefined]);
        expect([unsaved?.label, unsaved?.context]).toEqual(['Sunken treasure', undefined]);
    });

    it("takes the sector from the params for a spot the sea's own file places (room 0)", () => {
        const [pin] = actorPins([salvage(2, 4, 17, 0x05)], { saveTable: 0, room: 0 });
        expect(pin?.collectedBy).toEqual({ bit: { set: 'salvage', index: 17 * 2, mask: 0x10 } });
    });

    it('pins a spot saved under no bit (31) without one, and a night spot (kind 4) with one', () => {
        const [never, night] = actorPins([salvage(3, 31, 0, 0x04), salvage(4, 0, 0, 0x0f)], { saveTable: 0, room: 8 });
        expect(never).not.toHaveProperty('collectedBy');
        expect(night?.collectedBy).toEqual({ bit: { set: 'salvage', index: 16, mask: 1 } });
    });

    it("pins each of a chart's spots with the chart's salvaged bit: the game picks one of them, and none comes back once its treasure is up", () => {
        const pins = actorPins([salvage(0, 12, 0, 0x61, 0), salvage(0, 12, 0, 0x61, 1)], { saveTable: 0, room: 30 });
        expect(pins.map(p => [p.id, p.label, p.collectedBy])).toEqual([
            ["chart_30_12_0", "Treasure Chart 20's treasure", { bit: { set: 'chartsSalvaged', index: 1, mask: 0x08 } }],
            ["chart_30_12_1", "Treasure Chart 20's treasure", { bit: { set: 'chartsSalvaged', index: 1, mask: 0x08 } }],
        ]);
        expect(pins[0]?.context).toMatch(/picks one of them/);
        /* what it holds waits for the chart's salvaged bit (TWW-49) */
        expect(pins[0]?.context).toMatch(/^Inside: Triforce Shard 1\. /);
        expect(pins[0]?.contextRevealWhen).toEqual(pins[0]?.collectedBy);
    });

    it.each([
        ['a Triforce Chart (collect map 1 to 8)', 3, 'triforce-charts', "Triforce Chart 3's treasure", /^Inside: Triforce Shard 1\. Each chart has several spots/],
        ['a Treasure Chart, by its number on the chart screen (collect map 24 is Treasure Chart 1)', 24, 'treasure-charts', "Treasure Chart 1's treasure", /^Inside: Triforce Shard 1\. Each chart has several spots/],
        ['a collect map no chart has', 60, 'sunken-treasure', 'Sunken treasure', /^Inside: Triforce Shard 1\. A treasure chart's spot\./],
    ])("TWW-44, TWW-49: files a chart spot under %s, labelled by its chart, never by what it holds", (_, collectNo, category, label, context) => {
        const [pin] = actorPins([salvage(0, collectNo, 0, 0x61)], { saveTable: 0, room: 30 });
        expect(pin?.category).toBe(category);
        expect(pin?.label).toBe(label);
        expect(pin?.context).toMatch(context);
    });

    it("TWW-48, TWW-49: names a heart a chart spot holds, and says it outright", () => {
        const [pin] = actorPins([salvage(0, 24, 0, 0x07)], { saveTable: 0, room: 30 });
        expect(pin?.label).toBe("Treasure Chart 1's Piece of Heart");
        expect(pin?.context).toMatch(/picks one of them/);
        expect(pin).not.toHaveProperty('contextRevealWhen');
    });

    it('leaves out a spot holding nothing, and the kinds the pack does not read', () => {
        expect(actorPins([salvage(3, 1, 0, 0xff), salvage(5, 1, 0, 0x07), salvage(6, 1, 0, 0x07)], ctx)).toEqual([]);
    });

    it("pins a spot holding an item the table lacks as sunken treasure, never a guess", () =>
        expect(actorPins([salvage(3, 1, 0, 0x99)], ctx).map(p => p.label)).toEqual(['Sunken treasure']));

    it("gives the sector word's last bit (15) its bit, and save number 16 none", () => {
        const [last, past] = actorPins([salvage(3, 15, 0, 0x07), salvage(3, 16, 0, 0x07, 1)], { saveTable: 0, room: 23 });
        expect(last?.collectedBy).toEqual({ bit: { set: 'salvage', index: 23 * 2 + 1, mask: 0x80 } });
        expect(past).not.toHaveProperty('collectedBy');
    });

    it('pins a spot saved past the sector word (save number 16 to 30) without a bit', () =>
        expect(actorPins([salvage(3, 20, 0, 0x07)], ctx)[0]).not.toHaveProperty('collectedBy'));

    it('refuses a spot the sea places under a sector the sea has none of', () =>
        expect(() => actorPins([salvage(3, 1, 50, 0x07)], { saveTable: 0, room: 0 })).toThrow(/sector 50, not 0..49/));
});

describe('TWW-44: what sails the open sea', () => {
    const sea = { saveTable: 0, room: 30, submarineTypes: () => new Set([2]) };

    it('pins a ship of a kind whose deck leads into the submarines as a submarine, and no other ship', () => {
        expect(actorPins([entry('ikadaS', 0x2), entry('Ikada', 0x0), entry('Svsp', 0x4)], sea)).toEqual([
            { id: 'submarine_30_100_-200', label: 'Submarine', world: [100, 50, -200], kind: 'poi', category: 'submarines' },
        ]);
    });

    it('takes the kind from the params, not the name', () =>
        expect(actorPins([entry('ikada_h', 0x2)], sea).map(p => p.category)).toEqual(['submarines']));

    it('is one submarine however many story layers place it', () =>
        expect(actorPins([entry('ikadaS', 0x2), { ...entry('ikadaS', 0x2), layer: '1' }], sea)).toHaveLength(1));

    it('refuses a ship of a kind the game has none of, or where no kinds were read', () => {
        expect(() => actorPins([entry('Ikada', 0x5)], sea)).toThrow(/type 5/);
        expect(() => actorPins([entry('Ikada', 0x2)], ctx)).toThrow(/no ship kinds were read/);
    });

    it('pins each Lookout Platform', () =>
        expect(actorPins([entry('Aygr')], sea)).toEqual([{ id: 'platform_30_100_-200', label: 'Lookout Platform', world: [100, 50, -200], kind: 'poi', category: 'platforms' }]));

    it('files the Big Octo apart from the other enemies', () =>
        expect(actorPins([entry('Daiocta'), entry('Bk', 0, 0, [900, 0, 900])], sea).map(p => [p.label, p.category])).toEqual([
            ['Big Octo', 'big-octos'],
            ['Bokoblin', 'enemies'],
        ]));
});

describe('enemies and characters', () => {
    it('TWW-25: pins each by its object name, enemies hostile and characters friendly', () => {
        expect(actorPins([entry('Bk'), entry('Ko1', 0, 0, [900, 0, 900]), entry('kusax7')], ctx)).toEqual([
            { id: 'enemy_5_0', label: 'Bokoblin', world: [100, 50, -200], kind: 'enemy', category: 'enemies' },
            { id: 'npc_5_1', label: 'Joel or Zill', world: [900, 0, 900], kind: 'npc', category: 'npcs', spoilerFree: true },
        ]);
    });

    it('keeps one pin for one creature placed at one spot by several layers, and both of two apart', () => {
        const pins = actorPins([entry('Bk'), { ...entry('Bk', 0, 0, [150, 50, -200]), layer: '2' }, entry('Bk', 0, 0, [400, 50, -200])], ctx);
        expect(pins.map(p => p.world[0])).toEqual([100, 400]);
    });

    it('keeps a pack placed together on one layer, and one creature over another a floor up', () => {
        const pack = actorPins([entry('Bk'), entry('Bk', 0, 0, [120, 50, -200])], ctx);
        expect(pack).toHaveLength(2);
        const floors = actorPins([entry('Bk'), { ...entry('Bk', 0, 0, [100, 900, -200]), layer: '1' }], ctx);
        expect(floors).toHaveLength(2);
    });
});
