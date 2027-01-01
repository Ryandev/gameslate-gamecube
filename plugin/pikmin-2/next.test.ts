import { evaluate, filterHintGraph, HintGraphSchema, type Condition, type GameState, type WalkthroughStep } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import hintsFile from '../registry/games/pikmin-2/hints.json';
import { STATE } from './addresses.js';
import { fakePikmin2Mem1, fakePikmin2Memory, type FakePikmin2 } from './fixtures/fake-pikmin-2.js';
import { hintFile } from '../pikmin/guide/both-games.js';
import { pikmin2HintGraph } from './hint-graph.js';
import { canEnter, canFetch, NEXT_FLAGS, ONION_WAITS, pickNext, strength, type Now, type Pikmin } from './next.js';
import { CAVE_NEEDS, TREASURE_HELPERS } from './guide/next-needs.js';
import { CAVE_NOTES } from './guide/cave-notes.js';
import { TREASURE_NOTES } from './guide/treasure-notes.js';
import { walkthrough } from './guide/walkthrough.js';
import { readPikmin2Raw } from './read.js';
import { pikmin2State } from './source.js';
import { AREAS, COLOURS, ONION_COLOURS } from './stages.js';
import { GROUND_TREASURES } from './treasures.js';

const stateOf = (f: FakePikmin2): GameState => {
    const raw = readPikmin2Raw(fakePikmin2Memory(fakePikmin2Mem1(f)));
    if (!raw) throw new Error('no read');
    return pikmin2State(raw, 1);
};
const holds = (c: Condition | undefined, s: GameState): boolean => c === undefined || evaluate(c, s) === 'met';
const next = (f: FakePikmin2): string[] => Object.entries(stateOf(f).flags).flatMap(([flag, on]) => (on && NEXT_FLAGS.includes(flag) ? [flag] : []));
const none: Pikmin = { blue: 0, red: 0, yellow: 0, purple: 0, white: 0 };

/* the areas he has been to, the first so many of them, with nothing found down their caves */
const been = (many: number, found: 'nothing' | 'all' = 'nothing') => AREAS.map((a, i) => ({ open: i < many, visited: i < many, caves: a.caves.map((c): [number, number] => (found === 'all' ? [2, c.treasures] : [0, 0])) }));
/* in the game's own order: blue, red, yellow, purple, white */
const [BLUE, RED, YELLOW] = [1, 2, 4];
const ground = GROUND_TREASURES.map(({ list, index }): [typeof list, number] => [list, index]);
const steps = walkthrough.chapters.flatMap(c => c.steps);
const nextSteps = walkthrough.chapters.find(c => c.id === 'next')?.steps ?? [];
const shown = (all: readonly WalkthroughStep[], s: GameState): WalkthroughStep[] => all.filter(step => holds(step.when, s));

describe('Next', () => {
    it('PIKTWO-53: on the first day the Onion, then what the Pikmin he has can do, what opens an area first', () => {
        expect(next({ course: 0, day: 1, areas: been(1), onions: 0, met: 0, alive: [], inside: [] })).toEqual(['next-onion-red']);
        expect(next({ course: 0, areas: been(1), onions: RED, met: RED, alive: [0, 25], inside: [] })).toEqual(['next-cave-emergence-cave']);
        expect(next({ course: 0, areas: been(1), onions: RED, met: RED, alive: [0, 15], inside: [] })).toEqual(['next-grow-red']);
    });

    it('PIKTWO-53: down a cave it is that cave, and with everything on the ship nothing', () => {
        expect(next({ course: 0, cave: ['t_01', 1], areas: been(1), onions: RED, met: RED, alive: [0, 25] })).toEqual(['next-down-emergence-cave']);
        expect(next({ course: 0, areas: been(4, 'all'), onions: 7, met: 31, alive: [20, 20, 20, 20, 20], treasures: ground })).toEqual([]);
    });

    it('PIKTWO-53: a place that is no use now names the one that is, in words of its own on the choice of areas', () => {
        const done = { areas: been(2).map((a, i) => (i === 0 ? { ...a, caves: AREAS[0]?.caves.map((c): [number, number] => [2, c.treasures]) } : a)), onions: RED, met: RED, inside: [] as [number, number, number][], treasures: ground.filter((_, i) => i < 7) };
        expect(next({ ...done, course: 0, alive: [0, 40] })).toEqual(['next-area-awakening-wood']);
        expect(next({ ...done, state: STATE.select, alive: [], inside: [[0, 0, 0], [40, 0, 0]] })).toEqual(['next-landing-awakening-wood']);
        expect(next({ ...done, state: STATE.select, alive: [], inside: [[0, 0, 0], [3, 0, 0]] })).toEqual(['next-grow-choosing']);
    });

    it('PIKTWO-53: too few for anything left: the colour to grow is the one he has fewest of', () => {
        expect(next({ course: 1, areas: been(2), onions: 7, met: 7, alive: [1, 1], inside: [] })).toEqual(['next-grow-yellow']);
        expect(next({ course: 0, areas: been(1), onions: 0, met: 0, alive: [], inside: [], treasures: [] })).not.toContain('next-grow');
    });

    /* all four areas open and every Onion his, with one thing left */
    const oneLeft = (left: string, has: Pikmin): Now => ({
        area: AREAS[1], cave: undefined, open: new Set(AREAS.map(a => a.id)), onions: new Set(ONION_COLOURS), has,
        onShip: id => id !== left, found: id => (id === left ? 0 : (AREAS.flatMap(a => a.caves).find(c => c.id === id)?.treasures ?? expect.fail(id))),
    });
    const plenty: Pikmin = { ...none, blue: 150, red: 150, yellow: 150 };

    it('PIKTWO-65: when only a colour without an Onion is missing, it is the flowers down a cave, not an Onion colour to grow', () => {
        const left = (index: number) => ({ course: 1, areas: been(4, 'all'), onions: 7, met: 31, treasures: ground.filter(([list, i]) => list !== 'treasure' || i !== index), inside: [] });
        const step = (f: FakePikmin2) => shown(nextSteps, stateOf(f)).map(s => s.title);
        /* the heaviest above ground, and one that lies buried */
        expect(next({ ...left(76), alive: [150, 150, 150, 40, 5] })).toEqual(['next-flower-purple']);
        expect(step({ ...left(76), alive: [150, 150, 150, 40, 5] })).toEqual(['Get more purple Pikmin']);
        expect(next({ ...left(157), alive: [150, 150, 150, 40, 0] })).toEqual(['next-flower-white']);
        expect(step({ ...left(157), alive: [150, 150, 150, 40, 0] })).toEqual(['Get more white Pikmin']);
        expect(step({ ...left(157), alive: [150, 150, 150, 40, 0], met: 15 })).toEqual(['Get more of a kind that has no Onion']);
        /* the same on the choice of areas; and with too few to go down anywhere, some to grow first */
        expect(next({ ...left(76), state: STATE.select, alive: [], inside: [[150, 0, 0], [150, 0, 0], [150, 0, 0], [40, 0, 0]] })).toEqual(['next-flower-purple']);
        expect(next({ ...left(76), alive: [5, 5, 5] })).toEqual(['next-grow-blue']);
        /* the ones no Onion grows are none to throw in: 30 purple and no others grow some first */
        expect(next({ ...left(76), alive: [0, 0, 0, 30, 0] })).toEqual(['next-grow-blue']);
        expect(next({ ...left(76), alive: [0, 20, 0, 30, 0] })).toEqual(['next-flower-purple']);
        /* the colour to grow is one that helps, though he has fewer of another */
        expect(next({ ...left(77), alive: [0, 50, 9, 0, 0] })).toEqual(['next-grow-yellow']);
    });

    it('PIKTWO-65: what shuts the Pool, and a cave behind a bag too heavy for the rest, take purple ones', () => {
        expect(pickNext({ ...oneLeft('kit-11', { ...plenty, white: 5 }), open: new Set(['valley-of-repose', 'awakening-wood']) })).toBe('next-flower-purple');
        expect(pickNext(oneLeft('white-flower-garden', plenty))).toBe('next-flower-purple');
        /* a buried one, with the only white flowers he could use behind that bag */
        const both = oneLeft('treasure-157', plenty);
        expect(pickNext({ ...both, found: id => (id === 'white-flower-garden' ? 0 : both.found(id)) })).toBe('next-flower-purple');
    });

    it('PIKTWO-65: whatever is left, and whomever he starts with, doing what Next says comes to something to go for', () => {
        const all = [...TREASURE_NOTES.map(t => t.id), ...AREAS.flatMap(a => a.caves.map(c => c.id))];
        const starts: Pikmin[] = [none, plenty, { ...none, red: 25 }, { ...none, purple: 100 }, { ...plenty, purple: 40, white: 20 }, { ...plenty, blue: 0 }];
        for (const left of all)
            for (const start of starts) {
                let has = start;
                const told: string[] = [];
                for (let turn = 0; turn < COLOURS.length + 1; turn++) {
                    const flag = pickNext(oneLeft(left, has)) ?? expect.fail(left);
                    told.push(flag);
                    const colour = COLOURS.find(c => flag === `next-grow-${c}` || flag === `next-flower-${c}`);
                    if (!colour) break;
                    has = { ...has, [colour]: 100 };
                }
                expect(told.at(-1), `${left}: ${told.join(', ')}`).not.toMatch(/^next-(grow|flower)/);
                expect(new Set(told).size, `${left}: ${told.join(', ')}`).toBe(told.length);
            }
    });

    it('PIKTWO-54: whom a treasure and a cave take: strength for most, one colour where the way asks for it', () => {
        const treasure = (id: string) => TREASURE_NOTES.find(t => t.id === id) ?? expect.fail(id);
        const cave = (id: string) => AREAS.flatMap(a => a.caves).find(c => c.id === id) ?? expect.fail(id);
        expect([strength({ ...none, red: 150 }), strength({ ...none, red: 150, purple: 10 }), strength({ ...none, purple: 120 })]).toEqual([100, 190, 1000]);
        expect([canFetch(treasure('kit-11'), { ...none, red: 100 }), canFetch(treasure('kit-11'), { ...none, red: 91, purple: 1 })]).toEqual([false, true]);
        expect([canFetch(treasure('treasure-157'), { ...none, red: 50 }), canFetch(treasure('treasure-157'), { ...none, red: 50, white: 1 })]).toEqual([false, true]);
        expect([canFetch(treasure('treasure-140'), { ...none, blue: 15 }), canFetch(treasure('treasure-140'), { ...none, blue: 15, yellow: 1 })]).toEqual([false, true]);
        expect([canFetch(treasure('treasure-77'), { ...none, red: 50, yellow: 9 }), canFetch(treasure('treasure-77'), { ...none, yellow: 10 })]).toEqual([false, true]);
        expect([canEnter(cave('submerged-castle'), { ...none, red: 100, blue: 19 }), canEnter(cave('submerged-castle'), { ...none, blue: 20 })]).toEqual([false, true]);
        expect([canEnter(cave('white-flower-garden'), { ...none, red: 100, purple: 11 }), canEnter(cave('white-flower-garden'), { ...none, red: 100, purple: 12 })]).toEqual([false, true]);
        expect([...Object.keys(TREASURE_HELPERS)].filter(id => !TREASURE_NOTES.some(t => t.id === id))).toEqual([]);
        expect(Object.keys(CAVE_NEEDS).filter(id => !CAVE_NOTES.some(c => c.id === id))).toEqual([]);
        /* whom the words ask for on the way, and nobody they don't */
        for (const { id, how, wet } of TREASURE_NOTES) {
            const helpers = TREASURE_HELPERS[id] ?? [];
            for (const colour of helpers) expect(how + (wet ? ' blue' : ''), id).toMatch(new RegExp(`${colour} (Pikmin|ones)`.replace('blue (Pikmin|ones)', 'blue'), 'i'));
        }
    });

    it('PIKTWO-53: every flag the reader can send has one step, whatever he has met, and that step has its place on the Map where it has one', () => {
        const met = stateOf({ course: 0, areas: been(4), onions: 7, met: 31 });
        const few = stateOf({ course: 0, areas: been(4), onions: 7, met: BLUE | RED | YELLOW });
        for (const base of [met, few])
            for (const flag of NEXT_FLAGS) {
                const now = { ...base, flags: { ...Object.fromEntries(Object.entries(base.flags).filter(([k]) => !NEXT_FLAGS.includes(k))), [flag]: true } };
                const isWaiting = base === few && TREASURE_NOTES.some(t => t.only && flag === `next-${t.id}`);
                expect(shown(nextSteps, now).length, flag).toBe(isWaiting ? 0 : 1);
            }
    });

    it('PIKTWO-55: a chapter for each area he has been to has its Onion, treasures and caves, each ticked by the game', () => {
        const s = stateOf({ course: 0, areas: been(1), onions: RED, met: RED, treasures: [['treasure', 47]] });
        const chapters = walkthrough.chapters.filter(c => c.id !== 'next' && holds(c.when, s));
        expect(chapters.map(c => c.id)).toEqual(['valley-of-repose']);
        const [valley] = chapters;
        const rows = shown(valley?.steps ?? [], s);
        expect(rows.length).toBe(1 + 7 + 3);
        expect(rows.filter(r => holds(r.done, s)).map(r => r.id)).toEqual(['find-onion-red', 'in_treasure-47']);
        for (const { colour, area } of ONION_WAITS) expect(walkthrough.chapters.find(c => c.id === area)?.steps.some(st => st.id === `find-onion-${colour}`)).toBe(true);
    });

    it('PIKTWO-55: at least four steps in five have a place on the Map', () => {
        const placed = steps.filter(s => s.pinId !== undefined).length;
        expect(placed / steps.length).toBeGreaterThanOrEqual(0.8);
    });

    it('PIKTWO-56: no title names what he hasn’t found, nor a colour he hasn’t met', () => {
        const s = stateOf({ course: 0, areas: been(4), onions: RED, met: RED });
        const names = [...GROUND_TREASURES.map(t => t.name), ...AREAS.flatMap(a => a.caves.map(c => c.name))];
        const said = shown(steps, s).map(st => st.title).join('\n');
        expect(names.filter(n => said.includes(n))).toEqual([]);
        expect(said).not.toMatch(/purple|white Pikmin/i);
    });
});

describe('the chat’s own hints', () => {
    it('PIKTWO-57: the file is what the hints make, one for all that Next can pick where he is on the Map or down a cave', async () => {
        await expect(hintFile(pikmin2HintGraph())).toMatchFileSnapshot('../registry/games/pikmin-2/hints.json');
        const said = pikmin2HintGraph().hints.flatMap(h => h.requires.flags ?? []);
        expect(new Set(said).size).toBe(said.length);
        expect(NEXT_FLAGS.filter(f => !said.includes(f))).toEqual([...AREAS.map(a => `next-landing-${a.id}`), 'next-grow-choosing']);
    });

    it('PIKTWO-57: it answers with those of what Next says now, a nudge, more, and the whole of it', () => {
        const s = stateOf({ course: 0, areas: been(1), onions: RED, met: RED, alive: [0, 25], inside: [] });
        const answers = (tier: 1 | 2 | 3) => filterHintGraph(HintGraphSchema.parse(hintsFile), s, tier, { shuffled: false, objectives: new Map() }).map(h => h.availableTiers[tier]);
        expect([1, 2].map(t => answers(t as 1 | 2))).toEqual([['The west is where this day goes on.'], ['Press both paper bags flat, and the white gate is behind them.']]);
        expect(answers(3)).toEqual([shown(nextSteps, s)[0]?.text]);
    });

    it('PIKTWO-57: none names what waits unnamed: a treasure, a cave, a big one or a colour of the ship', () => {
        const names = [...GROUND_TREASURES.map(t => t.name), ...AREAS.flatMap(a => a.caves.map(c => c.name))];
        const said = pikmin2HintGraph().hints.flatMap(h => [h.tiers['1'], h.tiers['2']]).join('\n');
        expect(names.filter(n => said.includes(n))).toEqual([]);
        expect(said).not.toMatch(/purple|violet|ivory|white Pikmin|white ones/i);
        expect(ONION_COLOURS).toHaveLength(ONION_WAITS.length);
    });
});
