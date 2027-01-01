import { actorFilterEntryProblems, ActorNotesFileSchema, actorLabelToSlug, checkCatalogue, evaluate, findNextStep, getCounterView, spoilerProblems, themeProblems, type Condition } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { PAGE, SCREEN } from './addresses.js';
import { BIG_ONES, CREATURES } from './creatures.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { buildCreatureNotes, CREATURE_PAGES, creatureFacts, CREATURES as CREATURE_LIST } from './guide/creature-notes.js';
import { reference } from './guide/manual.js';
import { bringLine, PART_NOTES } from './guide/part-notes.js';
import { SURPRISES } from './met.js';
import { catalogue, pikminPack } from './pack.js';
import { PARTS } from './parts.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { pikminState, readPikminRaw } from './source.js';
import { AREAS } from './stages.js';

const stateOf = (f: FakePikmin) => {
    const raw = readPikminRaw(fakePikminMemory(fakePikminMem1(f)));
    if (!raw) throw new Error('no read');
    return pikminState(raw, 1);
};
const told = (f: FakePikmin): string[] => pikminPack.describeState?.(stateOf(f)) ?? [];

describe('the pack', () => {
    it('is one the core takes, in a theme that reads', () => {
        expect(checkCatalogue(catalogue)).toEqual([]);
        expect(spoilerProblems(catalogue)).toEqual([]);
        expect(themeProblems(pikminPack.theme ?? {})).toEqual([]);
    });

    it('PIKMIN-46: of the two numbers over a load, the upper is how many it takes', () => {
        const told = reference.flatMap(r => r.entries).flatMap(e => [`${e.title}: ${e.summary}`, ...(e.notes ?? [])]).filter(line => /two numbers/i.test(line));
        expect(told).toHaveLength(2);
        for (const line of told) expect(line).toMatch(/upper one is how many it takes, the lower how many are at it/);
    });

    it('PIKMIN-26: every number read has its counter, and Inventory shows each once', () => {
        const read = Object.keys(stateOf({ onions: 0b111 }).counters ?? {}).sort();
        expect(read).toEqual(catalogue.counters.map(c => c.id).sort());
        const row = (catalogue.counterRow ?? []).flatMap(c => (c.kind === 'count' ? [c.counter] : []));
        const shown = [...row, ...catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []))];
        expect(shown.filter((id, i) => shown.indexOf(id) !== i)).toEqual([]);
        expect(shown).not.toContain('day');
        /* the line at the top says the day (PIKMIN-59) */
        expect([...shown, 'day', 'health', 'healthMax'].sort()).toEqual(read);
    });

    it('has a switch for every kind of pin the maps carry, and no other', () => {
        expect(catalogue.pinCategories?.map(c => c.id).sort()).toEqual(Object.values(PIN_CATEGORIES).sort());
    });

    /* the rows of every area: the walkthrough's chapters for the parts he needs, side missions for the rest */
    const rowsOf = (f: FakePikmin) => {
        const state = stateOf(f);
        const now = <T extends { when?: Condition }>(rows: readonly T[]): T[] => rows.filter(m => m.when === undefined || evaluate(m.when, state, {}) === 'met');
        const needed = now(catalogue.walkthrough?.chapters ?? []).filter(c => c.id !== 'next').flatMap(c => now(c.steps).map(s => ({ id: s.id, under: c.title, title: s.title, told: s.text, side: false })));
        return [...needed, ...now(catalogue.missions).map(m => ({ id: m.id, under: m.section, title: m.title, told: `${m.needsText} ${m.detail}`, side: m.group === 'side' }))];
    };

    it('PIKMIN-34: Missions has each part once, under its area, and only of areas he has been to', () => {
        const rows = rowsOf({ stage: 4, left: [0, 1, 2, 3].map(stage => ({ stage })) });
        expect(rows.map(m => m.id.replace(/_.*/, '')).sort()).toEqual(PARTS.map(p => p.id).sort());
        expect(rows.filter(m => m.side).map(m => m.id.replace(/_.*/, '')).sort()).toEqual(PARTS.filter(p => p.optional).map(p => p.id).sort());
        expect(rowsOf({ stage: 0 }).map(m => [m.under, m.title])).toEqual([['The Impact Site', 'Ship part in the hollow behind the box'], ['The Impact Site', 'Ship part in a shell in the pond, past the big stump']]);
        for (const m of rows) expect(m.told).toMatch(/\d+ (?:blue |yellow |red )?Pikmin/);
    });

    it('PIKMIN-34: what he can do now comes after the areas, so the page has none of them "still ahead"', () => {
        expect(catalogue.walkthrough?.chapters.map(c => [c.id, c.optional === true]).at(-1)).toEqual(['next', false]);
        expect(catalogue.walkthrough?.chapters.slice(0, -1).every(c => c.optional)).toBe(true);
    });

    it('PIKMIN-34: it goes by its name once seen, and says so when it was put down on the way', () => {
        const row = (f: FakePikmin, id = 'uf01') => rowsOf({ stage: 1, ...f }).filter(m => m.id.startsWith(id));
        expect(row({}).map(m => m.title)).toEqual(['Ship part on a rise behind a stone wall, near where the yellow Onion waits']);
        expect(row({ seen: ['uf01'] }).map(m => m.title)).toEqual(['Whimsical Radar']);
        const moved = (id: string): FakePikmin => ({ seen: [id], lying: [{ id, at: [500, 0, 0], from: [0, 0, 0] }] });
        expect(row(moved('uf01')).map(m => m.title)).toEqual(['Whimsical Radar, lying in the open']);
        const [side, ...more] = row(moved('un04'), 'un04');
        expect(more).toEqual([]);
        expect(side?.told).toMatch(/^30 Pikmin .*The ship can fly without this one\. It lies where it was dropped or put down/);
    });

    it('PIKMIN-34: nothing told of an unseen part names one, and nothing names a day to do it on', () => {
        const names = new RegExp(PARTS.map(p => p.name.replace(/[^\w ]/g, '.')).join('|'));
        const unseen = [...catalogue.missions, ...(catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [])].filter(m => m.id.endsWith('_unseen'));
        expect(unseen).toHaveLength(60);
        for (const m of unseen) expect(JSON.stringify(m)).not.toMatch(names);
        /* nor half of one: "the engine", "the rotor" */
        const half = new Set(PARTS.flatMap(p => p.name.toLowerCase().split(/[^a-z-]+/)).filter(word => word.length > 3));
        for (const { id, where, how, home } of PART_NOTES) expect([id, `${where} ${how} ${home}`.toLowerCase().split(/[^a-z-]+/).filter(word => half.has(word))]).toEqual([id, []]);
        /* what waits on the stump comes with a day of its own: that is no plan for him */
        expect(JSON.stringify([catalogue.missions, catalogue.walkthrough]).replaceAll('From day 8 on something big waits', '')).not.toMatch(/\bday \d/i);
    });

    it('PIKMIN-35: every part says how many it takes, of which colours', () => {
        expect(Object.fromEntries(PART_NOTES.map(p => [p.id, bringLine(p)]))).toEqual({
            ust5: '20 Pikmin of any colour',
            un12: '20 blue Pikmin, and some yellow ones',
            ust4: '40 Pikmin of any colour',
            uf01: '20 Pikmin of any colour, with some yellow among them',
            un07: '30 Pikmin of any colour, with some yellow among them',
            un04: '30 Pikmin of any colour, with some yellow among them',
            un01: '30 Pikmin of any colour',
            uf05: '30 Pikmin of any colour, with some yellow and some blue among them',
            uf06: '15 Pikmin of any colour, with some yellow and 10 blue among them',
            uf07: '20 Pikmin of any colour, with some blue among them',
            uf10: '15 blue Pikmin',
            un02: '25 Pikmin of any colour, with some red among them',
            un05: '15 Pikmin of any colour',
            un09: '25 Pikmin of any colour',
            ust3: '40 blue Pikmin',
            uf08: '15 yellow Pikmin, and 15 red and some blue ones',
            un13: '20 blue Pikmin, and 20 red ones',
            uf09: '30 red Pikmin',
            uf03: '20 red Pikmin, and some yellow ones',
            un08: '20 blue Pikmin',
            un10: '30 Pikmin of any colour, with some blue among them',
            uf02: '20 blue Pikmin',
            ust2: '50 Pikmin of any colour, with some blue among them',
            un14: '10 yellow Pikmin',
            un06: '30 Pikmin of any colour, with some yellow among them',
            un03: '25 Pikmin of any colour, with some yellow among them',
            ust1: '30 Pikmin of any colour, with some yellow among them',
            uf04: '20 blue Pikmin, and some yellow ones',
            uf11: '15 blue Pikmin, and some yellow ones',
            un11: '40 Pikmin of any colour, with 10 red, some yellow and some blue among them',
        });
    });

    it('PIKMIN-39: he reads that the ship needs 25 parts by day 30, and at each of the other five that it can do without', () => {
        const { counters } = stateOf({ parts: ['ust5', 'un04', 'uf01'] });
        expect(counters).toMatchObject({ needed: 2, parts: 3 });
        expect(catalogue.counters.find(c => c.id === 'needed')).toMatchObject({ max: 25 });
        expect(JSON.stringify(catalogue.reference)).toMatch(/needs 25 of them to fly home, by the end of day 30/);
        const rows = [...catalogue.missions.map(m => ({ id: m.id, told: m.detail })), ...(catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? []).map(s => ({ id: s.id, told: s.text }))];
        for (const { id, optional } of PARTS) {
            const told = rows.filter(r => r.id.replace(/^next_/, '').replace(/_.*/, '') === id);
            expect(told.length).toBeGreaterThanOrEqual(6);
            for (const r of told) expect([r.id, r.told?.startsWith('The ship can fly without this one.')]).toEqual([r.id, optional === true]);
        }
    });

    it('PIKMIN-36: Next is the one step the reader picked, with its place on the Map', () => {
        const nextOf = (f: FakePikmin) => catalogue.walkthrough && findNextStep(catalogue.walkthrough, stateOf(f), {})?.step;
        const red40 = [[0, 0, 0, 0], [40, 0, 0, 0], [0, 0, 0, 0]] as const;
        expect(nextOf({ stage: 0, outside: red40 })).toMatchObject({ title: 'Ship part in the hollow behind the box', locationId: 'impact-site', pinId: 'ust5_unseen' });
        expect(nextOf({ stage: 0, outside: red40, seen: ['ust5'] })).toMatchObject({ title: 'Main Engine', pinId: 'ust5' });
        expect(nextOf({ stage: 0, open: 1 })).toMatchObject({ title: 'Find the Red Onion', pinId: 'red-onion' });
        expect(nextOf({ stage: 0, open: 1, outside: [[0, 0, 0, 0], [3, 0, 0, 0], [0, 0, 0, 0]] })).toMatchObject({ title: 'Grow more red Pikmin', pinId: 'red-onion' });
        expect(nextOf({ stage: 0, outside: red40, parts: ['ust5', 'un12'] })).toMatchObject({ title: 'The Forest of Hope next' });
        expect(nextOf({ stage: 0, parts: ['ust5'], onions: 0b010, open: 0b11, outside: red40, screen: SCREEN.areas })).toMatchObject({ title: 'Land in the Forest of Hope' });
        expect(nextOf({ stage: 1, onions: 0b010, outside: red40 })).toMatchObject({ title: 'Find the Yellow Onion', locationId: 'forest-of-hope', pinId: 'yellow-onion-waiting' });
        expect(nextOf({ onions: 0b111, screen: SCREEN.areas })).toMatchObject({ title: 'A day for growing Pikmin' });
    });

    /* the rows of "Ship parts": what is counted, and by name */
    const listed = (f: FakePikmin) => {
        const state = stateOf(f);
        const holds = (c: Condition | undefined) => c === undefined || evaluate(c, state, {}) === 'met';
        return (catalogue.collectibles[0]?.entries ?? []).filter(e => holds(e.when)).map(e => ({ id: e.id, area: e.locationName, name: holds(e.revealWhen) ? e.name : undefined, done: holds(e.collectedBy) }));
    };

    it('PIKMIN-42: the list says how many parts are left in each area he has been to, and names only those he has seen', () => {
        const first = listed({ stage: 1, left: [{ stage: 0 }], parts: ['ust5'], seen: ['ust5', 'uf01'] });
        expect(first.filter(e => e.area === 'The Impact Site')).toHaveLength(2);
        expect(first.filter(e => e.area === 'The Forest of Hope')).toHaveLength(8);
        expect(first).toHaveLength(10);
        expect(first.filter(e => e.done).map(e => e.id)).toEqual(['left-ust5']);
        expect(first.flatMap(e => e.name ?? [])).toEqual(['Main Engine', 'Whimsical Radar']);
        expect(listed({ stage: 4, left: [0, 1, 2, 3].map(stage => ({ stage })) }).map(e => e.id).sort()).toEqual(PARTS.map(p => `left-${p.id}`).sort());
    });

    it('PIKMIN-43: the story so far tells only what he has done', () => {
        const story = (f: FakePikmin) => open(f).filter(id => id.startsWith('story-')).map(id => id.slice('story-'.length));
        expect(story({ stage: 0, onions: 0b010 })).toEqual(['before']);
        expect(story({ stage: 1, onions: 0b010, parts: ['ust5'] })).toEqual(['before', 'first-day', 'forest']);
        expect(story({ stage: 2, onions: 0b110, parts: ['ust5'], left: [{ stage: 1 }] })).toEqual(['before', 'first-day', 'forest', 'yellow', 'navel']);
        const needed = PARTS.filter(p => !p.optional).map(p => p.id);
        const late = { stage: 3, onions: 0b111, left: [{ stage: 1 }, { stage: 2 }] };
        expect(story({ ...late, parts: needed })).toEqual(['before', 'first-day', 'forest', 'yellow', 'navel', 'blue', 'half', 'spring', 'ready']);
        /* 25 aboard, and not the ones it needs */
        expect(story({ ...late, parts: PARTS.map(p => p.id).slice(5) })).not.toContain('ready');
        expect(story({ ...late, stage: 4, left: [...late.left, { stage: 3 }], parts: PARTS.map(p => p.id) }).at(-1)).toBe('whole');
    });

    it('PIKMIN-45: each creature the Map draws has a card that says how to beat it', () => {
        const [made] = [buildCreatureNotes()].map(o => (o.kind === 'notes' ? ActorNotesFileSchema.parse(JSON.parse(o.json)) : undefined));
        const creatures = [...CREATURES.keys()].map(kind => ({ kind, at: [0, 0, 0] as const }));
        const big = [...BIG_ONES.keys()].map(list => ({ list, at: [0, 0, 0] as const }));
        const enemies = stateOf({ creatures, big, pages: Object.fromEntries(Object.values(PAGE).map(p => [p, 1 as const])) }).enemies ?? [];
        expect(enemies).toHaveLength(creatures.length + big.length);
        for (const e of enemies) expect([e.label, made?.actors[e.notes ?? '']?.tip?.length]).toEqual([e.label, expect.any(Number)]);
        /* a boss's pin finds its card by its name */
        for (const { id } of SURPRISES) expect(Object.keys(made?.actors ?? {})).toContain(actorLabelToSlug(CREATURE_PAGES.find(p => p.id === id)?.title ?? ''));
    });

    /* what Ref shows: each entry he may see, with the lines of it he may see */
    const shown = (f: FakePikmin) => {
        const state = stateOf(f);
        const met = (when: Condition | undefined) => when === undefined || evaluate(when, state, {}) === 'met';
        const creatures = CREATURE_PAGES.flatMap(({ id, title }) => {
            const { name, seenWhen, where, tip } = creatureFacts()[actorLabelToSlug(title)] ?? {};
            return name !== undefined && met(seenWhen) ? [{ id, title: name, summary: tip, where: where?.join(' '), rows: undefined, revealWhen: undefined }] : [];
        });
        return [...creatures, ...catalogue.reference.flatMap(s => s.entries).filter(e => met(e.revealWhen)).map(e => ({ ...e, revealWhen: undefined, rows: e.rows?.filter(r => met(r.revealWhen)).map(r => ({ ...r, revealWhen: undefined })) }))];
    };
    const open = (f: FakePikmin) => shown(f).map(e => e.id);
    const everywhere = AREAS.map(a => a.stage);

    it('PIKMIN-37: Ref has the colours from the start, and an ordinary creature once he has been where it lives', () => {
        const first = open({ stage: 0, day: 1, onions: 0b010 });
        expect(first).toEqual(expect.arrayContaining(['controls', 'red', 'yellow', 'blue', 'clamclamp']));
        for (const later of ['dwarf-bulborb', 'fiery-blowhog', 'candypop']) expect(first).not.toContain(later);
        for (const stage of [2, 3, 4]) expect(open({ stage })).toContain('candypop');
        expect(open({ stage: 1 })).toContain('honeywisp');
    });

    it('PIKMIN-37: one nobody expects waits until he has met it, or seen the part it held', () => {
        const held = { snagret: 'uf06', breadbug: 'un09', puffstool: 'uf09', 'long-legs': 'uf03', emperor: 'un11' };
        const surprises = [...Object.keys(held), 'goolix', 'mamuta', 'smoky-progg'];
        const all = { stage: 4, day: 30, left: everywhere.filter(s => s !== 4).map(stage => ({ stage })) };
        for (const id of surprises) expect(open(all)).not.toContain(id);
        for (const [id, part] of Object.entries(held)) expect(open({ ...all, seen: [part] }).filter(e => surprises.includes(e))).toEqual([id]);
        expect(open({ ...all, pages: { 40: 1 } }).filter(e => surprises.includes(e))).toEqual(['goolix']);
    });

    it('PIKMIN-37: it names no area he has not been to', () => {
        const every = Object.fromEntries(Object.values(PAGE).map(page => [page, 2 as const]));
        for (const { name, stage } of AREAS) {
            const others = everywhere.filter(s => s !== stage);
            const here = others[0] ?? 0;
            const missing = shown({ stage: here, left: others.filter(s => s !== here).map(s => ({ stage: s })) });
            expect([name, missing.filter(e => JSON.stringify(e).includes(name)).map(e => e.id)]).toEqual([name, []]);
            expect(JSON.stringify(shown({ stage, pages: every }))).toContain(name);
        }
    });

    it('PIKMIN-49: the creatures can be picked by area, where he is first, and those nobody expects by themselves', () => {
        const facts = Object.values(creatureFacts()).filter(c => c.name !== undefined);
        expect(facts).toHaveLength(CREATURE_PAGES.length);
        expect(actorFilterEntryProblems(CREATURE_LIST.filters, { actors: creatureFacts() })).toEqual([]);
        expect(facts.filter(c => (c.filters?.area ?? []).length === 0).map(c => c.name)).toEqual([]);
        expect(facts.filter(c => c.filters?.kind).map(c => c.name).sort()).toEqual(SURPRISES.map(s => CREATURE_PAGES.find(p => p.id === s.id)?.title).sort());
        const [area] = CREATURE_LIST.filters ?? [];
        expect(area?.startsOnHere).toBe(true);
        expect(area?.choices.map(c => c.locationIds)).toEqual(AREAS.map(a => [a.id]));
        const state = stateOf({ stage: 1, left: [{ stage: 0 }] });
        expect(area?.choices.filter(c => c.revealWhen && evaluate(c.revealWhen, state, {}) === 'met').map(c => c.label)).toEqual(['The Impact Site', 'The Forest of Hope']);
    });

    it('PIKMIN-50: the screen, the moves with their buttons and who is who are told from the start', () => {
        const section = (id: string) => catalogue.reference.find(s => s.id === id)?.entries ?? [];
        expect(section('on_screen').length).toBeGreaterThan(6);
        expect(section('moves').length).toBeGreaterThan(8);
        expect(section('people').map(e => e.title)).toEqual(['Captain Olimar', 'The Pikmin', 'The Onions', 'The Dolphin', 'His family']);
        const late = [...AREAS.slice(1).map(a => a.name), ...SURPRISES.map(s => CREATURE_PAGES.find(p => p.id === s.id)?.title ?? ''), ...PARTS.map(p => p.name)];
        const said = JSON.stringify(['on_screen', 'moves', 'people'].map(section));
        expect(late.filter(name => said.includes(name))).toEqual([]);
        const shownIn = new Set(catalogue.manual?.sections.flatMap(s => ['ref' in s ? s.ref : '', 'soFar' in s ? s.soFar : '']));
        expect(catalogue.reference.filter(s => !shownIn.has(s.id)).map(s => s.id)).toEqual([]);
    });

    it('PIKMIN-43: what came before the game is told from the start', () => {
        const before = catalogue.manual?.sections.flatMap(s => (s.kind === 'story' ? [s.ref] : []))[0];
        const told = catalogue.reference.find(r => r.id === before)?.entries ?? [];
        expect(told.map(e => e.revealWhen)).toEqual([undefined]);
        expect(told[0]?.summary?.length).toBeGreaterThan(40);
    });

    it('PIKMIN-58: what is in the way says who gets him past it, and ticks each once he has them', () => {
        const ways = catalogue.reference.find(r => r.id === 'way_on')?.entries ?? [];
        const open = (onions: number): string[] => ways.filter(w => w.done !== undefined && evaluate(w.done, stateOf({ onions }), {}) === 'met').map(w => w.title);
        expect(ways.filter(w => !/Pikmin/.test(w.needsText ?? '')).map(w => w.title)).toEqual([]);
        expect(ways).toHaveLength(8);
        expect(open(0)).toEqual([]);
        expect(open(0b010)).toEqual(['Soft wall', 'Hard wall', 'A bridge or ramp not yet built', 'Box to push', 'Jets of fire']);
        expect(open(0b111)).toHaveLength(ways.length);
    });

    it('PIKMIN-59: Inventory opens with the day, and has no such line in the menus', () => {
        const line = (f: FakePikmin) => pikminPack.ui?.statusStrip?.(stateOf(f));
        expect(line({ day: 12, parts: ['ust5', 'uf01'] })).toEqual({ label: 'Day 12 of 30', icon: 'day' });
        expect(line({ at: null, screen: SCREEN.files })).toBeNull();
    });

    it('PIKMIN-60: each move shows its buttons, and its words go on from them', () => {
        const moves = catalogue.reference.find(r => r.id === 'moves')?.entries ?? [];
        expect(moves.filter(({ sequence = [] }) => !sequence.some(button => /(Button|C-Stick|Control Pad)$/.test(button))).map(m => m.title)).toEqual([]);
        /* said once: the words under the buttons go on from them */
        expect(moves.filter(({ summary = '' }) => /Button|C-Stick|Control Pad/.test(summary)).map(m => m.title)).toEqual([]);
    });

    it('PIKMIN-51: the chat asks about the day he is in, and nothing in the menus', () => {
        const asked = (f: FakePikmin) => catalogue.chips.filter(c => c.when === undefined || evaluate(c.when, stateOf(f), {}) === 'met').map(c => c.id);
        expect(asked({ stage: 1, day: 5 })).toEqual(['what-now', 'whom-to-bring', 'in-time', 'beat-it', 'grow']);
        expect(asked({ stage: 0, day: 1 })).not.toContain('in-time');
        expect(asked({ at: null, screen: SCREEN.files })).toEqual([]);
        const told = (pages: FakePikmin['pages']) => pikminPack.describeState?.(stateOf({ creatures: [{ kind: 4, at: [0, 0, 0] }, { kind: 4, at: [5, 0, 0] }, { kind: 24, at: [9, 0, 0] }], ...(pages ? { pages } : {}) })) ?? [];
        expect(told(undefined).at(-1)).toBe('Creatures in this area: Spotty Bulborb (2)');
        expect(told({ [PAGE.mamuta]: 1 }).at(-1)).toBe('Creatures in this area: Spotty Bulborb (2), Mamuta');
    });

    it('PIKMIN-55: with a question go where he is, his health, the day, what he has on him and at home, and the step that is next', () => {
        const s = stateOf({ stage: 1, day: 3, health: 25, onions: 0b010, parts: ['ust5', 'uf01'], left: [{ stage: 0 }], inside: [[0, 0, 0], [5, 6, 7], [0, 0, 0]], outside: [[0, 0, 0, 0], [30, 0, 0, 0], [0, 0, 0, 0]] });
        expect(s.locationId).toBe('forest-of-hope');
        expect(pikminPack.describeState?.(s)).toEqual(['In The Forest of Hope', 'Day 3 of 30, with 2 of 30 ship parts', 'Red Pikmin: 30 outside, 18 in the Onion']);
        const numbers = Object.fromEntries(catalogue.counters.flatMap(c => { const view = getCounterView(c, s); return view ? [[c.label, view.text]] : []; }));
        expect(numbers).toMatchObject({ Health: '25%', 'Red outside': '30', 'Red in the Onion': '18', 'Red flowers': '7' });
        expect(Object.keys(numbers)).toContain('Left of today');
        expect(Object.keys(numbers).filter(label => /Blue|Yellow/.test(label))).toEqual([]);
        expect(catalogue.walkthrough && findNextStep(catalogue.walkthrough, s, {})?.step.title).toBeTruthy();
    });

    it('PIKMIN-27: tells the AI the area, the day, the parts and the Pikmin', () => {
        expect(told({ day: 3, parts: ['ust5', 'uf01'], inside: [[0, 0, 0], [5, 0, 1], [0, 0, 0]], outside: [[0, 0, 0, 0], [10, 2, 0, 0]] })).toEqual([
            'In The Forest of Hope',
            'Day 3 of 30, with 2 of 30 ship parts',
            'Red Pikmin: 12 outside, 6 in the Onion',
        ]);
        expect(told({ challenge: true })[1]).toBe('Red Pikmin: 0 outside');
        expect(told({ at: null })).toEqual(['Loading The Forest of Hope']);
        expect(told({ screen: SCREEN.files })).toEqual(['In the menus']);
    });
});
