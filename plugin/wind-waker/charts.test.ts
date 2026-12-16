import { checkCatalogue, getCollectibleStatus, type CollectibleSet, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import {
    chartCollectNo,
    chartsDecipheredChecklist,
    chartTreasureChecklist,
    TREASURE_CHART_COLLECT_NO,
    treasureChartsHeldChecklist,
    triforceChartsHeldChecklist,
} from './charts.js';
import { TREASURE_CHARTS, TRIFORCE_CHARTS } from './guide/charts.js';
import { TWW_ALL_GROUPS, TWW_TRACKED } from './evidence.js';
import { fakeTwwMem1, fakeTwwMemory, type FakeTww } from './fixtures/fake-tww.js';
import { catalogue } from './pack.js';
import { readTwwRaw, twwState } from './source.js';
import { TWW_ICON_TEXTURES } from './icons.js';

const decode = (f: FakeTww, tracked = TWW_ALL_GROUPS): GameState => {
    const raw = readTwwRaw(fakeTwwMemory(fakeTwwMem1({ stayNo: 3, ...f })), tracked);
    if (!raw) throw new Error('no read');
    return twwState(raw, 1, tracked);
};
const statusIn = (set: CollectibleSet, state: GameState, id: string) => {
    const e = set.entries?.find(x => x.id === id);
    if (!e) throw new Error(`no row ${id}`);
    return getCollectibleStatus(e, state);
};
/* the collect-map numbers no Treasure or Triforce Chart takes: Tingle's (35), the Ghost Ship's (36)
 * and the ten island charts (52 to 61) */
const OTHER_CHARTS = [35, 36, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61];

describe('the charts (TWW-40)', () => {
    it('TWW-40: numbers the 41 Treasure Charts and 8 Triforce Charts once each, from the save’s 49 chart bits', () => {
        expect(TREASURE_CHARTS.map(c => c.no).sort((a, b) => a - b)).toEqual(Array.from({ length: 41 }, (_, i) => i + 1));
        expect(TRIFORCE_CHARTS.map(c => c.no).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
        const used = [...TREASURE_CHARTS, ...TRIFORCE_CHARTS].map(chartCollectNo);
        expect(new Set(used).size).toBe(49);
        expect(used.filter(n => OTHER_CHARTS.includes(n) || n < 1 || n > 61)).toEqual([]);
        expect(TREASURE_CHART_COLLECT_NO).toHaveLength(41);
    });

    it('TWW-40: a chart reads held from its own bit, and no other chart does', () => {
        /* Treasure Chart 1 is collect map 24, Triforce Chart 3 is 3: past the first word and in it */
        const state = decode({ chartsHeld: [24, 3] });
        const treasure = treasureChartsHeldChecklist();
        const triforce = triforceChartsHeldChecklist();
        expect(statusIn(treasure, state, 'treasure-chart-1')).toBe('collected');
        expect(statusIn(triforce, state, 'triforce-chart-3')).toBe('collected');
        const others = [...(treasure.entries ?? []), ...(triforce.entries ?? [])].filter(e => !['treasure-chart-1', 'triforce-chart-3'].includes(e.id));
        expect(others.filter(e => getCollectibleStatus(e, state) !== 'missing').map(e => e.id)).toEqual([]);
        /* each kind counted apart (TWW-49) */
        expect(state.counters).toMatchObject({ treasureCharts: 1, triforceCharts: 1 });
    });

    it('TWW-40: a chart’s treasure reads salvaged from the salvage set, not the held one', () => {
        const state = decode({ chartsHeld: [17], chartsSalvaged: [24] });
        const salvaged = chartTreasureChecklist();
        expect(statusIn(salvaged, state, 'treasure-chart-1-salvaged')).toBe('collected');
        expect(statusIn(salvaged, state, 'treasure-chart-2-salvaged')).toBe('missing');
        expect(state.counters?.['chartTreasure']).toBe(1);
    });

    it('TWW-40: a Triforce Chart reads deciphered from its bit of the deciphered byte', () => {
        const state = decode({ chartsDeciphered: 0b1000_0001 });
        const deciphered = chartsDecipheredChecklist();
        expect(statusIn(deciphered, state, 'triforce-chart-1-deciphered')).toBe('collected');
        expect(statusIn(deciphered, state, 'triforce-chart-8-deciphered')).toBe('collected');
        expect(statusIn(deciphered, state, 'triforce-chart-2-deciphered')).toBe('missing');
        expect(state.counters?.['chartsDeciphered']).toBe(2);
    });

    it('TWW-40: ships the charts, every row held, salvaged or deciphered or not (runs cb5-ql1 and cb5-ql3)', () => {
        expect(TWW_TRACKED.has('charts')).toBe(true);
        /* Treasure Chart 1 (collect map 24) held and its treasure up, Triforce Chart 1 deciphered */
        const state = decode({ chartsHeld: [24], chartsSalvaged: [24], chartsDeciphered: 1 }, TWW_TRACKED);
        expect(state).not.toBeNull();
        for (const set of [treasureChartsHeldChecklist(), triforceChartsHeldChecklist(), chartsDecipheredChecklist(), chartTreasureChecklist()])
            for (const e of set.entries ?? []) expect(getCollectibleStatus(e, state), e.id).not.toBe('untracked');
        expect(state.counters).toMatchObject({ treasureCharts: 1, triforceCharts: 0, chartsDeciphered: 1, chartTreasure: 1 });
    });

    it('TWW-40: every row says where, has its kind’s picture from the disc, and the Charts card opens all four', () => {
        for (const set of [treasureChartsHeldChecklist(), triforceChartsHeldChecklist(), chartsDecipheredChecklist(), chartTreasureChecklist()]) {
            for (const e of set.entries ?? []) {
                expect(e.where, e.id).toBeTruthy();
                expect(TWW_ICON_TEXTURES[e.icon ?? ''], e.id).toBeDefined();
            }
            expect(catalogue.collectibles.some(c => c.id === set.id)).toBe(true);
        }
        const card = catalogue.inventoryLayouts?.find(l => l.id === 'charts');
        expect(card).toMatchObject({ kind: 'counters', counters: ['treasureCharts', 'chartTreasure', 'triforceCharts', 'chartsDeciphered'] });
        expect(checkCatalogue(catalogue)).toEqual([]);
    });
});
