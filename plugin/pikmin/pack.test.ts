import { checkCatalogue, evaluate, findNextStep, spoilerProblems, themeProblems, type Condition } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { SCREEN } from './addresses.js';
import { fakePikminMem1, fakePikminMemory, type FakePikmin } from './fixtures/fake-pikmin.js';
import { bringLine, notesOf } from './guide/part-notes.js';
import { catalogue, pikminPack } from './pack.js';
import { PARTS } from './parts.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { pikminState, readPikminRaw } from './source.js';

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

    it('PIKMIN-26: every number read has its counter, and Inventory shows each once', () => {
        const read = Object.keys(stateOf({ onions: 0b111 }).counters ?? {}).sort();
        expect(read).toEqual(catalogue.counters.map(c => c.id).sort());
        const row = (catalogue.counterRow ?? []).flatMap(c => (c.kind === 'count' ? [c.counter] : []));
        const shown = [...row, ...catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []))];
        expect(shown.filter((id, i) => shown.indexOf(id) !== i)).toEqual([]);
        expect([...shown, 'health', 'healthMax'].sort()).toEqual(read);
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
        expect(row(moved('uf01')).map(m => m.title)).toEqual(['Whimsical Radar, left on the way']);
        const [side, ...more] = row(moved('un04'), 'un04');
        expect(more).toEqual([]);
        expect(side?.told).toMatch(/It has been carried some of the way/);
    });

    it('PIKMIN-34: nothing told of an unseen part names one, and nothing names a day to do it on', () => {
        const names = new RegExp(PARTS.map(p => p.name.replace(/[^\w ]/g, '.')).join('|'));
        const unseen = [...catalogue.missions, ...(catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [])].filter(m => m.id.endsWith('_unseen'));
        expect(unseen).toHaveLength(60);
        for (const m of unseen) expect(JSON.stringify(m)).not.toMatch(names);
        expect(JSON.stringify([catalogue.missions, catalogue.walkthrough])).not.toMatch(/\bday \d/i);
    });

    it('says what to bring as one would', () => {
        expect(['ust4', 'uf01', 'ust3', 'un12', 'uf08', 'un11'].map(id => notesOf(id)).flatMap(p => (p ? [bringLine(p)] : []))).toEqual([
            '40 Pikmin of any colour',
            '20 Pikmin of any colour, some of them yellow',
            '40 blue Pikmin',
            '20 blue Pikmin, and some yellow ones',
            '15 yellow Pikmin, and some red and blue ones',
            '40 Pikmin of any colour, some of them red, yellow and blue',
        ]);
    });

    it('PIKMIN-36: Next is the one step the reader picked, with its place on the Map', () => {
        const nextOf = (f: FakePikmin) => catalogue.walkthrough && findNextStep(catalogue.walkthrough, stateOf(f), {})?.step;
        const red40 = [[0, 0, 0, 0], [40, 0, 0, 0], [0, 0, 0, 0]] as const;
        expect(nextOf({ stage: 0, outside: red40 })).toMatchObject({ title: 'Ship part in the hollow behind the box', locationId: 'impact-site', pinId: 'ust5_unseen' });
        expect(nextOf({ stage: 0, outside: red40, seen: ['ust5'] })).toMatchObject({ title: 'Main Engine', pinId: 'ust5' });
        expect(nextOf({ stage: 0 })).toMatchObject({ title: 'Grow more Pikmin' });
        expect(nextOf({ stage: 0, parts: ['ust5', 'un12'] })).toMatchObject({ title: 'Another area' });
    });

    it('PIKMIN-37: Ref has the colours from the start, and a creature once he has been where it lives', () => {
        const open = (f: FakePikmin) => catalogue.reference.flatMap(s => s.entries).filter(e => !e.revealWhen || evaluate(e.revealWhen, stateOf(f), {}) === 'met').map(e => e.id);
        const first = open({ stage: 0, day: 1, onions: 0b010 });
        expect(first).toEqual(expect.arrayContaining(['controls', 'red', 'yellow', 'blue', 'clamclamp']));
        for (const later of ['goolix', 'puffstool', 'emperor']) expect(first).not.toContain(later);
        expect(open({ stage: 2, onions: 0b111 })).toEqual(expect.arrayContaining(['puffstool']));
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
