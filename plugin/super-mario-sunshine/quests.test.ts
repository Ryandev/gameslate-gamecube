import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { stateWith } from './fixtures/story.js';
import { fakeSunshineMem1, fakeSunshineMemory, type FakeSunshine } from './fixtures/fake-sunshine.js';
import { TOLD_THINGS } from './fixtures/things.js';
import { NOZZLE, nozzleFlag, YOSHI } from './flags.js';
import { sideMissions } from './guide/missions.js';
import { goldCount, GOLD_ASKED, RED_ASKED, redCount } from './guide/quest-counts.js';
import { THINGS } from './guide/things.js';
import { WAYS_ON } from './guide/ways-on.js';
import { catalogue } from './pack.js';
import { bestResults, recordAt } from './results.js';
import { shineOf } from './shines.js';
import { readSunshineRaw, sunshineState } from './source.js';
import { AREA, findPlace, PLACES } from './stages.js';
import { thingsIn } from './tools/things.js';

const play = (f: FakeSunshine): GameState => {
    const raw = readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1(f)));
    if (!raw) throw new Error('the made-up game is not read');
    return sunshineState(raw, 1);
};
const met = (c: Condition | undefined, state: GameState): boolean => c === undefined || evaluate(c, state) === 'met';
const withShines = (...shines: number[]): GameState['flagSets'] => stateWith(shines).flagSets;

describe('a quest that counts coins', () => {
    const counting = sideMissions.filter(m => m.progress);

    it('SUNSHINE-50: each names a count the pack has, out of what the game asks', () => {
        const ids = new Set(catalogue.counters.map(c => c.id));
        expect(counting.filter(m => m.progress && !ids.has(m.progress.counter)).map(m => m.title)).toEqual([]);
        for (const m of counting) expect(m.title.startsWith('100 coins'), m.title).toBe(m.progress?.target === GOLD_ASKED);
        expect(counting.filter(m => m.progress?.counter.startsWith('reds-')).every(m => m.progress?.target === RED_ASKED)).toBe(true);
    });

    it('SUNSHINE-50: red coins count for the place they are in, and in a course for the eighth episode alone', () => {
        const reds = (episode: number) => play({ running: [2, episode], redCoins: 3, coins: 64 }).counters;
        expect(reds(7)).toMatchObject({ [redCount('bianco-hills')]: 3, [goldCount(AREA.bianco)]: 64 });
        expect(reds(4)).not.toHaveProperty(redCount('bianco-hills'));
        expect(reds(4)).toMatchObject({ [goldCount(AREA.bianco)]: 64 });
    });

    it('SUNSHINE-50: a secret course has red coins to count and no hundred', () => {
        const secret = PLACES.find(p => /-secret-\d$/.test(p.id));
        const state = play({ running: [secret?.stage ?? 0, secret?.drawn ?? 0], redCoins: 2, coins: 9 });
        expect(state.locationId).toBe(secret?.id);
        expect(state.counters).toMatchObject({ [redCount(secret?.id ?? '')]: 2 });
        expect(Object.keys(state.counters ?? {}).filter(k => k.startsWith('gold-'))).toEqual([]);
    });

    const areaOf = (id: string) => PLACES.find(p => p.id === id)?.area;

    it('SUNSHINE-50: red coins count in the very place the quest’s own mark leads to', () => {
        const reds = counting.flatMap(m => (m.progress?.counter.startsWith('reds-') ? [{ title: m.title, place: m.progress.counter.slice('reds-'.length), pins: m.pins ?? [] }] : []));
        expect(reds.length).toBeGreaterThan(15);
        for (const { title, place, pins } of reds) {
            const ways = pins.flatMap(p => /^way_(.*)_\d$/.exec(p.pinId)?.[1]?.replaceAll('_', '-') ?? []);
            /* a mark that is no way in (an egg, a Shine Sprite) is at least in the same course */
            if (ways.length > 0) expect({ title, leadsTo: ways }).toEqual({ title, leadsTo: [place] });
            else expect({ title, area: pins.map(p => areaOf(p.locationId)) }).toEqual({ title, area: [areaOf(place)] });
        }
    });

    it('SUNSHINE-50: every quest says what it gives', () => {
        expect(sideMissions.filter(m => !m.reward).map(m => m.title)).toEqual([]);
    });
});

describe('the best results', () => {
    const results = (numbers: Record<number, number>, ...shines: number[]) => bestResults({ ...play({ numbers }), flagSets: withShines(...shines) })?.[0]?.entries.map(e => [e.title, e.when]);
    const won = shineOf(2, 5);

    it('SUNSHINE-51: the save’s own, a race as the game writes its time', () => {
        expect(results({ 2: 2105, 7: 64 }, won)).toEqual([['The race in Gelato Beach', '0:21.05'], ['Most coins in Bianco Hills', '64']]);
    });

    it('SUNSHINE-51: a time the game put there itself, or one of a race not won, is none of his', () => {
        expect(results({ 2: 3500 }, won)).toBeUndefined();
        expect(results({ 2: 2105 })).toBeUndefined();
        expect(results({})).toBeUndefined();
    });

    it('SUNSHINE-51: crates in whole seconds, as the man who keeps them says it', () => {
        expect(results({ 4: 2410 }, 0x5e)).toEqual([['Break the crates', '25 seconds']]);
    });

    it('SUNSHINE-51: what was never set isn’t sent', () => {
        expect(play({ numbers: { 7: 64 } }).counters).toMatchObject({ [recordAt(7)]: 64 });
        expect(play({ numbers: { 7: 64 } }).counters).not.toHaveProperty(recordAt(8));
    });
});

describe('what is in the way', () => {
    const way = (id: string) => WAYS_ON.entries.find(e => e.id === `way-${id}`);
    const named = (state: GameState) => WAYS_ON.entries.filter(e => met(e.revealWhen, state)).map(e => e.id);

    it('SUNSHINE-52: each kind says what gets him past it', () => {
        expect(WAYS_ON.entries.filter(e => !e.summary || !e.needsText || !e.done).map(e => e.id)).toEqual([]);
    });

    it('SUNSHINE-52: nothing the story gives later is told of before', () => {
        expect(named(stateWith([]))).toEqual(['way-slime', 'way-manhole', 'way-grate']);
        const withRocket = stateWith([nozzleFlag(AREA.ricco, NOZZLE.rocket)]);
        expect(named(withRocket)).toContain('way-high');
        expect(named(withRocket)).not.toContain('way-doors');
        expect(met(way('high')?.done, withRocket)).toBe(true);
    });
});

describe('SUNSHINE-53: what there is to use in a place, for the chat', () => {
    const bianco = findPlace(2, 0);
    const in1And2 = thingsIn(new Map([[0, TOLD_THINGS], [1, TOLD_THINGS.slice(0, 1)]]));

    it('is by kind, where the scene has it, each with a kind the pack tells of', () => {
        expect(in1And2.map(t => [t.id, t.kind, t.world])).toEqual([['bell-0', 'bell', [10, 20, 30]], ['banana-0', 'banana', [1, 2, 3]], ['turbo-door-0', 'turbo-door', [4, 5, 6]]]);
        expect(catalogue.roomThings?.map(t => t.id)).toEqual(THINGS.map(t => t.id));
    });

    it('what one episode alone has is there in that one', () => {
        const at = (episode: number): GameState => ({ ...stateWith([]), locationId: bianco?.id ?? '', counters: { episode } });
        const [bell, banana] = in1And2;
        expect(bell?.when).toBeUndefined();
        expect([met(banana?.when, at(0)), met(banana?.when, at(1))]).toEqual([true, false]);
    });

    it('what the story gives later waits for it', () => {
        const [bell, banana, doors] = in1And2;
        expect(bell?.revealWhen).toBeUndefined();
        expect([met(banana?.revealWhen, stateWith([])), met(banana?.revealWhen, stateWith([YOSHI]))]).toEqual([false, true]);
        expect(met(doors?.revealWhen, stateWith([YOSHI]))).toBe(false);
    });

    it('a floor made of hundreds of one kind is told by some of them', () => {
        const first = TOLD_THINGS[0];
        const many = Array.from({ length: 300 }, (_, i) => (first ? { ...first, at: { ...first.at, at: [i, 0, 0] as const } } : undefined)).flatMap(t => t ?? []);
        expect(thingsIn(new Map([[0, many]]))).toHaveLength(40);
    });
});
