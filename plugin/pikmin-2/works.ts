/*! Derived from projectPiki/pikmin2 (CC0-1.0): where the game keeps the areas he has left and what places each thing of the one he is in (GeneratorCache, Generator); the places are addresses.ts' */
import { Unread, type Mem1Reader } from '../gamecube/mem1.js';
import { linked } from '../pikmin/reads.js';
import { KEPT_BYTES, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S, PLACES_ITEM, WORK_KINDS } from './addresses.js';
import { KEEPS, keptSpot, PAPER_BAG, type KeptSizes, type KeptWork } from './kept.js';

/** An area he has left, as the game keeps it. The one he is in is taken out as it loads. */
export interface AreaLeft {
    readonly stage: number;
    readonly sizes: KeptSizes;
    readonly data: Uint8Array;
}

export function readAreasLeft(r: Mem1Reader): AreaLeft[] {
    const store = r.u32(S.kept);
    if (store === 0) return [];
    const heap = r.u32(store + O.h_bytes);
    return linked(r, r.u32(store + O.l_first), O.l_next).map(area => {
        const n = (at: number): number => r.u32(area + at);
        const [from, total] = [n(O.h_at), n(O.h_total)];
        /* half written, or never made: no sample from this poll */
        if (from + total > KEPT_BYTES) throw new Unread(`pikmin-2: an area kept past the end, ${from} + ${total}`);
        return { stage: n(O.h_course), sizes: { placers: n(O.h_placerCount), things: n(O.h_thingCount), bytes: [n(O.h_placerBytes), n(O.h_thingBytes)] }, data: r.bytes(heap + from, total).data };
    });
}

/** Whether a thing is dealt with; undefined where there is nothing to be done with it. */
function readDone(r: Mem1Reader, { kind, thing, gone }: { readonly kind: number; readonly thing: number; readonly gone: boolean }): boolean | undefined {
    const kinds: readonly number[] = Object.values(WORK_KINDS);
    if (!kinds.includes(kind)) return undefined;
    /* a clog knocked out is gone, and only its placer is left to say so */
    if (thing === 0) return gone;
    switch (kind) {
        case WORK_KINDS.gate:
        case WORK_KINDS.electricGate:
            return r.u32(thing + O.w_gateDown) >= r.u32(thing + O.w_gateParts);
        case WORK_KINDS.bridge:
            return r.u32(thing + O.w_bridgeBuilt) >= r.u32(thing + O.w_bridgeParts);
        case WORK_KINDS.bag:
            return r.u8(thing + O.w_bagType) === PAPER_BAG ? r.u8(thing + O.w_bagPressed) !== 0 : undefined;
        default:
            /* a clog that still stands */
            return false;
    }
}

/** The gates, bridges, paper bags and clogs of the area he is in. */
export function readWorks(r: Mem1Reader): KeptWork[] {
    const store = r.u32(S.kept);
    if (store === 0) return [];
    return linked(r, r.u32(store + O.h_placers), O.l_next).flatMap(at => {
        const placer = r.bytes(at, O.e_bytes);
        const object = placer.readUInt32BE(O.e_object);
        if (object === 0 || (placer.readUInt16BE(O.e_keeps) & KEEPS.thing) === 0 || placer.readUInt32BE(O.e_id) !== PLACES_ITEM) return [];
        const done = readDone(r, { kind: r.u32(r.u32(object + O.i_kind)), thing: placer.readUInt32BE(O.e_thing), gone: placer.readUInt32BE(O.e_deaths) > 0 });
        const spot = (axis: number): number => keptSpot(placer.readFloatBE(O.e_position + axis), placer.readFloatBE(O.e_offset + axis));
        return done === undefined ? [] : [{ spot: [spot(0), spot(8)], done }];
    });
}
