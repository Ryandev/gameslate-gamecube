import { createEvaluationContext, evaluate, guardNotNull, resolveNamedConditions, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { twwPack } from './pack.js';
import { twwSource } from './source.js';
import { foeFacts } from './tools/foe-notes.js';

/*
 * On a title or loading screen a source reads no save, so a condition on one is `unknown`. The core draws an
 * enemy whose `seenWhen` is unknown by name, at every spoiler level: Chrono Trigger and Castlevania named every
 * boss there (mabelguide-ps1, 2026-12-29). So nothing the pack gates may be open on such a screen that a new
 * game keeps shut.
 */
function shown(f: FakeTww): GameState {
    const state = twwSource.createSession(fakeTwwMemory(fakeTwwMem1(f)))?.poll();
    guardNotNull(state, 'the screen read as nothing at all');
    return state;
}

/** Each screen with no save read, and the phase it is read as. */
const SCREENS: readonly (readonly [string, GameState['phase'], FakeTww])[] = [
    ['boot', 'loading', { stage: '', linkPtr: 0 }],
    ['title', 'title', { stage: 'sea_T' }],
    ['the file select', 'menu', { stage: 'Name' }],
    ['the sea loading', 'loading', { stage: 'sea', linkPtr: 0 }],
    ['a dungeon loading', 'loading', { stage: 'M_NewD2', stayNo: 0, linkPtr: 0 }],
    ['a stage change, the old Link still there', 'loading', { stage: 'sea', stayNo: 44, roomNo: 11 }],
];

/** Every `revealWhen` a catalogue holds, wherever it is, by where. */
function revealsIn(value: unknown, at = ''): (readonly [string, Condition])[] {
    if (typeof value !== 'object' || value === null) return [];
    return Object.entries(value).flatMap(([key, child]) =>
        key === 'revealWhen' && child ? [[at, child as Condition] as const] : revealsIn(child, `${at}/${key}`),
    );
}

function opened(state: GameState): string[] {
    const cat = resolveNamedConditions(twwPack.catalogue);
    const ctx = createEvaluationContext(cat, state);
    return revealsIn(cat).filter(([, gate]) => evaluate(gate, state, ctx) === 'met').map(([at]) => at);
}

/* what the core names below "Everything": an unknown is drawn, as it is for a thing not tracked */
const named = (state: GameState): string[] =>
    Object.values(foeFacts()).flatMap(f => (f.name && f.seenWhen && evaluate(f.seenWhen, state) !== 'unmet' ? [f.name] : []));

describe('a screen with no save read names nothing a new game keeps back', () => {
    const newGame = shown({ stage: 'sea', stayNo: 44 });

    it('a new game keeps gates shut, and names the first island’s enemies and no boss', () => {
        expect(newGame.phase).toBe('in_stage');
        expect(opened(newGame).length).toBeLessThan(revealsIn(twwPack.catalogue).length);
        expect(named(newGame)).toContain('Bokoblin');
        expect(named(newGame)).not.toContain('Gohma');
    });

    it.each(SCREENS)('TWW-80: %s', (_, phase, f) => {
        const state = shown(f);
        expect(state.phase).toBe(phase);
        expect(opened(state).filter(at => !opened(newGame).includes(at))).toEqual([]);
        expect(named(state).filter(name => !named(newGame).includes(name))).toEqual([]);
    });
});
