/*! Derived from projectPiki/pikmin (CC0-1.0): where the game keeps the areas he has left (GeneratorCache); the places are addresses.ts' */
import { Unread, type Mem1Reader } from '../gamecube/mem1.js';
import { KEPT_BYTES, PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S } from './addresses.js';
import { linked } from './reads.js';
import { readKept, type KeptArea, type KeptSizes } from './store.js';

/** An area he has left, as the game keeps it. The one he is in is taken out as it loads. */
export interface AreaLeft {
    readonly stage: number;
    readonly sizes: KeptSizes;
    readonly data: Uint8Array;
}

export function readAreasLeft(r: Mem1Reader): AreaLeft[] {
    const store = r.u32(S.kept);
    if (store === 0) return [];
    const heap = r.u32(store + O.k_bytes);
    return linked(r, r.u32(store + O.k_first), O.k_next).map(area => {
        const three = (at: number): [number, number, number] => [r.u32(area + at), r.u32(area + at + 4), r.u32(area + at + 8)];
        const [from, total] = [r.u32(area + O.k_at), r.u32(area + O.k_total)];
        /* half written, or never made: no sample from this poll */
        if (from + total > KEPT_BYTES) throw new Unread(`pikmin: an area kept past the end, ${from} + ${total}`);
        const [placers, things, parts] = three(O.k_counts);
        return { stage: r.u32(area + O.k_stage), sizes: { placers, things, parts, bytes: three(O.k_sizes) }, data: r.bytes(heap + from, total).data };
    });
}

const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((byte, i) => byte === b[i]);

/** Reads what is kept, and an area anew only once its bytes change: at the end of a day there. */
export function keptOnce<A extends { readonly stage: number; readonly data: Uint8Array }, K>(read: (area: A) => K): (area: A) => K {
    const last = new Map<number, { readonly data: Uint8Array; readonly kept: K }>();
    return area => {
        const was = last.get(area.stage);
        if (was && same(was.data, area.data)) return was.kept;
        const kept = read(area);
        last.set(area.stage, { data: area.data, kept });
        return kept;
    };
}

export const keptReader = (): ((area: AreaLeft) => KeptArea) => keptOnce(({ data, sizes }) => readKept(data, sizes));
