import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { state } from '../fixtures/fake-state.js';
import { BADGES, CRYSTAL_STARS, PARTNERS, rankId } from '../items.js';
import { catalogue, ttydPack } from '../pack.js';
import { chips } from './chips.js';
import { MARIO_MOVES, PARTNER_MOVES_PAGE, STAR_MOVES } from './moves.js';
import { ON_SCREEN } from './screen.js';
import { STAR_TAKEN } from './story.js';
import { STORY_PARTS } from './story-steps.js';
import { BEFORE, TALE } from './tale.js';
import { WAYS_ON } from './ways-on.js';

interface Told {
    readonly title: string;
    readonly revealWhen?: Condition | undefined;
}
const told = (entries: readonly Told[], at: GameState): string[] => entries.filter(e => e.revealWhen === undefined || evaluate(e.revealWhen, at) === 'met').map(e => e.title);
const holding = (story: number, ...inventory: string[]): GameState => ({ ...state(story), inventory });

describe('the moves', () => {
    it('TTYD-49: each says its buttons, and what it does', () => {
        for (const { title, sequence, summary } of [MARIO_MOVES, PARTNER_MOVES_PAGE, STAR_MOVES].flatMap(p => p.entries)) expect([title, (sequence ?? []).length > 0, (summary ?? '').length > 10]).toEqual([title, true, true]);
    });

    it('TTYD-49: a partner has two from the start and one more with each rank, and nobody who hasn’t joined is told of', () => {
        const of = (...inventory: string[]) => told(PARTNER_MOVES_PAGE.entries, holding(405, ...inventory));
        expect(of()).toEqual([]);
        for (const partner of PARTNERS) {
            const ranks = [0, 1, 2].map(rank => rankId(partner, rank));
            expect([1, 2, 3].map(n => of(...ranks.slice(0, n)).length), partner.name).toEqual([2, 3, 4]);
        }
        expect(of('goombella')).toEqual(['Headbonk', 'Goombella’s Tattle']);
    });

    it('TTYD-49: Mario’s own wait for what they need', () => {
        const of = (...inventory: string[]) => told(MARIO_MOVES.entries, holding(0, 'boots', 'hammer', ...inventory));
        const start = of();
        expect(start).toEqual(['Jump', 'Hammer', 'The first blow', 'Guard', 'Counter']);
        expect(of('super-boots').filter(m => !start.includes(m))).toEqual(['Come down spinning', 'Spin Jump']);
        expect(of('tube-mode').filter(m => !start.includes(m))).toEqual(['Roll up into a tube']);
    });

    it('TTYD-49: a star’s move is told with the star and no sooner', () => {
        const count = (story: number) => told(STAR_MOVES.entries, state(story)).length;
        expect([0, 19, 20].map(count)).toEqual([0, 0, 1]);
        Object.values(STAR_TAKEN).forEach((taken, i) => expect([count(taken - 1), count(taken)]).toEqual([i + 1, i + 2]));
        expect(STAR_MOVES.entries.slice(1).map(e => e.icon)).toEqual(CRYSTAL_STARS.map(s => s.id));
    });
});

describe('the story told', () => {
    it('TTYD-50: what came before is there from the start, and each later part once it is behind him', () => {
        expect(told(BEFORE.entries, state(0))).toHaveLength(BEFORE.entries.length);
        expect(told(TALE.entries, state(0))).toEqual([]);
        expect(told(TALE.entries, state(19))).toEqual([]);
        expect(told(TALE.entries, state(405))).toHaveLength(TALE.entries.length);
        const order = TALE.entries.map(e => Array.from({ length: 406 }, (_, n) => n).find(n => told([e], state(n)).length > 0) ?? -1);
        expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it.each([['Hooktail', 56], ['Grubba', 164], ['Doopliss', 213], ['Cortez', 250], ['Garnet', 338], ['Shadow Queen', 400]] as const)('TTYD-50: %s isn’t named before step %i', (name, step) => {
        const told = TALE.entries.filter(e => e.revealWhen === undefined || evaluate(e.revealWhen, state(step - 1)) === 'met');
        expect(told.filter(e => `${e.title} ${e.summary ?? ''}`.includes(name)).map(e => e.title)).toEqual([]);
    });

    it('TTYD-51: Inventory’s first line names the chapter he is in', () => {
        const line = (story: number) => ttydPack.ui?.statusStrip?.(state(story));
        expect(line(0)).toEqual({ label: 'Prologue', detail: 'the town and the sewers' });
        expect(line(405)).toEqual({ label: 'After the story' });
        for (const [i, part] of STORY_PARTS.entries()) {
            const before = STORY_PARTS[i - 1]?.steps.at(-1)?.done ?? 0;
            expect(line(before)?.label).toBe(part.title.split(':')[0]);
        }
        const { counters: _, ...loading } = state(0);
        expect(ttydPack.ui?.statusStrip?.(loading)).toBeNull();
    });
});

describe('what is in the way', () => {
    it('TTYD-52: each says what gets him past, and is told once the story has come to one or he has the thing', () => {
        const early = told(WAYS_ON.entries, holding(7));
        expect(early).toEqual([]);
        const ids = new Set([...catalogue.items.map(i => i.id)]);
        for (const { title, needs = [], needsText } of WAYS_ON.entries) {
            expect([title, needs.length > 0 || needsText !== undefined, needs.filter(n => !ids.has(n))]).toEqual([title, true, []]);
            for (const thing of needs) expect(told(WAYS_ON.entries, holding(7, thing))).toEqual([title]);
        }
        /* nobody but the player brings Ms. Mowz in */
        expect(told(WAYS_ON.entries, holding(405))).toHaveLength(WAYS_ON.entries.length - 1);
    });
});

describe('the screen and the questions', () => {
    it('TTYD-53: each part of the points display is told of, at its own place', () => {
        expect(ON_SCREEN).toMatchObject({ kind: 'onScreen' });
        const placed = 'callouts' in ON_SCREEN ? ON_SCREEN.callouts.filter(c => c.at) : [];
        expect(placed).toHaveLength(6);
    });

    it('TTYD-54: a question is offered when it fits', () => {
        const offered = (at: GameState) => chips.filter(c => c.when === undefined || evaluate(c.when, at) === 'met').map(c => c.id);
        const at = (story: number, counters: Record<string, number>): GameState => ({ ...state(story), counters: { story, ...counters } });
        expect(offered(at(200, { hp: 20, bpMax: 9, shineSprites: 1, starPoints: 10 }))).toEqual(['which-badges']);
        expect(offered(at(200, { hp: 5, bpMax: 9, shineSprites: 3, starPoints: 90 }))).toEqual(['which-badges', 'low-health', 'whose-rank', 'level-up']);
        expect(offered(at(8, { hp: 10, bpMax: 3, shineSprites: 0, starPoints: 0 }))).toEqual([]);
    });
});

it('a badge’s move isn’t told twice', () => {
    const names = new Set(BADGES.map(b => b.name));
    expect(MARIO_MOVES.entries.filter(e => names.has(e.title))).toEqual([]);
});
