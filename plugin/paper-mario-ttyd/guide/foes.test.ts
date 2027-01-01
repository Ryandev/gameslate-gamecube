import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { FLAG_BYTES, FLAG_SET, TATTLED } from '../flags.js';
import { ROOMS } from '../rooms.js';
import { BODY, TAKES, TOUCH, type FoeBattle } from '../tools/foe-battle.js';
import { adviceOn, takenBy } from './foe-advice.js';
import { BOSSES, FOES, knownAdvice, logSaysHow, metWhen, PLACES } from './foes.js';
import { STORY } from './story.js';

const LAST_STEP = 405;
const state = (story: number, flag?: number): GameState => {
    const bytes = Array.from({ length: FLAG_BYTES }, (_, i) => (flag !== undefined && i === flag >> 3 ? 1 << (flag & 7) : 0));
    return { phase: 'in_stage', locationId: 'gor_01', position: null, objectives: {}, flags: {}, provenance: { source: 'ram', asOf: 1 }, counters: { [STORY]: story }, flagSets: { [FLAG_SET]: bytes } };
};
const holds = (when: Condition | undefined, s: GameState): boolean => when !== undefined && evaluate(when, s) === 'met';

const PLAIN: FoeBattle = { defense: [0, 0, 0, 0, 0], takes: [0, 0, 0, 0, 0], ceiling: false, risesAgain: false, hammerReaches: true, touch: 0, body: BODY.main };
/* in no list of ours and none of the log's */
const ANYBODY = 1;

describe('TTYD-31: what a card says to do', () => {
    it.each([
        ['nothing of a foe there is nothing to say of', {}, /^$/],
        ['spikes all round', { touch: TOUCH.spikyFront | TOUCH.spikyTop }, /^It is all spikes/],
        ['spikes on top', { touch: TOUCH.spikyTop }, /Spike Shield badge\. The hammer is safe\.$/],
        ['spikes on top, out of reach', { touch: TOUCH.spikyTop, hammerReaches: false }, /doesn’t reach it either/],
        ['fire', { touch: TOUCH.fiery }, /Ice Power/],
        ['the ceiling', { ceiling: true }, /hangs from the ceiling/],
        ['wings', { body: BODY.winged, hammerReaches: false }, /A jump brings it down\.$/],
        ['floating', { hammerReaches: false }, /floats out of the hammer’s reach/],
        ['a shell', { body: BODY.shell, defense: [4] }, /^A jump tips it over, and its Defense is gone/],
        ['a winged shell', { body: BODY.shell | BODY.winged }, /Once it is down, another jump tips it over/],
        ['a spiky shell', { body: BODY.shell, touch: TOUCH.spikyTop }, /A POW Block or the Quake Hammer badge tips it over/],
        ['what only a blast tips', { body: BODY.blastTips, defense: [5] }, /^A blast or a POW Block tips it over, and its Defense is gone while it lies there\.$/],
        ['a high Defense', { defense: [3] }, /^Its Defense is high/],
        ['a low one', { defense: [2] }, /^$/],
        ['rising again', { risesAgain: true }, /get up again/],
    ] satisfies [string, Partial<FoeBattle>, RegExp][])('%s', (_, how, said) => {
        expect(adviceOn(ANYBODY, { ...PLAIN, ...how })).toMatch(said);
    });

    it('is silent where the log itself says how, and keeps to the one trick where nothing else hurts', () => {
        const spiky = { ...PLAIN, touch: TOUCH.spikyTop };
        expect(logSaysHow(2)).toBe(true);
        expect(adviceOn(2, spiky)).toBe('');
        expect(adviceOn(61, { ...spiky, takes: [4, 4, 4, 4, 4] })).toBe(knownAdvice(61));
        expect(adviceOn(8, spiky)).toContain(`${knownAdvice(8)} Don’t jump on it`);
    });

    it('lists what a kind of blow does beside its damage, and leaves out a line with nothing on it', () => {
        expect(takenBy({ ...PLAIN, takes: [0, TAKES.weak, TAKES.heals, TAKES.immune, TAKES.immuneToo] })).toEqual({ weakTo: ['fire'], absorbs: ['ice'], immuneTo: ['explosions', 'electricity'] });
        expect(takenBy(PLAIN)).toEqual({});
    });
});

describe('the bosses', () => {
    it('TTYD-32: are each in a room there is, and known neither before they are met nor by the story’s last step alone', () => {
        const rooms = new Set(ROOMS.map(r => r.id));
        expect(BOSSES.filter(b => !rooms.has(b.room))).toEqual([]);
        expect(new Set(BOSSES.map(b => b.unit)).size).toBe(BOSSES.length);
        expect(BOSSES.filter(b => holds(metWhen(b.unit), state(0)))).toEqual([]);
        expect(BOSSES.filter(b => !holds(metWhen(b.unit), state(0, TATTLED + b.unit)))).toEqual([]);
        /* whoever the story goes past without stays unknown to the end */
        expect(BOSSES.filter(b => !holds(metWhen(b.unit), state(LAST_STEP))).map(b => b.unit)).toEqual([7, 63, 76, 171]);
    });

    it('TTYD-32: come to be known in the order they are fought', () => {
        const from = BOSSES.flatMap(b => {
            const step = Array.from({ length: LAST_STEP + 1 }, (_, i) => i).find(i => holds(metWhen(b.unit), state(i)));
            return step === undefined ? [] : [step];
        });
        expect(from).toEqual([...from].sort((a, b) => a - b));
        expect(from[0]).toBeGreaterThan(0);
    });
});

describe('TTYD-33: the filters', () => {
    const [kind, place] = FOES.filters ?? [];
    const named = (s: GameState): string[] => (place?.choices ?? []).filter(c => c.revealWhen === undefined || holds(c.revealWhen, s)).map(c => c.label);

    it('name a place only once the story has been there', () => {
        expect(kind?.choices.map(c => c.label)).toEqual(['Bosses', 'Ordinary enemies']);
        expect(named(state(0))).toEqual([]);
        expect(named(state(25))).toEqual(['Rogueport', 'Rogueport Sewers', 'Petal Meadows']);
        expect(named(state(LAST_STEP))).toEqual(PLACES.map(p => p.label).filter(l => l !== 'Pit of 100 Trials'));
        for (let step = 1; step <= LAST_STEP; step++) expect(named(state(step)).length).toBeGreaterThanOrEqual(named(state(step - 1)).length);
    });

    it('name the pit once one of those who live only there was met', () => {
        expect(named(state(0, TATTLED + 155))).toContain('Pit of 100 Trials');
        expect(named(state(0, TATTLED + 1))).not.toContain('Pit of 100 Trials');
    });
});
