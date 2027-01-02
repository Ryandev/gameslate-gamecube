import { actorFilterEntryProblems, evaluate, type CatalogueMission, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { SURPRISES } from './creatures.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { readable } from './flags.js';
import { CHALLENGE_SECTION } from './guide/challenge-rows.js';
import { CAVE_NOTES } from './guide/cave-notes.js';
import { bigRows, BIG_SECTION } from './guide/big-ones.js';
import { BIG_WAITS } from './guide/big-waits.js';
import { creatureFacts, CREATURES, FOES, SURPRISE_NOTES } from './guide/creature-notes.js';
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
const creatures = (s: GameState): string[] => Object.values(creatureFacts()).flatMap(c => (holds(c.seenWhen, s) && c.name ? [c.name] : []));

describe('Missions', () => {
    it('PIKTWO-33: every treasure above ground and every cave has its row, in its area, once he has been there', () => {
        expect(TREASURE_NOTES.map(t => t.id).sort()).toEqual(GROUND_TREASURES.map(t => t.id).sort());
        expect(CAVE_NOTES.map(c => c.id)).toEqual(AREAS.flatMap(a => a.caves.map(c => c.id)));
        for (const a of AREAS) expect(TREASURE_NOTES.filter(t => t.area === a.id).length, a.id).toBe(a.ground);
        expect(rows(stateOf({ areas: NOWHERE })).map(m => m.id)).toEqual(['debt']);
        expect(rows(stateOf({ areas: landed, met: ALL_MET })).filter(m => m.section !== BIG_SECTION && m.section !== CHALLENGE_SECTION).length).toBe(1 + TREASURE_NOTES.length + CAVE_NOTES.length);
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
        /* two come only now and then, from a day on; the Pool has another that is always there */
        const [pool, valleys] = ['Something big in Perplexing Pool', 'Something big in Valley of Repose on some days'];
        const valley = (day: number) => waits({ day, areas: [{ open: true, visited: true }, {}, { open: true, visited: true }, {}] }).map(m => m.title);
        expect([5, 6, 31].map(valley)).toEqual([[pool], [valleys, pool], [valleys, `${pool} on some days`, pool]]);
        /* two wait on one floor: the row stays until he has met both */
        const four = (foes: FakePikmin2['foes']) => waits({ areas: everywhere, foes }).some(m => m.title === 'Something big on sublevel 4 of Hole of Heroes');
        expect([four({}), four({ 34: [1, 0] }), four({ 70: [1, 0] }), four({ 34: [1, 0], 70: [0, 1] })]).toEqual([true, true, true, false]);
        for (const [cave, levels] of Object.entries(BIG_WAITS).flatMap(([, w]) => Object.entries(w))) {
            const notes = CAVE_NOTES.find(c => c.id === AREAS.flatMap(a => a.caves).find(c => c.code === cave)?.id);
            if (notes) expect(notes.big, cave).toEqual(expect.arrayContaining([...levels]));
        }
        /* a cave's row opens its mouth, the others the one's own mark */
        const mouths = AREAS.flatMap(a => a.caves.map(c => `${a.id} ${c.id}`));
        const pinned = bigRows.map(m => ({ title: m.title, pins: (m.pins ?? []).map(p => `${p.locationId} ${p.pinId}`) }));
        const inCaves = pinned.filter(r => / of /.test(r.title) && r.title.includes('sublevel'));
        expect(inCaves.filter(r => r.pins.length !== 1 || !r.pins.every(p => mouths.includes(p)))).toEqual([]);
        expect(pinned.filter(r => !inCaves.includes(r)).flatMap(r => r.pins)).toEqual(['awakening-wood boss-burrowing-snagret', 'perplexing-pool boss-toady-bloyster', 'awakening-wood boss-burrowing-snagret', 'perplexing-pool boss-toady-bloyster']);
    });

    it('PIKTWO-39: nothing tells of the ending, and what comes after the debt waits until he has landed in the last area', () => {
        expect(JSON.stringify(catalogue)).not.toMatch(/ending|credits/i);
        const isTale = (id: string): boolean => ['story', 'before', 'people'].includes(id);
        expect(JSON.stringify({ ...catalogue, reference: reference.filter(r => !isTale(r.id)) })).not.toMatch(/louie/i);
        const tale = (s: GameState): string => JSON.stringify(reference.filter(r => isTale(r.id)).flatMap(r => r.entries.filter(e => holds(e.revealWhen, s))));
        const all = { met: ALL_MET, onions: 7, pokos: 20_000 };
        const before = tale(stateOf({ ...all, areas: landed.map((a, i) => (i === 3 ? { open: true, visited: false } : a)) }));
        expect(before).not.toMatch(/missing|space suit|look for him/i);
        expect(tale(stateOf({ ...all, areas: landed }))).toMatch(/missing/);
        /* and it says nothing of how the last area opens, nor where he is */
        expect(JSON.stringify(reference)).not.toMatch(/dream den|titan dweevil|fourth area/i);
    });
});

describe('Ref', () => {
    it('PIKTWO-07: the two colours of the ship, and each spray, wait until he has them', () => {
        expect(refTitles(stateOf({ met: BASIC }), 'colours')).toEqual(['Red Pikmin', 'Yellow Pikmin', 'Blue Pikmin']);
        expect(refTitles(stateOf({ met: ALL_MET, sprays: [{ count: 1, berries: 0 }, { count: 1, berries: 0 }] }), 'colours')).toHaveLength(7);
    });

    it('PIKTWO-40: a creature is told of once he has been where it lives, above ground or down a cave', () => {
        expect(creatures(stateOf({ areas: NOWHERE }))).toEqual([]);
        const valley = creatures(stateOf({ areas: [{ open: true, visited: true }, {}, {}, {}] }));
        expect(valley).toContain('Fiery Bulblax');
        expect(valley).not.toContain('Candypop Buds');
        const down = creatures(stateOf({ areas: [{ open: true, visited: true, caves: [[2, 0], [0, 0], [0, 0]] }, {}, {}, {}] }));
        expect(down).toContain('Candypop Buds');
        const codes = new Set(AREAS.flatMap(a => [a.folder, ...a.caves.map(c => c.code)]));
        expect(FOES.flatMap(f => f.lives.split(' ').filter(l => !codes.has(l)))).toEqual([]);
    });

    it('PIKTWO-41: a surprise is told of once he has beaten one, or lost Pikmin to one', () => {
        const seen = (foes: FakePikmin2['foes'] = {}): string[] => creatures(stateOf({ areas: NOWHERE, foes }));
        expect(seen({ 99: [0, 1] })).toEqual(['Waterwraith']);
        expect(seen({ 30: [1, 0] })).toEqual(['Empress Bulblax']);
        /* an ordinary one says nothing about them */
        expect(seen({ 1: [5, 5], 31: [3, 0] })).toEqual([]);
        const flags = stateOf({}).flags;
        expect(SURPRISES.every(s => flags[`seen-${s.id}`] === false)).toBe(true);
        expect(() => stateOf({ foeKinds: 101 })).toThrow();
    });

    it('PIKTWO-58: the creatures can be picked by area, where he is first, and the bosses by themselves', () => {
        const facts = Object.values(creatureFacts()).filter(c => c.name !== undefined);
        expect(actorFilterEntryProblems(CREATURES.filters, { actors: creatureFacts() })).toEqual([]);
        expect(facts.filter(c => (c.filters?.area ?? []).length === 0).map(c => c.name)).toEqual([]);
        expect(facts.filter(c => c.filters?.kind).map(c => c.name).sort()).toEqual(Object.values(KINDS).sort());
        const [area] = CREATURES.filters ?? [];
        expect(area?.startsOnHere).toBe(true);
        expect(area?.choices.map(c => c.locationIds)).toEqual(AREAS.map(a => [a.id, ...a.caves.map(c => c.id)]));
        expect(area?.choices.filter(c => holds(c.revealWhen, stateOf({ areas: [{ open: true, visited: true }, { open: true }, {}, {}] }))).map(c => c.label)).toEqual(['Valley of Repose']);
    });

    it('PIKTWO-79: each page says how many areas and caves it lives in, and names none', () => {
        const facts = Object.values(creatureFacts()).filter(c => c.name !== undefined);
        const where = (name: string): readonly string[] | undefined => facts.find(c => c.name === name)?.where;
        expect(where('Burrowing Snagret')).toEqual(['Lives above ground in 2 areas, and down 3 caves.']);
        expect(where('Bulborb Larva')).toEqual(['Lives down one cave.']);
        expect(where('Toady Bloyster')).toEqual(['Lives above ground in one area.']);
        const names = AREAS.flatMap(a => [a.name, ...a.caves.map(c => c.name)]);
        expect(facts.filter(c => c.where?.length !== 1 || names.some(name => c.where?.[0]?.includes(name)))).toEqual([]);
    });

    it('PIKTWO-59: the story grows as he plays it, and says who is who', () => {
        const told = (f: FakePikmin2): number => refTitles(stateOf(f), 'story').length;
        expect(told({ areas: NOWHERE, onions: 0, met: 0 })).toBe(0);
        expect(told({ areas: landed, onions: 7, met: ALL_MET, pokos: 5000, treasures: [['treasure', 47]] })).toBe((reference.find(r => r.id === 'story')?.entries.length ?? 0) - 1);
        expect(refTitles(stateOf({ areas: NOWHERE }), 'before')).toHaveLength(2);
        expect(refTitles(stateOf({ areas: NOWHERE }), 'people')).toEqual(['Captain Olimar', 'Louie', 'The ship', 'The president']);
    });

    it('PIKTWO-60: the game’s own screen and a captain’s moves are told, a spray’s and a purple one’s once he has them', () => {
        expect(refTitles(stateOf({}), 'screen_sometimes')).toEqual(['The ring and the arrow on the ground', 'Two numbers over something carried', 'A circle over a creature']);
        expect(refTitles(stateOf({ treasures: [['kit', 8]] }), 'screen_sometimes')).toContain('The dial with a needle');
        const moves = (f: FakePikmin2) => (reference.find(r => r.id === 'moves')?.entries ?? []).filter(r => holds(r.revealWhen, stateOf(f)));
        const early = moves({ met: BASIC });
        expect(early.map(r => `${r.title} ${r.summary} ${(r.sequence ?? []).join(' ')}`).join(' ')).not.toMatch(/purple|spray|Control Pad/i);
        expect(moves({ met: ALL_MET, sprays: [{ count: 1, berries: 0 }, { count: 1, berries: 0 }] })).toHaveLength(early.length + 3);
    });

    it('PIKTWO-75: what is in the way says who gets past it, ticked once he has them; gas only once he has met who stands it', () => {
        const ways = reference.find(r => r.id === 'way_on')?.entries ?? [];
        const open = (f: FakePikmin2): string[] => ways.filter(w => w.done !== undefined && holds(w.done, stateOf(f))).map(w => w.title);
        expect(ways.filter(w => !/Pikmin/.test(w.needsText ?? '')).map(w => w.title)).toEqual([]);
        expect(open({ onions: 0, met: 0 })).toEqual([]);
        expect(open({ onions: 0b010, met: 0 })).toEqual(['White gate', 'Black gate', 'A bridge or ramp not yet built', 'Paper bag', 'Seesaw block', 'Jets of fire']);
        expect(open({ onions: 7, met: ALL_MET })).toHaveLength(ways.length);
        expect(refTitles(stateOf({ met: BASIC }), 'way_on')).toHaveLength(ways.length - 1);
        expect(JSON.stringify(ways.filter(w => w.revealWhen === undefined))).not.toMatch(/white Pikmin|purple/i);
    });

    it('PIKTWO-76: each move shows its buttons, and its words go on from them', () => {
        const moves = reference.find(r => r.id === 'moves')?.entries ?? [];
        expect(moves.filter(({ sequence = [] }) => !sequence.some(button => /(Button|C-Stick|Control Pad)$/.test(button))).map(m => m.title)).toEqual([]);
        /* said once: the words under the buttons go on from them */
        expect(moves.filter(({ summary = '' }) => /Button|C-Stick|Control Pad/.test(summary)).map(m => m.title)).toEqual([]);
    });

    it('PIKTWO-68: of the two numbers over a load, the upper is how many it takes, wherever they are told', () => {
        const told = reference.flatMap(r => r.entries).flatMap(e => [`${e.title}: ${e.summary}`, ...(e.notes ?? [])]).filter(line => /two numbers/i.test(line));
        expect(told).toHaveLength(2);
        for (const line of told) expect(line).toMatch(/upper one is how many it takes, the lower how many are at it/);
    });
});
