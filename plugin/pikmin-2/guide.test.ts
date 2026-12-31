import { evaluate, type CatalogueMission, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { SURPRISES } from './creatures.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { readable } from './flags.js';
import { CAVE_NOTES } from './guide/cave-notes.js';
import { bigRows, BIG_SECTION, BIG_WAITS } from './guide/big-ones.js';
import { FOES, SURPRISE_NOTES } from './guide/creature-notes.js';
import { reference } from './guide/manual.js';
import { caveBring, caveDetail, missions } from './guide/missions.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { catalogue } from './pack.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import { AREAS } from './stages.js';
import { GROUND_TREASURES } from './treasures.js';

const stateOf = (f: FakePikmin2): GameState => {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('no read');
    return pikmin2State(raw, 1);
};
const holds = (c: Condition | undefined, s: GameState): boolean => c === undefined || evaluate(c, s) === 'met';
const rows = (s: GameState): CatalogueMission[] => missions.filter(m => holds(m.when, s));
/* the game's own list of its bosses, by number */
const KINDS: Readonly<Record<number, string>> = { 30: 'Empress Bulblax', 34: 'Burrowing Snagret', 40: 'Giant Breadbug', 53: 'Emperor Bulblax', 56: 'Beady Long Legs', 66: 'Man-at-Legs', 69: 'Raging Long Legs', 70: 'Pileated Snagret', 71: 'Ranging Bloyster', 73: 'Titan Dweevil', 94: 'Segmented Crawbster', 99: 'Waterwraith', 101: 'Toady Bloyster' };
const NOWHERE = [{}, {}, {}, {}];
const everywhere = AREAS.map(a => ({ open: true, visited: true, caves: a.caves.map((): [number, number] => [2, 0]) }));
const landed = AREAS.map(a => ({ open: true, visited: true, caves: a.caves.map((): [number, number] => [0, 0]) }));
const ALL_MET = 0b11111;
const BASIC = 0b00111;

const refTitles = (s: GameState, id: string): string[] => (reference.find(r => r.id === id)?.entries ?? []).filter(e => holds(e.revealWhen, s)).map(e => e.title);

describe('Missions', () => {
    it('PIKTWO-33: every treasure above ground and every cave has its row, in its area, once he has been there', () => {
        expect(TREASURE_NOTES.map(t => t.id).sort()).toEqual(GROUND_TREASURES.map(t => t.id).sort());
        expect(CAVE_NOTES.map(c => c.id)).toEqual(AREAS.flatMap(a => a.caves.map(c => c.id)));
        for (const a of AREAS) expect(TREASURE_NOTES.filter(t => t.area === a.id).length, a.id).toBe(a.ground);
        expect(rows(stateOf({ areas: NOWHERE })).map(m => m.id)).toEqual(['debt']);
        expect(rows(stateOf({ areas: landed, met: ALL_MET })).filter(m => m.section !== BIG_SECTION).length).toBe(1 + TREASURE_NOTES.length + CAVE_NOTES.length);
        const first = rows(stateOf({ day: 1, areas: [{ open: true, visited: true }, {}, {}, {}] }));
        expect(new Set(first.map(m => m.section))).toEqual(new Set([undefined, 'Valley of Repose']));
    });

    it('PIKTWO-34: one row at a time for each, by its place until the ship has it or he has been down', () => {
        const before = rows(stateOf({ areas: landed, met: ALL_MET }));
        const names = [...GROUND_TREASURES.map(t => t.name), ...AREAS.flatMap(a => a.caves.map(c => c.name))];
        const said = before.map(m => [m.title, m.where, m.needsText, m.detail].join(' ')).join('\n');
        expect(names.filter(n => said.includes(n))).toEqual([]);
        expect(before.find(m => m.id === 'treasure-47_unknown')?.title).toMatch(/^A treasure on a height/);
        const after = rows(stateOf({ areas: everywhere, met: ALL_MET, treasures: [['treasure', 47]] }));
        expect(after.filter(m => m.id.startsWith('treasure-47')).map(m => m.title)).toEqual(['Fossilized Ursidae']);
        expect(after.filter(m => m.id.startsWith('emergence-cave')).map(m => m.title)).toEqual(['Emergence Cave']);
    });

    it('PIKTWO-34: a treasure is done once the ship has it, a cave with its last treasure', () => {
        const s = stateOf({ areas: [{ open: true, visited: true, caves: [[2, 3], [2, 1], [0, 0]] }, {}, {}, {}], treasures: [['treasure', 47]] });
        const done = rows(s).filter(m => holds(m.done, s)).map(m => m.id);
        expect(done).toEqual(['treasure-47', 'emergence-cave']);
    });

    it('PIKTWO-35: what needs a colour he has not met says so without naming it, and names it once he has', () => {
        const colour = /purple|white (ones|Pikmin)/i;
        const before = rows(stateOf({ areas: landed, met: BASIC }));
        expect(before.filter(m => colour.test([m.title, m.needsText, m.detail].join(' '))).map(m => m.id)).toEqual([]);
        const special = TREASURE_NOTES.filter(t => t.only);
        expect(before.filter(m => m.id.endsWith('_later')).map(m => m.id)).toEqual(special.map(t => `${t.id}_later`));
        const after = rows(stateOf({ areas: landed, met: ALL_MET }));
        expect(after.filter(m => m.id.endsWith('_later'))).toEqual([]);
        for (const t of special) expect(after.find(m => m.id === `${t.id}_unknown`)?.needsText, t.id).toMatch(colour);
        expect(after.find(m => m.id === 'treasure-53_unknown')).toMatchObject({ needsText: 'Some white ones to dig, and 20 blue Pikmin to carry', detail: expect.stringContaining('water that stays') });
    });

    it('PIKTWO-36: a cave says what waits on which sublevel, whom to bring and where it lets him out', () => {
        const made = { id: 'x', where: 'here', way: 'Walk.', sublevels: 4, dangers: { fire: [1, 3], gas: [2], pool: [4] }, geysers: [2, 4], big: [4], advice: 'Go slowly.' };
        expect(caveBring(made)).toBe('Red and blue Pikmin');
        expect(caveBring({ ...made, dangers: { gas: [1], bombs: [2] } })).toBeUndefined();
        expect(caveDetail(made)).toBe('4 sublevels. The day’s clock stands still down there. Fire on sublevels 1 and 3. Poison gas on sublevel 2. Pools on sublevel 4. Something big waits on sublevel 4. A geyser takes you back up on sublevels 2 and 4. Go slowly.');
        for (const c of CAVE_NOTES) {
            const levels = [...Object.values(c.dangers).flat(), ...c.geysers, ...c.big];
            expect(levels.every(l => l >= 1 && l <= c.sublevels), c.id).toBe(true);
            expect(c.geysers.at(-1), c.id).toBe(c.sublevels);
        }
    });

    it('PIKTWO-45: whom to bring to each cave starts with who gets in at all', () => {
        expect(Object.fromEntries(CAVE_NOTES.map(c => [c.id, caveBring(c)]))).toEqual({
            'emergence-cave': undefined,
            'subterranean-complex': 'Red and yellow Pikmin',
            'frontier-cavern': 'Red, yellow and blue Pikmin',
            'hole-of-beasts': 'Red Pikmin',
            'white-flower-garden': 'Red Pikmin',
            'bulblax-kingdom': 'Red, yellow and blue Pikmin',
            'snagret-hole': 'Yellow and blue Pikmin',
            'citadel-of-spiders': 'Red and yellow Pikmin',
            'gluttons-kitchen': 'Yellow Pikmin',
            'shower-room': 'Red, yellow and blue Pikmin',
            'submerged-castle': 'Blue Pikmin, and no others',
            'cavern-of-chaos': 'Red, yellow and blue Pikmin',
            'hole-of-heroes': 'Red, yellow and blue Pikmin',
            'dream-den': 'Red, yellow and blue Pikmin',
        });
    });

    it('PIKTWO-44: a treasure out of a captain’s reach says how it is got at, and asks for yellow Pikmin where no others get up', () => {
        const words = { throw: /throw/i, yellow: /throw.*yellow|yellow.*throw/i, seesaw: /seesaw/i };
        const high = TREASURE_NOTES.filter(t => t.up);
        expect(high.filter(t => !words[t.up ?? 'throw'].test(t.how)).map(t => t.id)).toEqual([]);
        const all = rows(stateOf({ areas: landed, met: ALL_MET }));
        const needs = high.filter(t => t.up === 'yellow').map(t => all.find(m => m.id === `${t.id}_unknown`)?.needsText);
        expect(needs.length).toBeGreaterThan(0);
        expect(needs.filter(n => !/^\d+ yellow Pikmin$/.test(n ?? ''))).toEqual([]);
    });

    it('PIKTWO-37: the debt is done at 10,000 Pokos', () => {
        expect(missions[0]?.title).toBe('Pay the company’s debt of 10,000 Pokos');
        expect([999, 1000, 1234567].map(readable)).toEqual(['999', '1,000', '1,234,567']);
        const isDone = (pokos: number): boolean => holds(missions[0]?.done, stateOf({ pokos }));
        expect([isDone(9999), isDone(10000)]).toEqual([false, true]);
    });

    it('PIKTWO-38: each row to do opens a pin the maps carry', () => {
        const pins = missions.filter(m => /_unknown$|_later$/.test(m.id)).map(m => m.pins?.[0]?.pinId);
        expect(pins.every(p => p !== undefined && p.endsWith('unknown'))).toBe(true);
    });

    it('PIKTWO-48: each of the big ones is a row by its name once he has met it, done once the game’s log has one beaten', () => {
        const big = (foes: FakePikmin2['foes']) => {
            const s = stateOf({ areas: NOWHERE, foes });
            return rows(s).filter(m => m.section === BIG_SECTION).map(m => [m.title, holds(m.revealWhen, s), holds(m.done, s)]);
        };
        expect(big({})).toEqual([]);
        expect(big({ 53: [0, 4] })).toEqual([['Emperor Bulblax', true, false]]);
        expect(big({ 53: [1, 4] })).toEqual([['Emperor Bulblax', true, true]]);
        const all = stateOf({ areas: everywhere, foes: Object.fromEntries(Object.keys(KINDS).map(k => [k, [1, 0] as const])) });
        const left = rows(all).filter(m => m.section === BIG_SECTION);
        expect(left.map(m => m.title).sort()).toEqual(Object.values(KINDS).sort());
        expect(left.every(m => holds(m.done, all))).toBe(true);
    });

    it('PIKTWO-49: before that a row says where something big waits, in places he has been to, and never what', () => {
        const waits = (f: FakePikmin2) => rows(stateOf(f)).filter(m => m.section === BIG_SECTION && !Object.values(KINDS).includes(m.title));
        const names = new RegExp(Object.values(SURPRISE_NOTES).flatMap(n => n.title.split(' ')).join('|'), 'i');
        const every = waits({ areas: everywhere, day: 40 });
        const caveNames = new RegExp(AREAS.flatMap(a => a.caves.map(c => c.name)).join('|'));
        expect(every.filter(m => names.test(`${m.title} ${m.detail}`.replace(caveNames, ''))).map(m => m.id)).toEqual([]);
        expect(new Set(every.map(m => m.title)).size).toBe(every.length);
        expect(waits({ areas: [{}, { open: true, visited: true, caves: [[0, 0], [0, 0], [0, 0], [1, 0]] }, {}, {}] }).map(m => m.title)).toEqual(['Something big in Awakening Wood', 'Something big on sublevels 3 and 6 of Snagret Hole', 'Something big on sublevel 7 of Snagret Hole']);
        /* two come only now and then, from a day on */
        const valley = (day: number) => waits({ day, areas: [{ open: true, visited: true }, {}, { open: true, visited: true }, {}] }).map(m => m.title);
        expect([5, 6, 31].map(valley)).toEqual([[], ['Something big in Valley of Repose'], ['Something big in Valley of Repose', 'Something big in Perplexing Pool']]);
        /* two wait on one floor: the row stays until he has met both */
        const four = (foes: FakePikmin2['foes']) => waits({ areas: everywhere, foes }).some(m => m.title === 'Something big on sublevel 4 of Hole of Heroes');
        expect([four({}), four({ 34: [1, 0] }), four({ 70: [1, 0] }), four({ 34: [1, 0], 70: [0, 1] })]).toEqual([true, true, true, false]);
        for (const [cave, levels] of Object.entries(BIG_WAITS).flatMap(([, w]) => Object.entries(w))) {
            const notes = CAVE_NOTES.find(c => c.id === AREAS.flatMap(a => a.caves).find(c => c.code === cave)?.id);
            if (notes) expect(notes.big, cave).toEqual(expect.arrayContaining([...levels]));
        }
        expect(bigRows.flatMap(m => m.pins ?? []).map(p => `${p.locationId} ${p.pinId}`)).toEqual(['awakening-wood boss-burrowing-snagret', 'awakening-wood boss-burrowing-snagret', 'perplexing-pool boss-toady-bloyster']);
    });

    it('PIKTWO-39: no row tells of the ending', () => {
        expect(JSON.stringify(catalogue)).not.toMatch(/louie|ending|credits/i);
    });
});

describe('Ref', () => {
    it('PIKTWO-07: the two colours of the ship, and each spray, wait until he has them', () => {
        expect(refTitles(stateOf({ met: BASIC }), 'colours')).toEqual(['Red Pikmin', 'Yellow Pikmin', 'Blue Pikmin']);
        expect(refTitles(stateOf({ met: ALL_MET, sprays: [{ count: 1, berries: 0 }, { count: 1, berries: 0 }] }), 'colours')).toHaveLength(7);
    });

    it('PIKTWO-40: a creature is told of once he has been where it lives, above ground or down a cave', () => {
        expect(refTitles(stateOf({ areas: NOWHERE }), 'creatures')).toEqual([]);
        const valley = refTitles(stateOf({ areas: [{ open: true, visited: true }, {}, {}, {}] }), 'creatures');
        expect(valley).toContain('Fiery Bulblax');
        expect(valley).not.toContain('Candypop Buds');
        const down = refTitles(stateOf({ areas: [{ open: true, visited: true, caves: [[2, 0], [0, 0], [0, 0]] }, {}, {}, {}] }), 'creatures');
        expect(down).toContain('Candypop Buds');
        const codes = new Set(AREAS.flatMap(a => [a.folder, ...a.caves.map(c => c.code)]));
        expect(FOES.flatMap(f => f.lives.split(' ').filter(l => !codes.has(l)))).toEqual([]);
    });

    it('PIKTWO-41: a surprise is told of once he has beaten one, or lost Pikmin to one', () => {
        const seen = (foes: FakePikmin2['foes'] = {}): string[] => refTitles(stateOf({ areas: NOWHERE, foes }), 'creatures');
        expect(seen({ 99: [0, 1] })).toEqual(['Waterwraith']);
        expect(seen({ 30: [1, 0] })).toEqual(['Empress Bulblax']);
        /* an ordinary one says nothing about them */
        expect(seen({ 1: [5, 5], 31: [3, 0] })).toEqual([]);
        const flags = stateOf({}).flags;
        expect(SURPRISES.every(s => flags[`seen-${s.id}`] === false)).toBe(true);
        expect(() => stateOf({ foeKinds: 101 })).toThrow();
    });
});
