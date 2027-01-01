import { actorLabelToSlug, ActorNotesFileSchema, evaluate, GameStateSchema, type Condition } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { markOf } from '../gamecube/fixtures/map-mark.js';
import { RE4_ENEMY, RE4_OFFSETS as O, RE4_SIZES, RE4_SYMBOLS } from './addresses.js';
import { BOSSES, isBeaten } from './bosses.js';
import { fakeRe4Mem1, fakeRe4Memory, type FakeFoe, type FakeRe4 } from './fixtures/fake-re4.js';
import { CARRIES_SAW, foeOf, FOES, type FoeId } from './foes.js';
import { buildEnemyNotes, DARK, pictureId, toldWhen } from './guide/enemies.js';
import { STORY } from './guide/story.js';
import { catalogue, re4Pack } from './pack.js';
import { re4State, readRe4Raw } from './source.js';
import { roomPins } from './tools/pins.js';

function decode(f: FakeRe4) {
    const raw = readRe4Raw(fakeRe4Memory(fakeRe4Mem1(f)));
    if (!raw) throw new Error('no read');
    return GameStateSchema.parse(re4State(raw, 1));
}
const marksOf = (...foes: FakeFoe[]) => decode({ foes }).enemies ?? [];
const names = (...foes: FakeFoe[]) => marksOf(...foes).map(e => e.label);
const is = (condition: Condition, f: FakeRe4) => evaluate(condition, decode(f)) === 'met';

const notes = (() => {
    const made = buildEnemyNotes();
    if (made.kind !== 'notes') throw new Error('no notes');
    return ActorNotesFileSchema.parse(JSON.parse(made.json)).actors;
})();

describe('REFOUR-26: the enemies of the room', () => {
    it('stand where the game has them, on the map’s scale, with what is left of them', () => {
        const [foe] = marksOf({ kind: 0x12, type: 1, at: [12340, -560, -78900], turn: Math.PI / 2, health: [300, 1200] });
        expect(foe).toMatchObject({ label: 'Village Ganado', notes: 'village_ganado', x: 1234, y: -56, z: -7890, health: { left: 300, full: 1200 } });
        expect(foe?.headingDeg).toBeCloseTo(90);
        expect(foe).not.toHaveProperty('boss');
    });

    it.each([
        ['one it has made and doesn’t draw', { marks: RE4_ENEMY.exists }],
        ['an empty place, its last one left over', { marks: RE4_ENEMY.drawn }],
        ['one being taken away', { marks: RE4_ENEMY.exists | RE4_ENEMY.drawn | RE4_ENEMY.leaving }],
        ['a dead one still lying there', { health: [0, 1200] }],
        ['one hit for more than it had', { health: [-40 & 0xffff, 1200] }],
        ['the merchant, in an enemy’s place', { type: 6 }],
        ['the merchant himself', { kind: 0x18 }],
        ['a crow', { kind: 0x23 }],
        ['a door', { kind: 0x41 }],
        ['a suit of armour that hasn’t moved', { kind: 0x3c }],
        ['what lies on the table', { kind: 0x36 }],
        ['the lake’s body for its scenes', { kind: 0x2f, type: 0 }],
        ['what lurks over the ceiling', { kind: 0x2c, step: [1, 0x21] }],
        ['what waits out of sight', { kind: 0x2c, step: [1, 0x23] }],
        ['a growth on somebody’s neck', { kind: 0x25, step: [1, 9] }],
        ['a growth shot while it sits there', { kind: 0x25, step: [2, 0] }],
        ['its tail', { kind: 0x2c, type: 1 }],
        ['a machine in hiding', { kind: 0x3a, type: 2 }],
    ] satisfies [string, Partial<FakeFoe>][])('no mark for %s', (_, foe) => {
        const beside: FakeFoe = { kind: 0x22, entry: 9 };
        expect(names({ kind: 0x12, ...foe }, beside)).toEqual(['Colmillos']);
    });

    it.each([
        ['a suit of armour', 0x3c, 'Armadura'],
        ['what lay on the table', 0x36, 'Regenerator'],
        ['the lake’s beast', 0x2f, 'Del Lago'],
        ['a growth on the floor', 0x25, 'Las Plagas'],
    ])('%s has one once the game has it awake', (_, kind, name) => {
        expect(names({ kind, state: RE4_ENEMY.awake })).toEqual([name]);
    });

    it('one a growth came out of is the same mark with the growth’s name and its new health', () => {
        const [before, after] = ([{ health: [20, 1000] }, { health: [2400, 1000], growth: 1 }] satisfies Partial<FakeFoe>[]).map(f => decode({ room: 0x202, foes: [{ kind: 0x11, type: 7, ...f }] }).enemies?.[0]);
        expect(before).toMatchObject({ label: 'Castle Ganado', health: { left: 20, full: 1000 } });
        /* the game leaves the 1000 as it was */
        expect(after).toMatchObject({ id: before?.id, label: 'Las Plagas', health: { left: 2400, full: 3000 } });
        /* in a dog that byte is something else */
        expect(names({ kind: 0x22, growth: 1 })).toEqual(['Colmillos']);
    });

    it('one with more left than its full value says has no bar', () => {
        const health = marksOf({ kind: 0x32, health: [1500, 1000] })[0]?.health;
        expect(health).toEqual({ left: 1500 });
    });

    it('the man with the chainsaw has none, and no name, while he keeps his post', () => {
        const saw = { kind: 0x15, type: 4, carries: CARRIES_SAW } as const;
        const [kept, left] = [1, 0].map(part => decode({ room: 0x101, foes: [{ kind: 0x15, type: 0, step: [1, part] }, { ...saw, step: [1, part] }] }));
        expect(kept?.enemies?.map(e => e.label)).toEqual(['Village Ganado']);
        expect(kept?.flags['facing.dr-salvador']).toBe(false);
        expect(left?.enemies?.map(e => e.label)).toEqual(['Village Ganado', 'Dr. Salvador']);
    });

    it('what came down from the ceiling has one', () => {
        expect(names({ kind: 0x2c, step: [1, 1] }, { kind: 0x2c, step: [2, 0x21] })).toEqual(['Verdugo', 'Verdugo']);
    });

    /* the kinds, types and saws of the game's own lists: tools/disc.test.ts has every one of them named or left out */
    it.each([
        [0x10, 4, 0, 'village-ganado'],
        [0x15, 4, CARRIES_SAW, 'dr-salvador'],
        [0x16, 11, CARRIES_SAW, 'bella-sisters'],
        [0x16, 12, 0, 'village-ganado'],
        [0x15, 11, CARRIES_SAW, 'dr-salvador'],
        [0x11, 7, 0, 'castle-ganado'],
        [0x11, 8, 0, 'leader-zealot'],
        [0x1b, 10, 0, 'garrador'],
        [0x1d, 2, 0, 'jj'],
        [0x12, 2, 0, undefined],
        [0x1f, 24, 0, 'hammer-ganado'],
        [0x1f, 15, 0, 'soldier-ganado'],
        [0x1f, 22, 0, undefined],
        [0x36, 1, 0, 'regenerator'],
        [0x36, 2, 0, 'iron-maiden'],
        [0x38, 0, 0, undefined],
        [0x38, 3, 0, 'ramon-salazar'],
        [0x34, 0, 0, undefined],
    ] as const)('kind %i of type %i is who the game makes of it', (kind, type, carries, foe) => {
        expect(foeOf({ kind, type, carries })).toBe(foe);
    });

    it('one who comes apart is one enemy, and the half left is he', () => {
        const halves: FakeFoe[] = [{ kind: 0x35, type: 0, health: [900, 1500] }, { kind: 0x35, type: 1, health: [700, 700] }];
        expect(marksOf(...halves).map(e => e.health?.left)).toEqual([900]);
        expect(marksOf({ kind: 0x35, type: 0, health: [0, 1500] }, { kind: 0x35, type: 1, health: [650, 700] }).map(e => [e.label, e.health?.left])).toEqual([['Bitores Mendez', 650]]);
    });

    it('a place used again is another enemy', () => {
        const [a] = marksOf({ kind: 0x12, entry: 3 });
        const [b] = marksOf({ kind: 0x12, entry: 4 });
        expect(a?.id).not.toBe(b?.id);
    });

    it('has none while a room loads, and none of the last room’s names', () => {
        const state = decode({ step: 1, foes: [{ kind: 0x2c, step: [1, 1] }] });
        expect(state.enemies).toBeUndefined();
        expect(state.flags['facing.verdugo']).toBe(false);
    });

    it('a list that isn’t one is no list', () => {
        const mem = fakeRe4Mem1({ foes: [{ kind: 0x12 }] });
        new DataView(mem.buffer).setUint32(RE4_SYMBOLS.enemies - 0x80000000 + O.em_stride, RE4_SIZES.enemy + 4);
        expect(() => readRe4Raw(fakeRe4Memory(mem))).toThrow(/places for enemies/);
    });

    it('two in robes in the village church tell nothing of the castle', () => {
        const robed = { foes: [{ kind: 0x11, type: 7 }] };
        expect(decode({ ...robed, room: 0x117 }).enemies).toEqual([]);
        expect(decode({ ...robed, room: 0x117 }).flags['facing.castle-ganado']).toBe(false);
        expect(decode({ ...robed, room: 0x202 }).enemies).toHaveLength(1);
    });

    it('tells the chat who is there, each kind once', () => {
        expect(re4Pack.describeState?.(decode({ foes: [{ kind: 0x12 }, { kind: 0x12 }, { kind: 0x22 }] }))).toContain('Enemies here: Village Ganado, Colmillos');
        expect(re4Pack.describeState?.(decode({}))).toHaveLength(3);
    });
});

describe('REFOUR-27: an enemy’s card', () => {
    it('is there for everyone the Map can name, with a picture, a weak spot and a tip', () => {
        for (const { name } of FOES) {
            const card = notes[actorLabelToSlug(name)];
            expect(card).toMatchObject({ name, picture: pictureId(name) });
            expect(card?.weakTo).toHaveLength(1);
            expect(card?.tip).toMatch(/\.$/);
        }
        expect(Object.keys(notes)).toHaveLength(FOES.length);
    });

    /* everybody the game's numbers can mean, a kind at a time */
    const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
    const everybody = upTo(0x40).map(kind => decode({ room: 0x202, foes: upTo(25).flatMap(type => [0, CARRIES_SAW].map((carries): FakeFoe => ({ kind, type, carries, state: RE4_ENEMY.awake }))) }));
    const pictures = FOES.map(f => actorLabelToSlug(f.name));

    it('REFOUR-35: its picture is its mark on the Map', () => {
        const marks = everybody.flatMap(s => s.enemies ?? []);
        for (const e of marks) expect([e.label, markOf(e, notes, pictures)]).toEqual([e.label, actorLabelToSlug(e.label)]);
        expect(FOES.map(f => f.name).filter(name => !marks.some(e => e.label === name))).toEqual([]);
        /* with its picture not made, the plain mark */
        expect(markOf(marks[0] ?? { id: '', label: '' }, notes, [])).toBeUndefined();
    });

    it('REFOUR-37: a dark one has a picture of its own for its mark, and its card keeps the other', () => {
        for (const name of DARK) expect([name, notes[actorLabelToSlug(name)]?.picture]).toEqual([name, `card_${actorLabelToSlug(name)}`]);
        expect(Object.entries(notes).filter(([id, { picture }]) => picture !== id)).toHaveLength(DARK.length);
    });

    it('REFOUR-36: nobody has a picture on the Map whose card is still held back, at any spoiler level', () => {
        /* the level isn't asked for a live mark: what the state says is all the Map has */
        for (const state of everybody) for (const e of state.enemies ?? []) expect([e.label, evaluate(notes[e.notes ?? '']?.seenWhen ?? { any: [] }, state)]).toEqual([e.label, 'met']);
        expect(decode({ room: 0x221, foes: [{ kind: 0x2c, type: 0, step: [1, 0x21] }] }).enemies).toEqual([]);
        expect(decode({ room: 0x117, foes: [{ kind: 0x11, type: 7 }] }).enemies).toEqual([]);
    });

    it('is told from the moment the game has it before him, not before', () => {
        const told = (f: FakeRe4) => is(toldWhen('verdugo'), f);
        expect(told({ room: 0x221 })).toBe(false);
        expect(told({ room: 0x221, foes: [{ kind: 0x2c, step: [1, 1] }] })).toBe(true);
        expect(told({ chapter: 11 })).toBe(true);
    });

    it('REFOUR-41: says where the first of them is met, and no place after it', () => {
        const where = (name: string) => notes[actorLabelToSlug(name)]?.where;
        expect([where('Village Ganado'), where('Soldier Ganado'), where('Del Lago')]).toEqual([['First met in the village.'], ['First met on the island.'], ['Lake']]);
        expect(Object.values(notes).filter(card => card.where?.length !== 1)).toEqual([]);
    });

    it('goes by place and kind in Ref', () => {
        const filters = catalogue.actorNotes?.reference?.filters ?? [];
        expect(filters.map(f => f.label)).toEqual(['Place', 'Kind']);
        const choices = new Map(filters.map(f => [f.id, f.choices.map(c => c.id)]));
        for (const card of Object.values(notes)) for (const [id, picked] of Object.entries(card.filters ?? {})) expect(choices.get(id)).toEqual(expect.arrayContaining(picked));
    });
});

describe('REFOUR-28: the bosses', () => {
    /* a bit from the top of its list's 32 bytes, as the game counts them */
    const beaten = (list: number, ...entries: number[]): number[] => {
        const bytes = Array.from({ length: RE4_SIZES.beatenList * RE4_SIZES.beatenLists }, () => 0);
        for (const e of entries) bytes[list * 32 + (e >> 3)] = (bytes[list * 32 + (e >> 3)] ?? 0) | (0x80 >> (e & 7));
        return bytes;
    };

    it.each(BOSSES.map(b => [b.id, b] as const))('%s is beaten by its own marks alone, every one of them', (_, boss) => {
        const { list, entries } = boss;
        expect(is(isBeaten(boss), { beaten: beaten(list, ...entries) })).toBe(true);
        expect(is(isBeaten(boss), { beaten: beaten(list, ...entries.map(e => e + 1).filter(e => !entries.some(x => x === e))) })).toBe(false);
        expect(is(isBeaten(boss), { beaten: beaten((list + 1) % 8, ...entries) })).toBe(false);
        if (entries.length > 1) expect(is(isBeaten(boss), { beaten: beaten(list, entries[0]) })).toBe(false);
    });

    it('the last one is beaten too once he is past it', () => {
        const last = BOSSES.find(b => b.id === 'osmund-saddler');
        expect(last && is(isBeaten(last), { rooms: [{ room: 0x333, entered: 0x80 }] })).toBe(true);
    });

    it('have a pin where each waits: "?" until it is before him, and done once beaten', () => {
        const boss = BOSSES[0];
        const pin = roomPins(boss.room, { areas: [], furniture: [], merchants: [], itemNames: [], bosses: [{ boss, at: [5000, -200, -700] }] }).find(p => p.category === 'bosses');
        if (!pin?.revealWhen || !pin.collectedBy) throw new Error('no pin that waits and ticks');
        expect(pin).toMatchObject({ label: 'Del Lago', world: [500, -20, -70] });
        expect(catalogue.pinCategories?.find(c => c.id === pin.category)).toMatchObject({ shownByDefault: true, doneWord: 'Beaten' });
        const at = { room: boss.room };
        expect([is(pin.revealWhen, at), is(pin.collectedBy, at)]).toEqual([false, false]);
        expect(is(pin.revealWhen, { ...at, foes: [{ kind: 0x2f, state: RE4_ENEMY.awake }] })).toBe(true);
        const won = { ...at, beaten: beaten(boss.list, ...boss.entries) };
        expect([is(pin.revealWhen, won), is(pin.collectedBy, won)]).toEqual([true, true]);
    });

    it.each(BOSSES.map(b => [b.id, b] as const))('%s: its pin tells nothing when he walks in, and no other one tells it', (_, boss) => {
        const pin = roomPins(boss.room, { areas: [], furniture: [], merchants: [], itemNames: [], bosses: [{ boss, at: [0, 0, 0] }] })[0];
        if (!pin?.revealWhen) throw new Error('no pin that waits');
        const behind = { chapter: STORY.findIndex(c => c.steps.some(s => s.room === boss.room)) };
        expect(is(pin.revealWhen, { ...behind, room: boss.room, rooms: [{ room: boss.room, entered: 0x80 }] })).toBe(false);
        const others = BOSSES.filter(b => b.foe === boss.foe && b !== boss && b.room < boss.room).map(b => beaten(b.list, ...b.entries));
        for (const won of others) expect(is(pin.revealWhen, { ...behind, room: boss.room, beaten: won })).toBe(false);
    });

    it('who he met once stays told, after the fight too', () => {
        const told = (foe: FoeId, f: FakeRe4) => is(toldWhen(foe), f);
        /* in chains under the hall from the first step into it, and set free by the room's scene */
        expect(told('garrador', { room: 0x201, foes: [{ kind: 0x1b, type: 10, step: [1, 0x5e] }] })).toBe(false);
        expect(told('garrador', { room: 0x201, foes: [{ kind: 0x1b, type: 10 }] })).toBe(true);
        expect(told('garrador', { room: 0x201, beaten: beaten(2, 86) })).toBe(true);
        expect(told('dr-salvador', { room: 0x101, foes: [{ kind: 0x15, type: 0, carries: 0x10000000, step: [1, 1] }] })).toBe(false);
        /* the sewer's first two insects, from a room where there are none */
        expect(told('novistador', { room: 0x206 })).toBe(false);
        for (const entry of [0x6c, 0x6d]) expect(told('novistador', { room: 0x206, beaten: beaten(3, entry) })).toBe(true);
        for (const entry of [28, 60]) expect(told('dr-salvador', { room: 0x101, beaten: beaten(0, entry) })).toBe(true);
        expect(told('bella-sisters', { room: 0x11d, rooms: [{ room: 0x11d, entered: 0x80 }] })).toBe(false);
    });

    it('are marked as bosses while they are before him', () => {
        expect(marksOf({ kind: 0x2b }, { kind: 0x12 }).map(e => e.boss)).toEqual([true, undefined]);
    });

    it('have a card each: how to beat them', () => {
        for (const { foe } of BOSSES) expect(FOES.find(f => f.id === foe)?.sort).toBe('boss');
        expect(FOES.filter(f => f.sort === 'boss').map(f => f.id).sort()).toEqual([...new Set(BOSSES.map(b => b.foe))].sort());
    });
});
