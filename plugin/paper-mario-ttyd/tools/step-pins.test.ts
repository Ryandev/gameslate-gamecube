import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildArea, buildMap, call, floor, ttydDisc, type FakeCommand } from '../fixtures/fake-files.js';
import { stepPinId, STEPS, storyBefore } from '../guide/walkthrough.js';
import { state } from '../fixtures/fake-state.js';
import { toMap } from '../units.js';
import { ttydExtractor } from './assets.js';
import { castAt, readPlaces, type Then } from './cast.js';
import { readRel } from './rel.js';
import { roomScripts } from './scripts.js';
import { inBytes } from './step-pins.js';

const [STANDS, SETS_UP, THING, LOCK] = [0x80053158, 0x8005323c, 0x8006c338, 0x800682ac];
const [STORY, JOB] = [-170000000, -170000000 + 1420];
const [IF_EQUAL, ELSE, END_IF, PICK, IS, OR, FROM_TO, ANY_OTHER, END_OR, END_PICK, SET] = [24, 32, 33, 34, 36, 43, 47, 42, 46, 49, 50];
const stands = (who: string, x: number): FakeCommand => call(STANDS, who, x, 0, 0);

/* who is set up keeps his own script first */
const cast = (script: readonly FakeCommand[], own: readonly FakeCommand[] = []) => {
    const rel = readRel(buildArea({ rooms: { hei_01: 'enter' }, scripts: { enter: script, own, nothing: [] }, foes: { people: { crowd: [['one', 'nothing', 'own'], ['two', 'nothing']] } } }));
    const at = roomScripts(rel).get('hei_01') ?? 0;
    const file = readPlaces('<Npc>\n<name> "two"\n<position> 7 8.5 -9\n</Npc><Npc><name> "one" <position> 1 2 3</Npc>');
    return (then: Then) => Object.fromEntries([...castAt(rel, at, file, then)].map(([name, [x]]) => [name, x]));
};

describe('who stands where at a step of the story', () => {
    it('TTYD-38: is where the room’s own file puts them, and no one who isn’t set up', () => {
        expect(cast([])({ story: 0 })).toEqual({});
        expect(cast([call(SETS_UP, { own: 'crowd' })])({ story: 0 })).toEqual({ one: 1, two: 7 });
    });

    it('TTYD-38: is where their own script moves them by then, or off the stage', () => {
        const moved = cast(
            [call(SETS_UP, { own: 'crowd' })],
            [[PICK, STORY], [IS, 5], stands('me', 50), [OR, 6], [OR, 8], stands('me', 68), [END_OR], [OR, 14], [OR, 15], stands('me', 75), [END_OR], [FROM_TO, 10, 12], call(STANDS, 'me', 0, -1000, 0), [ANY_OTHER], stands('me', 99), [END_PICK]],
        );
        expect([5, 6, 7, 8, 9, 10, 12, 13, 15].map(story => moved({ story })['one'])).toEqual([50, 68, 99, 68, 99, undefined, undefined, 99, 75]);
        expect(moved({ story: 10 })).toEqual({ two: 7 });
    });

    it('TTYD-38: is told by the job he has taken and by what the script keeps for itself, and by nothing else', () => {
        const asked = cast([[SET, -30000000, STORY], [IF_EQUAL, JOB, 12], stands('child', 1), [IF_EQUAL, -30000000, 4], stands('child', 2), [END_IF], [ELSE], [IF_EQUAL, -130000000, 1], stands('child', 3), [END_IF], [END_IF]]);
        expect(asked({ story: 3, job: 12 })).toEqual({ child: 1 });
        expect(asked({ story: 4, job: 12 })).toEqual({ child: 2 });
        expect(asked({ story: 4 })).toEqual({});
    });
});

const KOOPS = inBytes('836d8352835e838d8345');
const ground = [{ name: 'street', strip: floor(-500, 500, 0, -100, 200) }, { name: 'door', strip: floor(440, 480, 0, 0, 40) }];
const pinsOf = (script: readonly FakeCommand[]) => {
    const disc = ttydDisc({
        'm/hei_01/d': buildMap({ drawn: ground, walked: ground }),
        'rel/hei.rel': buildArea({ rooms: { hei_01: 'enter' }, scripts: { enter: [[50, -30000000, { own: 'ways' }], call(0x8007a50c), ...script] }, exits: { ways: [['door', 'nok_00']] } }),
    });
    return ttydExtractor().buildAsset('map.hei_01', [disc]).flatMap(o => (o.kind === 'location' ? (o.location.map?.layers ?? []).flatMap(l => l.landmarks) : []));
};
const [turn, back, leave] = STEPS.filter(s => s.room === 'hei_01');

describe('a step’s mark on the Map', () => {
    const script = [call(THING, 0, 'bg_switch', -20, 40, 100), call(STANDS, KOOPS, 120, 0, 50)];

    it('TTYD-38: is at the thing, the person or the way out the step is about, and there only while it is next', () => {
        if (!turn || !back || !leave) throw new Error('the room lost its steps');
        const pins = pinsOf(script);
        const at = (id: string) => pins.find(p => p.id === id);
        const world = (x: number, y: number, z: number) => toMap('hei_01', [x, y, z]).map(n => Math.round(n * 10) / 10);
        expect(at(stepPinId(turn))).toMatchObject({ label: turn.title, world: world(-20, 40, 100), goal: { locationId: 'hei_01', pinId: stepPinId(turn) } });
        expect(at(stepPinId(back))?.world).toEqual(world(120, 0, 50));
        expect(at(stepPinId(leave))?.world).toEqual(pins.find(p => p.opensPlace === 'nok_00')?.world);
        const seen = (s: GameState) => { const when = at(stepPinId(back))?.revealWhen; return when && evaluate(when, s); };
        expect([seen(state(storyBefore(back) - 1)), seen(state(storyBefore(back)))]).toEqual(['unmet', 'met']);
    });

    it('TTYD-38: stops the build of a room whose scripts have no such thing', () => {
        expect(() => pinsOf(script.slice(0, 1))).toThrow(/hei_01 has nowhere for step_s-33/);
    });

    it('TTYD-38: reads a lock’s place past the number of its key', () => {
        expect(() => pinsOf([call(LOCK, 'bg_switch', 21, 30, 40, 50), ...script.slice(1)])).not.toThrow();
        expect(pinsOf([call(LOCK, 'bg_switch', 21, 30, 40, 50), ...script.slice(1)]).find(p => turn && p.id === stepPinId(turn))?.world).toEqual(toMap('hei_01', [30, 40, 50]).map(n => Math.round(n * 10) / 10));
    });
});
