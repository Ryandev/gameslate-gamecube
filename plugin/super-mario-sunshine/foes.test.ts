import { actorLabelToSlug, ActorNotesFileSchema, evaluate, GameStateSchema, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { markOf } from '../gamecube/fixtures/map-mark.js';
import { RUNNER, UNSEEN } from './addresses.js';
import { CREATURE_OF, CREATURES, PETEY, RUNNER_TABLE, SHADOW_MARIO } from './creatures.js';
import { fakeSunshineMem1, fakeSunshineMemory, type FakeFoe, type FakeSunshine } from './fixtures/fake-sunshine.js';
import { visitedFlag } from './flags.js';
import { buildCreatureNotes, creatureFacts, DARK, metWhen, NO_MARK, NO_PICTURE, openings, PAGES } from './guide/creature-notes.js';
import { COURSES } from './guide/courses.js';
import { shineOf } from './shines.js';
import { readSunshineRaw, sunshineState } from './source.js';
import { AREA, PLACES } from './stages.js';
import { stateWith } from './fixtures/story.js';

function decode(f: FakeSunshine): GameState {
    const raw = readSunshineRaw(fakeSunshineMemory(fakeSunshineMem1(f)));
    if (!raw) throw new Error('no read');
    const state = sunshineState(raw, 1);
    GameStateSchema.parse(state);
    return state;
}
const tableOf = (name: string): number => {
    const table = CREATURES.find(c => c.name === name)?.tables[0];
    if (table === undefined) throw new Error(`no creature ${name}`);
    return table;
};
const live = (...foes: FakeFoe[]) => decode({ foes, running: [2, 1] }).enemies?.map(({ id: _, ...e }) => e);
const one = (name: string, more: Omit<FakeFoe, 'table'> = {}) => live({ table: tableOf(name), ...more })?.[0];

describe('the creatures of the stage', () => {
    it('SUNSHINE-24: each is where the game has it, by its own name, with the card of that name', () => {
        expect(live({ table: tableOf('Pokey'), at: [10, 20, -30] }, { table: tableOf('Blooper'), at: [4, 5, 6], full: null })).toEqual([
            { label: 'Pokey', notes: 'pokey', x: 10, y: 20, z: -30 },
            { label: 'Blooper', notes: 'blooper', x: 4, y: 5, z: 6 },
        ]);
    });

    it('SUNSHINE-24: none is not the same as not made yet', () => {
        expect(live()).toEqual([]);
        expect(decode({ foes: null })).not.toHaveProperty('enemies');
        expect(decode({ foes: null })).not.toHaveProperty('npcs');
    });

    it('SUNSHINE-24: one that is gone, unseen or still passes for a flower is left out, each by its own mark', () => {
        const marks = Array.from({ length: 32 }, (_, i) => (1 << i) >>> 0).filter(m => (UNSEEN & m) !== 0);
        expect(marks).toEqual([0x1, 0x2, 0x40]);
        for (const m of marks) expect(live({ table: tableOf('Pokey'), marks: m }), String(m)).toEqual([]);
        expect(live({ table: tableOf('Pokey'), marks: ~UNSEEN >>> 0 })).toHaveLength(1);
    });

    it('SUNSHINE-24: what is no creature, a crate or a bird, is none', () => {
        expect(live({ table: 0x803a0000 }, { table: 0 })).toEqual([]);
    });

    it('SUNSHINE-24: every class of every kind is told, in either list', () => {
        const more = { hits: 1, full: 3, teeth: [9, 9, 9, 9, 9, 9, 9, 9], broken: 0, split: 0 };
        for (const { name, tables } of CREATURES.filter(c => c.name !== SHADOW_MARIO))
            for (const table of tables) expect([live({ table, ...more })?.[0]?.label, live({ table, ...more, full: null })?.[0]?.label], table.toString(16)).toEqual([name, name]);
    });

    it('SUNSHINE-24: no two kinds share a class', () => {
        const tables = CREATURES.flatMap(c => c.tables);
        expect(new Set(tables).size).toBe(tables.length);
        expect(CREATURE_OF.has(RUNNER_TABLE)).toBe(false);
    });
});

describe('what is left of one', () => {
    it.each([
        [PETEY, { hits: 2, full: 3 }, { left: 2, full: 3 }],
        ['King Boo', { hits: 1, full: 5 }, { left: 1, full: 5 }],
        ['Wiggler', { hits: 2, full: 9 }, { left: 2, full: 3 }],
        ['Piranha made of slime', { hits: 1, full: 9 }, { left: 1, full: 3 }],
        ['Mecha Bowser', { broken: 1, hits: 9, full: 9 }, { left: 3, full: 4 }],
        ['Eely-Mouth', { teeth: [5, 1, 1, 0, 30, 2, 1, -1], full: 9 }, { left: 3, full: 8 }],
    ] as const)('SUNSHINE-25: %s, by its own count', (name, more, health) => {
        expect(one(name, more)?.health).toEqual(health);
    });

    it('SUNSHINE-25: one that goes in one blow has no health, whatever its manager says', () => {
        expect(one('Pokey', { hits: 1, full: 3 })).not.toHaveProperty('health');
        expect(one('Chain Chomp', { hits: 1, full: 3 })).toMatchObject({ boss: true });
        expect(one('Chain Chomp', { hits: 1, full: 3 })).not.toHaveProperty('health');
    });

    it('SUNSHINE-25: beaten, it is gone; a count the game can’t mean is no count', () => {
        expect(live({ table: tableOf(PETEY), hits: 0, full: 3 }, { table: tableOf('Mecha Bowser'), broken: 4 }, { table: tableOf('Eely-Mouth'), teeth: [1, 1, 1, 1, 1, 1, 1, 1] })).toEqual([]);
        expect(one(PETEY, { hits: 4, full: 3 })).not.toHaveProperty('health');
        expect(one(PETEY, { hits: 2, full: null })).not.toHaveProperty('health');
    });

    it('SUNSHINE-25: a split one is marked while it is large, and has no bar', () => {
        const manta = (split: number) => live({ table: tableOf('Phantamanta'), split });
        expect([0, 1, 2, 3, 6].map(s => manta(s)?.length)).toEqual([1, 1, 1, 0, 0]);
        expect(manta(0)?.[0]).not.toHaveProperty('health');
    });

    it('SUNSHINE-25: bosses are told as bosses, and a heap of slime isn’t one', () => {
        expect(one(PETEY, { hits: 3, full: 3 })?.boss).toBe(true);
        expect(one('Piranha made of slime', { hits: 3 })).not.toHaveProperty('boss');
    });
});

describe('who runs', () => {
    const runner = (r: NonNullable<FakeFoe['runner']>) => decode({ running: [1, 1], foes: [{ table: RUNNER_TABLE, at: [7, 8, 9], full: null, runner: r }] });

    it('SUNSHINE-26: Shadow Mario, with the water he can still take', () => {
        expect(runner({ water: 120, full: 300 }).enemies).toMatchObject([{ label: SHADOW_MARIO, notes: 'shadow_mario', x: 7, y: 8, z: 9, health: { left: 120, full: 300 }, boss: true }]);
        /* lying there to be touched, he is still to be caught */
        expect(runner({ water: 0, full: 300 }).enemies?.[0]).toMatchObject({ label: SHADOW_MARIO });
        expect(runner({ water: 0, full: 300 }).enemies?.[0]).not.toHaveProperty('health');
    });

    it('SUNSHINE-26: not while he hides or has left', () => {
        for (const doing of RUNNER.away) expect(runner({ doing, water: 5, full: 9 }).enemies, String(doing)).toEqual([]);
    });

    it('SUNSHINE-26: who races Mario is a person, not an enemy', () => {
        const state = runner({ looks: true });
        expect(state.enemies).toEqual([]);
        expect(state.npcs).toMatchObject([{ label: 'Il Piantissimo', x: 7, y: 8, z: 9 }]);
        expect(runner({ water: 1, full: 1 }).npcs).toEqual([]);
    });
});

describe('what the Map keeps to itself', () => {
    it('SUNSHINE-27: who sleeps on the windmill in the first episode', () => {
        const foes = [{ table: tableOf(PETEY), hits: 3, full: 3 }];
        expect(decode({ foes, running: [2, 0] }).enemies).toEqual([]);
        expect(decode({ foes, running: [2, 1] }).enemies).toHaveLength(1);
        /* where he is first fought is a stage of its own, and its only scene is the first too */
        expect(decode({ foes, running: [55, 0] })).toMatchObject({ locationId: 'bianco-arena', enemies: [{ label: PETEY, health: { left: 3, full: 3 }, boss: true }] });
    });

    it('SUNSHINE-27: who sleeps on the beach before he is fought', () => {
        const SLEEPING_WIGGLER = 0x803ba830;
        expect(decode({ foes: [{ table: SLEEPING_WIGGLER, hits: 1, full: 0 }], running: [4, 0] }).enemies).toEqual([]);
    });
});

describe('the cards', () => {
    it('SUNSHINE-28: each creature the Map marks has one that says how it is beaten, and each card is marked or said not to be', () => {
        const made = buildCreatureNotes();
        if (made.kind !== 'notes') throw new Error('no notes');
        const { actors } = ActorNotesFileSchema.parse(JSON.parse(made.json));
        expect(Object.values(actors).filter(a => !a.tip || !a.where?.length)).toEqual([]);
        /* the app takes one without for a creature not met, and asks before it says where it lives */
        expect(Object.values(actors).filter(a => !a.seenWhen).map(a => a.name)).toEqual([]);
        expect(PAGES.map(p => p.name).filter(n => !NO_MARK.includes(n)).sort()).toEqual(CREATURES.map(c => c.name).sort());
        expect(PAGES.filter(p => p.boss && !NO_MARK.includes(p.name)).map(p => p.name).sort()).toEqual(CREATURES.filter(c => c.boss).map(c => c.name).sort());
        for (const c of CREATURES) expect(Object.keys(actors), c.name).toContain(one(c.name, { hits: 1, full: 3, teeth: [9, 9, 9, 9, 9, 9, 9, 9], broken: 0, split: 0 })?.notes ?? 'nothing');
    });

    it('SUNSHINE-28: one is named once an episode that has it is open, and stays so if that mark is lost', () => {
        const facts = creatureFacts();
        const named = (id: string, flags: readonly number[]) => {
            const when = facts[id]?.seenWhen;
            return when !== undefined && evaluate(when, stateWith(flags)) === 'met';
        };
        const start = [visitedFlag(AREA.plaza), visitedFlag(AREA.bianco)];
        expect(named('swoopin_stu', start)).toBe(true);
        expect(named('petey_piranha', start)).toBe(false);
        expect(named('petey_piranha', [...start, shineOf(0, 1)])).toBe(true);
        expect(named('petey_piranha', [shineOf(0, 6)])).toBe(true);
        expect(named('king_boo', [...start, shineOf(0, 1)])).toBe(false);
        expect(named('bowser', [visitedFlag(AREA.corona)])).toBe(true);
        expect(named('bowser', start)).toBe(false);
    });

    it('SUNSHINE-40: who stands where one lives has met it, before the save says a word', () => {
        const where = (page: (typeof PAGES)[number], flags: readonly number[], running: readonly [number, number]) => [page.name, evaluate(metWhen(page), stateWith(flags, running))];
        for (const page of PAGES) for (const { area, episode } of openings(page.lives)) {
            const stage = PLACES.find(p => p.area === area)?.stage ?? -1;
            const course = COURSES.find(c => c.area === area)?.course ?? -1;
            const won = Array.from({ length: episode - 1 }, (_, i) => shineOf(course, i + 1));
            expect(where(page, won, [stage, episode - 1]), `${area}, ${episode}`).toEqual([page.name, 'met']);
        }
        const [AIRSTRIP_STAGE, PLAZA_STAGE, MOUNTAIN_STAGE, TOP_STAGE] = [0, 1, 52, 60];
        const met = (name: string, stage: number, scene: number) => evaluate(creatureFacts()[name]?.seenWhen ?? { any: [] }, stateWith([], [stage, scene]));
        for (const stage of [AIRSTRIP_STAGE, PLAZA_STAGE]) expect(met('piranha_made_of_slime', stage, 0)).toBe('met');
        expect([met('shadow_mario', PLAZA_STAGE, 0), met('shadow_mario', PLAZA_STAGE, 1)]).toEqual(['unmet', 'met']);
        expect([met('lava_cheep_cheep', MOUNTAIN_STAGE, 0), met('bowser', TOP_STAGE, 0), met('bowser', PLAZA_STAGE, 8)]).toEqual(['met', 'met', 'unmet']);
    });

    const pictures = PAGES.map(p => p.name).filter(n => !NO_PICTURE.includes(n)).map(actorLabelToSlug);
    const markIn = (state: GameState) => state.enemies?.map(e => markOf(e, creatureFacts(), pictures));
    const well = { hits: 1, full: 3, teeth: [9, 9, 9, 9, 9, 9, 9, 9], broken: 0, split: 0 };

    it('SUNSHINE-28: the mark of each on the Map is its own picture, but for the one without, which keeps the plain one', () => {
        expect(pictures).toHaveLength(PAGES.length - NO_PICTURE.length);
        const made = Object.fromEntries(CREATURES.filter(c => c.name !== SHADOW_MARIO).map(({ name }) => [name, markIn(decode({ foes: [{ table: tableOf(name), ...well }], running: [2, 1] }))]));
        for (const [name, mark] of Object.entries(made)) expect([name, mark]).toEqual([name, [NO_PICTURE.includes(name) ? undefined : actorLabelToSlug(name)]]);
        expect(markIn(decode({ running: [1, 1], foes: [{ table: RUNNER_TABLE, full: null, runner: { water: 1, full: 2 } }] }))).toEqual(['shadow_mario']);
    });

    it('SUNSHINE-42: a dark one has a picture of its own for its mark, and its card keeps the game’s', () => {
        for (const name of DARK) expect([name, creatureFacts()[actorLabelToSlug(name)]?.picture]).toEqual([name, `card_${actorLabelToSlug(name)}`]);
        expect(Object.entries(creatureFacts()).filter(([id, { picture }]) => picture !== undefined && picture !== id)).toHaveLength(DARK.length);
    });

    it('SUNSHINE-41: where one lives its card is told, so no picture stands on the Map before, at any spoiler level', () => {
        let asked = 0;
        for (const page of PAGES.filter(p => !NO_MARK.includes(p.name) && p.name !== SHADOW_MARIO)) for (const { area, episode } of openings(page.lives)) {
            const stage = PLACES.find(p => p.area === area)?.stage ?? -1;
            const course = COURSES.find(c => c.area === area)?.course ?? -1;
            const won = Array.from({ length: episode - 1 }, (_, i) => shineOf(course, i + 1));
            const state = decode({ foes: [{ table: tableOf(page.name), ...well }], running: [stage, episode - 1], flags: won });
            /* the level isn't asked for a live mark: what the state says is all the Map has */
            for (const mark of markIn(state) ?? []) if (mark !== undefined) {
                expect([page.name, area, episode, evaluate(creatureFacts()[mark]?.seenWhen ?? { any: [] }, state)]).toEqual([page.name, area, episode, 'met']);
                asked++;
            }
        }
        expect(asked).toBeGreaterThan(PAGES.length);
        /* who sleeps where he is not told of yet has no mark at all */
        expect(markIn(decode({ foes: [{ table: tableOf(PETEY), ...well }], running: [2, 0] }))).toEqual([]);
    });
});
