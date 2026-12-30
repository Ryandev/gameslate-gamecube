/*! Derived from zeldaret/tww (CC0-1.0): the charts' save bits (d_save.cpp's isGetMap and isCompleteMap), as charts.ts reads them */
import type { Condition } from '@mabelguide/sdk';

/* The conditions on a chart's bits, apart from charts.ts's checklists: those need the guide's
 * conditions, which need these. */

export const TRIFORCE_CHART_COUNT = 8;

export const CHARTS_HELD_SET = 'chartsHeld';
export const CHARTS_SALVAGED_SET = 'chartsSalvaged';
export const CHARTS_DECIPHERED_SET = 'chartsDeciphered';

export const chartBit = (set: string, collectNo: number): Condition => ({
    bit: { set, index: (collectNo - 1) >> 3, mask: 1 << ((collectNo - 1) & 7) },
});

/** A chart's sunken treasure brought up, by its collect-map number: what a chart spot's salvage
 * sets (d_a_salvage.cpp's end_salvage) and what stops every spot of that chart appearing again
 * (d_salvage.cpp's entry). */
export const chartSalvagedBy = (collectNo: number): Condition => chartBit(CHARTS_SALVAGED_SET, collectNo);

/** A chart held, by its collect-map number (isGetMap). */
export const chartHeldBy = (collectNo: number): Condition => chartBit(CHARTS_HELD_SET, collectNo);
