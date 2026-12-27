/*! Derived from zeldaret/tww (CC0-1.0): the charts' save bits (d_save.h's dSv_player_map_c, d_save.cpp's isGetMap, isCompleteMap and isTriforce, d_com_inf_game.h's collect-map accessors, d_item.cpp's item_func_collectmapNN, d_a_salvage.cpp's onCompleteCollectMap) and the chart table's layout (d_menu_fmapSv.h's aramCmapDatPnt_t) */
import type { Bytes, CollectibleSet, Condition } from '@gameslate/sdk';
import { TWW_OFFSETS as O } from './addresses.js';
import { TINGLE_FEE, TREASURE_CHARTS, TRIFORCE_CHARTS, type ChartGuide } from './guide/charts.js';
import { TRIFORCE_QUEST_STARTED } from './guide/conditions.js';

/*
 * The charts, by the save's own number for each (its "collect map" number, 1 to 61): chart n's
 * bit is n - 1 of three 128-bit sets in dSv_player_map_c, each four big-endian words:
 *
 * - held (field_0x0[1], isGetMap): set by the chart's item (item_func_collectmapNN);
 * - salvaged (field_0x0[3], isCompleteMap): set as its sunken chest comes up (d_a_salvage.cpp),
 *   and what the chart screen counts as finished (dMenu_Fmap2_c::calcFinCollectMap);
 * - deciphered (field_0x81, isTriforce): one byte, a Triforce Chart Tingle has read.
 *
 * Triforce Chart n is collect map n. A Treasure Chart's number is the chart screen's: the disc's
 * chart table (res/Msg/fmapres.arc's data/cmapdat.bin, aramCmapDatPnt_t) lists Treasure Chart n
 * at cmapNo n + 8, beside its collect-map number and its sea square. The table below is that
 * column of ids, checked against the disc by the gated test (tools/disc.test.ts), which also
 * holds each chart's square to the guide's.
 */

const WORDS = 4;
const BITS_PER_WORD = 32;
const BITS_PER_BYTE = 8;
export const CHART_SET_BYTES = WORDS * 4;

/** Treasure Chart n's collect-map number, at index n - 1. */
export const TREASURE_CHART_COLLECT_NO: readonly number[] = [
    24, 17, 31, 30, 13, 21, 51, 43, 37, 33, 9, 22, 48, 34, 10, 28, 40, 27, 46, 12, 49, 38, 14, 20, 41, 44, 50, 29, 25, 11, 15,
    47, 16, 26, 23, 39, 42, 18, 19, 32, 45,
];
export const TRIFORCE_CHART_COUNT = 8;
/** The chart table's cmapNo for Treasure Chart 1: the eight Triforce Charts come first. */
export const TREASURE_CMAP_OFFSET = TRIFORCE_CHART_COUNT;

export const CHARTS_HELD_SET = 'chartsHeld';
export const CHARTS_SALVAGED_SET = 'chartsSalvaged';
export const CHARTS_DECIPHERED_SET = 'chartsDeciphered';

/** A chart's collect-map number: the game's own for a Triforce Chart, the table's for a Treasure Chart. */
export function chartCollectNo(chart: Pick<ChartGuide, 'kind' | 'no'>): number {
    const no = chart.kind === 'triforce' ? chart.no : TREASURE_CHART_COLLECT_NO[chart.no - 1];
    if (no === undefined || (chart.kind === 'triforce' && (no < 1 || no > TRIFORCE_CHART_COUNT)))
        throw new Error(`wind-waker: no ${chart.kind} chart ${chart.no}`);
    return no;
}

const chartBit = (set: string, collectNo: number): Condition => ({
    bit: { set, index: (collectNo - 1) >> 3, mask: 1 << ((collectNo - 1) & 7) },
});

/** A chart's sunken treasure brought up, by its collect-map number: what a chart spot's salvage
 * sets (d_a_salvage.cpp's end_salvage) and what stops every spot of that chart appearing again
 * (d_salvage.cpp's entry). */
export const chartSalvagedBy = (collectNo: number): Condition => chartBit(CHARTS_SALVAGED_SET, collectNo);

/** A chart held, by its collect-map number (isGetMap). */
export const chartHeldBy = (collectNo: number): Condition => chartBit(CHARTS_HELD_SET, collectNo);

/** One of the 128-bit sets, as the bytes a flag set numbers its bits by: bit n - 1 is chart n's. */
function readChartBits(p: Bytes, at: number): number[] {
    const out: number[] = [];
    for (let w = 0; w < WORDS; w++) {
        const word = p.readUInt32BE(at + w * 4);
        for (let b = 0; b < BITS_PER_WORD / BITS_PER_BYTE; b++) out.push((word >>> (b * BITS_PER_BYTE)) & 0xff);
    }
    return out;
}

/** The three chart sets, from dSv_player_c's bytes. */
export function chartFlagSets(p: Bytes): Record<string, number[]> {
    return {
        [CHARTS_HELD_SET]: readChartBits(p, O.map + O.mapGet),
        [CHARTS_SALVAGED_SET]: readChartBits(p, O.map + O.mapComplete),
        [CHARTS_DECIPHERED_SET]: [p.readUInt8(O.map + O.mapTriforce)],
    };
}

const has = (set: readonly number[], collectNo: number): boolean =>
    ((set[(collectNo - 1) >> 3] ?? 0) & (1 << ((collectNo - 1) & 7))) !== 0;

/** The checklists' counts: Treasure and Triforce Charts held, apart (a total of both would count the
 * Triforce Charts before their hunt, TWW-49), Triforce Charts deciphered, treasure salvaged. */
export function chartCounters(sets: Readonly<Record<string, readonly number[]>>): Record<string, number> {
    const held = sets[CHARTS_HELD_SET] ?? [];
    const salvaged = sets[CHARTS_SALVAGED_SET] ?? [];
    const deciphered = sets[CHARTS_DECIPHERED_SET] ?? [];
    return {
        treasureCharts: TREASURE_CHARTS.filter(c => has(held, chartCollectNo(c))).length,
        triforceCharts: TRIFORCE_CHARTS.filter(c => has(held, chartCollectNo(c))).length,
        chartsDeciphered: TRIFORCE_CHARTS.filter(c => has(deciphered, c.no)).length,
        chartTreasure: TREASURE_CHARTS.filter(c => has(salvaged, chartCollectNo(c))).length,
    };
}

/* every row's picture: the chart screen's own for its kind (d_item_data.cpp's item_resource for
 * the collect maps: cmap_tri2 for the Triforce Charts, cmap_treasure2 for the Treasure Charts) */
export const chartIcon = (c: Pick<ChartGuide, 'kind'>): string => (c.kind === 'triforce' ? 'chart-triforce' : 'chart-treasure');

const sorted = (charts: readonly ChartGuide[]): ChartGuide[] => [...charts].sort((a, b) => a.no - b.no);

/** A row's where: the chart's own spot, then the square its chest is sunk in; what the chest holds
 * is the row's Reward (ITEMS-32), never part of this sentence. */
export const chartWhere = (c: ChartGuide): string => `${c.where} Its sunken chest lies at ${c.place} (${c.square}).`;

/* a Triforce Chart's shard comes up only once Tingle has read it, for his fee */
const chartNeeds = (c: ChartGuide): { needs?: string[][] } => (c.kind === 'triforce' ? { needs: [[TINGLE_FEE]] } : {});

/* a chart held: its row in its kind's checklist */
const heldRow = (c: ChartGuide) => ({
    id: c.id,
    name: c.kind === 'triforce' ? `Triforce Chart ${c.no}` : `Treasure Chart ${c.no}`,
    collectedBy: chartHeldBy(chartCollectNo(c)),
    where: chartWhere(c),
    reward: c.treasure,
    ...chartNeeds(c),
    ...(c.needItems.length > 0 ? { needItems: [...c.needItems] } : {}),
    icon: chartIcon(c),
});

/** The 41 Treasure Charts held, each by its number. */
export function treasureChartsHeldChecklist(): CollectibleSet {
    return {
        id: 'treasure-charts-held',
        title: 'Treasure Charts',
        noun: 'Treasure Chart',
        icon: 'chart-treasure',
        counter: 'treasureCharts',
        entries: sorted(TREASURE_CHARTS).map(heldRow),
    };
}

/** The eight Triforce Charts held: a set of their own, so no count drawn before their hunt
 * includes them (TWW-49). */
export function triforceChartsHeldChecklist(): CollectibleSet {
    return {
        id: 'triforce-charts-held',
        /* the title is drawn at every level, so it names no Triforce, as "Charts deciphered" doesn't */
        title: 'Charts to decipher',
        noun: 'Triforce Chart',
        icon: 'chart-triforce',
        counter: 'triforceCharts',
        revealWhen: TRIFORCE_QUEST_STARTED,
        entries: sorted(TRIFORCE_CHARTS).map(heldRow),
    };
}

/** The Triforce Charts Tingle has deciphered. */
export function chartsDecipheredChecklist(): CollectibleSet {
    return {
        id: 'deciphered-charts',
        /* the title is drawn at every level, so it names no Triforce (Ref's Triforce Charts wait for their hunt) */
        title: 'Charts deciphered',
        noun: 'deciphered chart',
        icon: 'chart-triforce',
        counter: 'chartsDeciphered',
        revealWhen: TRIFORCE_QUEST_STARTED,
        entries: sorted(TRIFORCE_CHARTS).map(c => ({
            id: `${c.id}-deciphered`,
            name: `Triforce Chart ${c.no}`,
            locationName: `${c.place} (${c.square})`,
            collectedBy: chartBit(CHARTS_DECIPHERED_SET, c.no),
            where: chartWhere(c),
            reward: c.treasure,
            ...chartNeeds(c),
            ...(c.needItems.length > 0 ? { needItems: [...c.needItems] } : {}),
            icon: chartIcon(c),
        })),
    };
}

/** Each Treasure Chart's sunken chest, salvaged or not, under the square it lies in. */
export function chartTreasureChecklist(): CollectibleSet {
    return {
        id: 'chart-treasure',
        title: 'Treasure Charts salvaged',
        noun: 'salvaged Treasure Chart chest',
        icon: 'chart-treasure',
        counter: 'chartTreasure',
        entries: sorted(TREASURE_CHARTS).map(c => ({
            id: `${c.id}-salvaged`,
            name: `Treasure Chart ${c.no}`,
            locationName: `${c.place} (${c.square})`,
            collectedBy: chartBit(CHARTS_SALVAGED_SET, chartCollectNo(c)),
            where: chartWhere(c),
            reward: c.treasure,
            ...chartNeeds(c),
            ...(c.needItems.length > 0 ? { needItems: [...c.needItems] } : {}),
            icon: chartIcon(c),
        })),
    };
}
