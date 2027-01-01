import { evaluate, getCounterView, progressCountProblems, type Condition, type StepShow } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { stateWith, steps, story } from './fixtures/story.js';
import { blueCoinFlag, flagSet, SHINES, visitedFlag } from './flags.js';
import { FOUND, TO_TRADE } from './found.js';
import { checklists } from './guide/checklists.js';
import { creatureFacts } from './guide/creature-notes.js';
import { itemGuide } from './guide/item-guide.js';
import { missions, sideMissions } from './guide/missions.js';
import { ICON } from './icons.js';
import { catalogue } from './pack.js';
import { AREA, PLACES, type Place } from './stages.js';
import { blueCoinLists } from './tools/blue-coins.js';
import { SceneReader } from './tools/scene.js';
import type { PlacedThing } from './tools/scenery.js';

const met = (c: Condition | undefined, state = stateWith([])): boolean => c === undefined || evaluate(c, state) === 'met';
const shineLists = checklists.filter(l => l.entries);

describe('the lists a count opens', () => {
    it('SUNSHINE-31: every count with an end opens one, and every Shine Sprite is a row of one', () => {
        expect(progressCountProblems(catalogue)).toEqual([]);
        expect(checklists.map(l => l.counter).sort()).toEqual(FOUND.flatMap(f => [`shines${f.id}`, `blueCoins${f.id}`]).sort());
        const rows = shineLists.flatMap(l => l.entries ?? []);
        expect(rows.map(r => JSON.stringify(r.collectedBy)).sort()).toEqual(Array.from({ length: SHINES }, (_, no) => JSON.stringify(flagSet(no))).sort());
        expect(rows.filter(r => !r.where).map(r => r.id)).toEqual([]);
    });

    it('SUNSHINE-31: what a list has left is what its count says', () => {
        for (const { state } of story) for (const list of shineLists) {
            const counter = catalogue.counters.find(c => c.id === list.counter);
            const got = (list.entries ?? []).filter(r => met(r.collectedBy, state)).length;
            const view = counter && met(list.revealWhen, state) && state.counters?.[counter.id] !== undefined ? getCounterView(counter, state) : undefined;
            if (view) expect(view.text, list.id).toBe(`${got}/${list.entries?.length}`);
        }
    });

    it('SUNSHINE-31: a row is named once it can be had, and never before', () => {
        for (const row of shineLists.flatMap(l => l.entries ?? [])) {
            const quest = sideMissions.find(m => JSON.stringify(m.done) === JSON.stringify(row.collectedBy)) ?? steps.find(s => JSON.stringify(s.done) === JSON.stringify(row.collectedBy));
            if (quest) expect(row.revealWhen, row.id).toEqual(quest.revealWhen);
        }
    });
});

/* a coin lying at a spot, as a scene has it */
function coin(event: number, x: number): PlacedThing {
    const data = new Uint8Array(4);
    new DataView(data.buffer).setInt32(0, event);
    return { node: { type: 'CoinBlue', name: 'coin', data }, name: undefined, at: { at: [x, 0, 1], turn: [0, 0, 0], scale: [1, 1, 1], character: '', rest: new SceneReader(data) } };
}

describe('the lists of blue coins', () => {
    /* Bianco Hills: coin 0 always, coin 1 in episodes 4 to 8, coin 2 somewhere else in episode 8, the rest always */
    const scenes = (place: Place): Map<number, PlacedThing[]> => {
        const f = FOUND.find(x => x.area === place.area);
        const first = PLACES.find(p => p.area === place.area && (place.area !== AREA.plaza || p.id === 'delfino-plaza'));
        if (!f || first !== place) return new Map();
        const from = place.area === AREA.corona ? 20 : 0;
        const all = Array.from({ length: f.blueCoins }, (_, i) => from + i);
        return new Map(Array.from({ length: 8 }, (_, e) => [e, all.filter(no => place.id !== 'bianco-hills' || no !== 1 || e >= 3).map(no => coin(no, place.id === 'bianco-hills' && no === 2 && e === 7 ? 90_000 : no * 1000 + 1))]));
    };
    const out = blueCoinLists(scenes);
    const lists = JSON.parse(out.kind === 'notes' ? out.json : '{}') as Record<string, { id: string; name: string; locationName: string; where: string; pinId: string; collectedBy: Condition }[]>;
    const row = (no: number) => lists['Bianco']?.find(r => r.id === `blue_${AREA.bianco}_${no}`);

    it('SUNSHINE-32: counts a coin under its place, or under the episodes that have it', () => {
        expect(row(0)).toMatchObject({ name: 'In the open', locationName: 'Bianco Hills', where: 'Nothing hides it.' });
        expect(row(1)?.locationName).toBe('Bianco Hills, episodes 4 to 8');
        expect(row(2)).toMatchObject({ locationName: 'Bianco Hills', pinId: `blue_${AREA.bianco}_2_0` });
        expect(row(2)?.where).toContain('Its spot changes with the episode');
        expect(lists['Bianco']?.at(-1)).toEqual(row(1));
    });

    it('SUNSHINE-32: a row is ticked by the save’s own mark of that coin, and has no reveal of its own', () => {
        expect(met(row(1)?.collectedBy, stateWith([visitedFlag(AREA.bianco), blueCoinFlag(AREA.bianco, 1)]))).toBe(true);
        expect(met(row(1)?.collectedBy, stateWith([visitedFlag(AREA.bianco), blueCoinFlag(AREA.ricco, 1), blueCoinFlag(AREA.bianco, 2)]))).toBe(false);
        expect(Object.values(lists).flat().filter(r => 'revealWhen' in r)).toEqual([]);
    });

    it('SUNSHINE-32: a disc with a coin too few is refused, not listed short', () => {
        expect(() => blueCoinLists(p => (p.id === 'ricco-harbor' ? new Map() : scenes(p)))).toThrow(/Ricco: 0 blue coins/);
    });
});

describe('a step’s picture and needs', () => {
    const pictured = (s: StepShow): boolean => ('actor' in s ? creatureFacts()[s.actor]?.picture !== undefined : 'item' in s ? catalogue.items.some(i => i.id === s.item && i.icon) : Object.values<string>(ICON).includes(s.icon));

    it('SUNSHINE-33: every step has one the pack can draw', () => {
        expect(steps.filter(s => !s.shows?.length).map(s => s.id)).toEqual([]);
        expect(steps.flatMap(s => s.shows ?? []).filter(s => !pictured(s))).toEqual([]);
    });

    it('SUNSHINE-33: a picture shows nobody he hasn’t met by then', () => {
        const early = story.flatMap(({ step, state }) => (step.shows ?? []).flatMap(s => ('actor' in s && !met(creatureFacts()[s.actor]?.seenWhen, state) ? [`${step.id}: ${s.actor}`] : [])));
        expect(early).toEqual([]);
    });

    it('SUNSHINE-34: a step or quest that can’t be done with the Hover Nozzle alone says what it takes', () => {
        const asks = /Rocket Nozzle|Turbo Nozzle|red box|Yoshi/;
        /* where the thing is what the step gives, or only one way of several */
        const gives = ['turbo-nozzle', 'rocket-nozzle', 'egg-thief', 'sirena-beach-100-coins', 'pianta-village-100-coins'];
        expect(steps.filter(s => asks.test(s.text) && !s.needs && !gives.includes(s.id)).map(s => s.id)).toEqual([]);
        expect(missions.filter(m => asks.test(m.detail ?? '') && !m.needsText && !gives.includes(m.id)).map(m => m.id)).toEqual([]);
        for (const id of ['ricco-harbor-3', 'enter-pianta', 'finish']) expect(steps.find(s => s.id === id)?.needs, id).toEqual([ICON.rocket]);
    });

    it('SUNSHINE-34: what a step needs can be had while it is Next', () => {
        const reveal = (id: string) => catalogue.items.find(i => i.id === id)?.revealWhen;
        const tooEarly = story.flatMap(({ step, state }) => (step.needs ?? []).filter(id => !met(reveal(id), state)).map(id => `${step.id}: ${id}`));
        expect(tooEarly).toEqual([]);
    });

    it('SUNSHINE-35: four in five of the steps and of the quests open their place', () => {
        expect(steps.filter(s => s.pinId).length / steps.length).toBeGreaterThanOrEqual(0.8);
        expect(missions.filter(m => m.pins?.length).length / missions.length).toBeGreaterThanOrEqual(0.8);
    });

    it('SUNSHINE-36: every thing he can carry has a page, and all but the nozzle he always has open the Map', () => {
        expect(itemGuide.map(e => e.item)).toEqual(catalogue.items.map(i => i.id));
        expect(itemGuide.filter(e => !e.pins).map(e => e.item)).toEqual([ICON.squirt]);
        for (const e of itemGuide) expect(e.revealWhen, e.id).toEqual(catalogue.items.find(i => i.id === e.item)?.revealWhen);
    });

    it('SUNSHINE-36: no list takes the place of those questions, as one named like a pin does', () => {
        const pins = (catalogue.pinRules ?? []).map(r => r.match.label);
        expect(pins).toContain('Blue Coin');
        expect(catalogue.collectibles.map(c => c.noun).filter(n => pins.includes(n))).toEqual([]);
    });

    it('SUNSHINE-36: the questions for the chat are the game’s own, and wait for a game', () => {
        expect(catalogue.chips.length).toBeGreaterThanOrEqual(3);
        for (const c of catalogue.chips) expect(c.when, c.id).toBeDefined();
    });

    it('SUNSHINE-36: the one with a time of its own is the first of four, and without it the app’s own "Next step here" has a place', () => {
        const SHOWN_AT_MOST = 4;
        const offered = (toTrade: number) => {
            const state = stateWith([]);
            return catalogue.chips.filter(c => c.when && evaluate(c.when, { ...state, counters: { ...state.counters, [TO_TRADE]: toTrade } }) === 'met').map(c => c.id);
        };
        expect(offered(10)).toHaveLength(SHOWN_AT_MOST);
        expect(offered(10)[0]).toBe('trade');
        expect(offered(9)).toHaveLength(SHOWN_AT_MOST - 1);
    });
});
