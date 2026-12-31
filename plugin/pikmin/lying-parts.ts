/*! Derived from projectPiki/pikmin (CC0-1.0): the list its radar draws the parts from (RadarInfo), who holds one (BTeki::startAI, BossMgr's birth) and where a part lay at first (Pellet::startAI); the places are addresses.ts' */
import type { Mem1Reader } from '../gamecube/mem1.js';
import { KIND, PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S } from './addresses.js';
import { linked, readVec, type Vec } from './reads.js';

/** A ship part still in the area he is in. */
export interface LyingPart {
    readonly id: string;
    readonly at: Vec;
    /** where it lay at first; null while a creature holds it */
    readonly from: Vec | null;
}

/* the game itself puts a part back to its first spot when it lies nearer than this at the day's end */
const PUT_BACK_WITHIN = 40;
export const isMoved = ({ at, from }: { readonly at: Vec; readonly from: Vec | null }): boolean => from !== null && Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]) >= PUT_BACK_WITHIN;

const readId = (r: Mem1Reader, at: number): string => r.bytes(at, 4).toString('latin1', 0, 4);

function readLying(r: Mem1Reader, thing: number): LyingPart | undefined {
    const kind = r.u32(thing + O.t_kind);
    const at = readVec(r, thing + O.t_position);
    if (kind === KIND.thing) return { id: readId(r, r.u32(thing + O.l_what) + O.l_id), at, from: readVec(r, thing + O.l_from) };
    if (kind === KIND.creature) return { id: readId(r, r.u32(thing + O.e_who) + O.e_holds), at, from: null };
    if (kind >= KIND.firstBig && kind <= KIND.lastBig) return { id: readId(r, thing + O.g_holds), at, from: null };
    return undefined;
}

export function readLyingParts(r: Mem1Reader): LyingPart[] {
    const radar = r.u32(S.radar);
    if (radar === 0) return [];
    return linked(r, r.u32(radar + O.r_first), O.r_next).flatMap(link => {
        const thing = r.u32(link + O.r_thing);
        const part = thing === 0 ? undefined : readLying(r, thing);
        return part ? [part] : [];
    });
}
