/*! Derived from projectPiki/pikmin (CC0-1.0): the list its radar draws the parts from (RadarInfo), who holds one (BTeki::startAI, BossMgr's birth) and where a part lay at first (Pellet::startAI); the places are addresses.ts' */
import type { Mem1Reader } from '../gamecube/mem1.js';
import { KIND, PIKMIN_OFFSETS as O, PIKMIN_SYMBOLS as S } from './addresses.js';
import { isHeldAtFirst } from './parts.js';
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
type Lying = Pick<LyingPart, 'id' | 'at' | 'from'>;

/**
 * Whether a part is somewhere else than its pin. One a creature held lies where the creature fell,
 * and the game takes that for its first spot, so for those lying anywhere is having moved.
 */
const hasMoved = ({ id, at }: Lying, first: Vec): boolean => isHeldAtFirst(id) || Math.hypot(at[0] - first[0], at[1] - first[1], at[2] - first[2]) >= PUT_BACK_WITHIN;

/**
 * Tells from one read to the next which parts lie somewhere else. The game takes a part's place for
 * its first spot whenever it loads an area again, so the first spot told is the one that counts: it
 * is read while he chooses an area, from what the game kept of it.
 */
export function movedKeeper(): { readonly isMoved: (part: Lying) => boolean; readonly forget: () => void } {
    const first = new Map<string, Vec>();
    return {
        isMoved: part => {
            if (part.from === null) return false;
            const spot = first.get(part.id) ?? part.from;
            first.set(part.id, spot);
            return hasMoved(part, spot);
        },
        forget: () => first.clear(),
    };
}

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
