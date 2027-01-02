import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { actor, type Extra } from '../fixtures/fake-stage.js';
import { blueCoinFlag, EPISODE_COUNTER, FLAG_BYTES, FLAG_SET, flagSet, NOZZLE, nozzleFlag, YOSHI, YOSHI_ELSEWHERE } from '../flags.js';
import { PIN_CATEGORIES } from '../pin-categories.js';
import { AREA, findPlace, type Place } from '../stages.js';
import { episodeWords } from '../words.js';
import { placePins } from './pins.js';
import { placed, sceneNodes } from './scene.js';
import type { PlacedThing } from './scenery.js';

const placeAt = (stage: number, episode = 0): Place => {
    const place = findPlace(stage, episode);
    if (!place) throw new Error(`no stage ${stage}`);
    return place;
};
const bianco = placeAt(2);
const plaza = placeAt(1);
const things = (...actors: Uint8Array[]): PlacedThing[] =>
    actors.flatMap(a => sceneNodes(a)).map(n => {
        const at = placed(n);
        return { node: n, at, name: at.rest.findText() };
    });
/* a real thing's reader has gone past its name already */
const pinsOf = (place: Place, ...episodes: Uint8Array[][]) => placePins(place, new Map(episodes.map((e, i) => [i, things(...e)])));
const one = (type: string, extra: readonly Extra[], place = bianco) => pinsOf(place, [actor(type, [100, 20, -30], extra)]);

const stateAt = (locationId: string, episode: number, flags: readonly number[] = []): GameState => {
    const bytes = Array.from({ length: FLAG_BYTES }, () => 0);
    for (const f of flags) bytes[f >> 3] = (bytes[f >> 3] ?? 0) | (1 << (f & 7));
    return { phase: 'in_stage', provenance: { source: 'ram', asOf: 1 }, locationId, position: null, objectives: {}, flags: {}, counters: { [EPISODE_COUNTER]: episode }, flagSets: { [FLAG_SET]: bytes } };
};
const met = (c: Condition | undefined, s: GameState): boolean => c !== undefined && evaluate(c, s) === 'met';

describe('what is marked', () => {
    it('SUNSHINE-06: a Shine Sprite, ticked by its own flag', () => {
        expect(one('Shine', ['shine', 'movie', 3])).toEqual([{ id: 'shine_3_0', kind: 'poi', world: [100, 20, -30], label: 'Shine Sprite', category: PIN_CATEGORIES.shines, tint: 'yellow', collectedBy: flagSet(3), context: 'Episode 4.' }]);
        /* one a scene keeps for its own use has no number of the save's */
        expect(one('Shine', ['shine', 'movie', -1])).toEqual([]);
    });

    it('SUNSHINE-06: a nozzle box, unlocked for this area by its own flag; the Hover Nozzle needs none', () => {
        expect(one('NozzleBox', ['NozzleBox', 'rocket_nozzle_item'])[0]).toMatchObject({ label: 'Rocket Nozzle', collectedBy: flagSet(nozzleFlag(AREA.bianco, NOZZLE.rocket)) });
        expect(one('NozzleBox', ['NozzleBox', 'back_nozzle_item'])[0]).toMatchObject({ label: 'Turbo Nozzle', collectedBy: flagSet(nozzleFlag(AREA.bianco, NOZZLE.turbo)) });
        const [hover] = one('NozzleBox', ['NozzleBox', 'normal_nozzle_item']);
        expect(hover).toMatchObject({ label: 'Hover Nozzle', category: PIN_CATEGORIES.nozzles });
        expect(hover?.collectedBy).toBeUndefined();
    });

    it('SUNSHINE-06, SUNSHINE-08: a Yoshi egg, unseen until one can hatch there', () => {
        expect(one('EggYoshi', ['eggYoshi'], plaza)[0]?.revealWhen).toEqual(flagSet(YOSHI));
        expect(one('EggYoshi', ['eggYoshi'])[0]?.revealWhen).toEqual(flagSet(YOSHI_ELSEWHERE));
    });

    it('SUNSHINE-37: the people with a name or a trade, and who takes the blue coins in the plaza alone', () => {
        const person = (type: string, place = bianco) => one(type, ['name', ...Array.from({ length: 13 }, () => -1)], place);
        expect(person('NPCPeach')).toMatchObject([{ id: 'person_peach_0', label: 'Peach', kind: 'npc', category: PIN_CATEGORIES.people }]);
        expect(person('NPCKinojii')[0]?.label).toBe('Toadsworth');
        expect(person('NPCRaccoonDog', plaza)[0]?.context).toContain('ten blue coins');
        expect(person('NPCRaccoonDog')[0]?.context).toBeUndefined();
        expect(person('NPCMonteMA')).toEqual([]);
    });

    it('SUNSHINE-37: who races Mario, once he has shown himself, and not the other of his class', () => {
        const he = (name: string) => pinsOf(bianco, [actor('EMario', [100, 20, -30], ['EMario'], { name })]);
        const [racer, ...more] = he('\x83\x82\x83\x93\x83e\x83}\x83\x93');
        expect(more).toEqual([]);
        expect(racer).toMatchObject({ label: 'Il Piantissimo', kind: 'npc', category: PIN_CATEGORIES.people });
        expect(met(racer?.revealWhen, stateAt('gelato-beach', 0))).toBe(false);
        expect(he('\x83}\x83\x8a\x83I')).toEqual([]);
    });

    it('SUNSHINE-56: what shuts the way says what opens it, once he has met that', () => {
        const [doors] = one('TurboNozzleDoor', ['nozzleDoor'], plaza);
        expect(doors).toMatchObject({ label: 'Double doors', category: PIN_CATEGORIES.ways });
        expect(doors?.context).toContain('Turbo Nozzle');
        expect([[], [nozzleFlag(AREA.bianco, NOZZLE.turbo)]].map(f => met(doors?.revealWhen, stateAt('delfino-plaza', 1, f)))).toEqual([false, true]);
        for (const type of ['OrangeSeal', 'CoverFruit']) {
            const [shut] = one(type, ['seal'], plaza);
            expect(shut?.context).toContain('Yoshi');
            expect([[], [YOSHI]].map(f => met(shut?.revealWhen, stateAt('delfino-plaza', 1, f)))).toEqual([false, true]);
        }
        /* the same doors, inside the hut that is kept far over the airstrip */
        expect(pinsOf(plaza, [actor('TurboNozzleDoor', [0, 10_500, 0], ['nozzleDoor'])])).toEqual([]);
    });

    it('SUNSHINE-06: a way in, named by where it leads, and hidden with that place', () => {
        expect(one('MapObjChangeStage', ['ChangeStage', 3], plaza)[0]).toMatchObject({ kind: 'exit', label: 'Ricco Harbor', category: PIN_CATEGORIES.ways, opensPlace: 'ricco-harbor', area: 'ricco-harbor' });
        /* back to where one is, or to a stage without a map */
        expect(one('MapObjChangeStage', ['ChangeStage', 1], plaza)).toEqual([]);
        expect(one('MapObjChangeStage', ['ChangeStage', 15], plaza)).toEqual([]);
    });

    it('SUNSHINE-06: what a scene keeps at the middle of the world is not there yet', () => {
        expect(pinsOf(bianco, [actor('CoinRed', [0, 0, 0], ['coin_red'])])).toEqual([]);
    });
});

describe('blue coins', () => {
    it.each([
        ['CoinBlue', ['coin_blue', 12], undefined],
        ['WaterHitPictureHideObj', ['HideObj', 12], 'Painted'],
        ['BeeHive', ['hive', 'path', 5, 12, -1], 'In a beehive'],
        ['BeeHive', ['hive', 'path', 5, -1, 12], 'The last bee'],
        ['ButterflyB', ['butterfly', 'path', 4, 12], 'Flies with butterflies'],
    ] as const)('SUNSHINE-06, SUNSHINE-07: a %s holding number 12 says how it is had', (type, extra, how) => {
        const [pin, ...more] = one(type, extra);
        expect(more).toEqual([]);
        expect(pin).toMatchObject({ label: 'Blue Coin', category: PIN_CATEGORIES.blue, collectedBy: flagSet(blueCoinFlag(AREA.bianco, 12)) });
        if (how) expect(pin?.context).toContain(how);
    });

    it.each([
        ['Butterfly', 'a gold coin'],
        ['ButterflyC', 'a 1-Up'],
    ])('SUNSHINE-06: a %s gives %s, whatever its number says', type => {
        expect(one(type, ['butterfly', 'path', 4, 12])).toEqual([]);
        expect(one(type, ['butterfly', 'path', 4, 200])).toEqual([]);
    });

    it('SUNSHINE-06: the event for a red coin gives one', () => {
        expect(one('WaterHitPictureHideObj', ['HideObj', 200])[0]).toMatchObject({ label: 'Red Coin', category: PIN_CATEGORIES.red });
        expect(one('WaterHitPictureHideObj', ['HideObj', 99])).toEqual([]);
    });
});

describe('SUNSHINE-05: the episodes of a pin', () => {
    const coin = (x: number) => actor('CoinRed', [x, 0, 5], ['coin_red']);

    it('is one pin in every episode that has it, and away in the others', () => {
        const pins = pinsOf(bianco, [coin(1000)], [], [coin(1100), coin(5000)]);
        expect(pins.map(p => [p.id, p.context])).toEqual([['red_0', 'Episodes 1, 3.'], ['red_1', 'Episode 3.']]);
        const away = pins[0]?.hiddenWhen;
        expect([0, 1, 2].map(e => met(away, stateAt('bianco-hills', e)))).toEqual([false, true, false]);
        /* seen from elsewhere, all of them show */
        expect(met(away, stateAt('ricco-harbor', 1))).toBe(false);
    });

    it('says nothing of episodes for what is always there, nor on a Shine Sprite, which names its own', () => {
        expect(pinsOf(bianco, [coin(1)], [coin(1)])[0]).not.toHaveProperty('hiddenWhen');
        expect(pinsOf(bianco, [actor('Shine', [5, 5, 5], ['shine', 'movie', 0])], [])[0]?.context).toBe('Episode 1.');
        /* the plaza's own steps are no episodes a player knows */
        expect(pinsOf(plaza, [coin(1)], [])[0]).not.toHaveProperty('context');
    });

    it.each([
        [[0], 'Episode 1'],
        [[0, 1], 'Episodes 1 and 2'],
        [[0, 2, 3, 4], 'Episodes 1, 3 to 5'],
    ])('%j reads %s', (episodes, words) => {
        expect(episodeWords(episodes)).toBe(words);
    });
});
