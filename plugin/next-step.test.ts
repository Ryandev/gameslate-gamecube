import type { Condition } from '@mabelguide/sdk';
import { playAsNext } from '@mabelguide/sdk/testing';
import { describe, expect, it } from 'vitest';
import plugin from './live.js';
import { hasBeen } from './pikmin/flags.js';
import { NEXT_FLAGS } from './pikmin/next.js';
import { AREAS } from './pikmin/stages.js';
import { NEXT_FLAGS as NEXT_FLAGS_2 } from './pikmin-2/next.js';
import { hasBeen as hasBeen2 } from './pikmin-2/flags.js';
import { AREAS as AREAS_2 } from './pikmin-2/stages.js';

/*
 * Steps that name a held-back thing on purpose, by pack: the step's id, and why ("the song it
 * teaches"). What the step hands the player (an item) needs no entry.
 */
const SAID_ON_PURPOSE: Record<string, Record<string, string>> = {
    /* its quest waits for the pearls' count, which the game adds up from the pearls and this walk doesn't */
    'wind-waker': { master_sword: 'the sword it draws, long after the third pearl' },
};

/* a pack whose Next follows no story but what the reader picks: every step it can pick, held from the start,
 * in the areas he has to be in for it */
const PICKED: Record<string, Condition> = {
    pikmin: { all: [...AREAS.map(a => hasBeen(a.id)), ...NEXT_FLAGS.map(flag => ({ flag }))] },
    'pikmin-2': { all: [...AREAS_2.map(a => hasBeen2(a.id)), ...NEXT_FLAGS_2.map(flag => ({ flag }))] },
};

/*
 * The Next card, the AI's facts and its question all say the next step's title, so that title may
 * name nothing else the pack still holds back (`playAsNext`, from the sdk, plays the walk).
 * `spoilerProblems` leaves out a title that shares the gated thing's reveal, and Next shows that
 * title early: two late bosses of Symphony of the Night, 2026-12-25. It knows only names the
 * catalogue gates. One gated on a pin or in a file your extractor writes (a boss, an enemy) needs a
 * test of your own, over the same walk.
 */

describe('playing a walkthrough as Next', () => {
    const [first] = plugin.packs;
    if (!first) throw new Error('the plugin has no pack');
    const met = { flag: 'met_warden' };
    const play = (title: string, done: Condition) =>
        playAsNext({
            ...first.catalogue,
            items: [{ id: 'lantern', label: 'Old Lantern', revealWhen: { flag: 'cave_seen' } }],
            missions: [],
            reference: [
                {
                    id: 'people',
                    title: 'People',
                    entries: [{ id: 'warden', title: 'Orrin, the warden', revealWhen: met }],
                },
            ],
            walkthrough: {
                chapters: [
                    {
                        id: 'c',
                        title: 'The cave',
                        steps: [
                            { id: 'enter', title: 'Go in', text: 'Go in.', done: { flag: 'in' } },
                            { id: 'then', title, text: 'Do it.', done },
                        ],
                    },
                ],
            },
        });

    it.each<[string, Condition, string[]]>([
        /* met by the very step that names him: still too early, as Next shows it before */
        ['Find Orrin', met, ['then: "Find Orrin" names reference warden']],
        ['Find the cell', met, []],
        ['Take the Old Lantern', { has: 'lantern' }, []],
        [
            'Light the Old Lantern',
            { flag: 'lit' },
            ['then: "Light the Old Lantern" names item lantern'],
        ],
        [
            'Meet Orrin again',
            { all: [met, { flag: 'in' }] },
            ['then: "Meet Orrin again" names reference warden'],
        ],
    ])('%s', (title, done, told) => {
        expect(play(title, done)).toEqual({ seen: ['enter', 'then'], told });
    });

    it('refuses a step nothing can finish', () => {
        expect(() => play('Wait', { all: [{ flag: 'x' }, { not: { flag: 'x' } }] })).toThrow(
            /then stays next/,
        );
    });
});

it.each(plugin.packs.map(p => [p.id, p.catalogue] as const))(
    '%s: what is next names nothing the pack still holds back',
    (id, catalogue) => {
        const { seen, told } = playAsNext(catalogue, PICKED[id]);
        expect(seen.length > 0).toBe(catalogue.walkthrough !== undefined);
        const onPurpose = Object.keys(SAID_ON_PURPOSE[id] ?? {});
        const stepOf = (line: string) => line.slice(0, line.indexOf(':'));
        expect(told.filter(t => !onPurpose.includes(stepOf(t)))).toEqual([]);
        /* an entry no step needs any more goes */
        expect(onPurpose.filter(s => !told.some(t => stepOf(t) === s))).toEqual([]);
    },
);
