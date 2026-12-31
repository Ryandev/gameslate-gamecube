/*! Derived from projectPiki/pikmin2 (CC0-1.0): the chains of creature managers and life gauges (GeneralEnemyMgr, LifeGaugeMgr), and when the game shows a gauge and what it fills it from (EnemyBase) */
import { actorLabelToSlug, type EnemyActor } from '@mabelguide/sdk';
import type { Mem1Reader } from '../gamecube/mem1.js';
import { linked, type Vec } from '../pikmin/reads.js';
import { BLOYSTERS, MARK, PIKMIN2_OFFSETS as O, PIKMIN2_SYMBOLS as S } from './addresses.js';
import { BIG_ONES, FOE_NAMES, SURPRISES } from './creatures.js';
import { FOES, SURPRISE_NOTES } from './guide/creature-notes.js';

/*
 * The creatures of the area he is in. The game hangs a life gauge on every one it makes, shown or
 * not, so the gauges lead to all of them. One that hides, in the ground or as a leaf, has its gauge
 * taken away: that is how it is told from one that stands there to be seen. A small one that hides is
 * his to run into; of a big one the Map says that something waits there.
 */

export interface LiveFoe {
    readonly id: string;
    /** the game's own number of its kind */
    readonly kind: number;
    readonly at: Vec;
    /** what its life gauge shows; null for one that has none */
    readonly health: { readonly left: number; readonly full: number } | null;
    /** in the ground, or yet to drop from above */
    readonly hides: boolean;
}

const WORD = 4;
/* these never have a gauge, or not until they are hit: beetles, honeywisp, mamuta, the dweevil with a bomb */
const OFTEN_WITHOUT: ReadonlySet<number> = new Set([9, 10, 11, 16, 54, 93]);
/* these two wait in the ground with their gauge on. The game lets no spray touch them for just as long: the crawmad until it comes up (jigumoState.cpp), the chrysanthemum until it wakes (Hana.cpp) */
const CHRYSANTHEMUM = 84;
const BURROWS: ReadonlySet<number> = new Set([63, CHRYSANTHEMUM]);
const FROM = O.b_manager;
const FOE_BYTES = O.b_full + WORD - FROM;

function readKinds(r: Mem1Reader, managers: number): Map<number, number> {
    const links = linked(r, r.u32(managers + O.q_first), O.l_next);
    return new Map(r.many(links.map(at => at + O.q_kind), 2 * WORD).map(b => [b.readUInt32BE(WORD), b.readUInt32BE(0)]));
}

/** What a creature's marks and health say of whether it is there to be seen. */
function isHiding(kind: number, marks: number, unhurt: boolean): boolean {
    if ((marks & MARK.unseen) !== 0 || ((marks & MARK.gauge) === 0 && !OFTEN_WITHOUT.has(kind))) return true;
    return (BURROWS.has(kind) && (marks & MARK.untouched) !== 0) || (kind === CHRYSANTHEMUM && unhurt);
}

/** Every creature of the area; undefined before the game has made them, which is not the same as none. */
export function readFoes(r: Mem1Reader): LiveFoe[] | undefined {
    const [managers, gauges] = [r.u32(S.foes), r.u32(S.gauges)];
    if (managers === 0 || gauges === 0) return undefined;
    const kinds = readKinds(r, managers);
    const links = [gauges, gauges + O.j_hidden].flatMap(chain => linked(r, r.u32(chain + O.j_next), O.j_next));
    const whose = r.many(links.map(at => at + O.j_whose), WORD).map(b => b.readUInt32BE(0)).filter(at => at !== 0);
    return r.many(whose.map(at => at + FROM), FOE_BYTES).flatMap((b, i): LiveFoe[] => {
        const at = whose[i] ?? 0;
        /* the captains have a gauge too, and no manager of creatures */
        const family = kinds.get(b.readUInt32BE(O.b_manager - FROM));
        const kind = family === BLOYSTERS ? r.u32(at + O.b_bloyster) : family;
        if (kind === undefined || !pageOf(kind)) return [];
        const marks = b.readUInt32BE(O.b_marks - FROM);
        const [left, full] = [b.readFloatBE(O.b_left - FROM), b.readFloatBE(O.b_full - FROM)];
        const gauge = (marks & MARK.gauge) !== 0;
        /* no run has met a chrysanthemum: until one has, it is told of only once it is hurt, and then goes by its mark as the crawmad does */
        const hides = isHiding(kind, marks, left >= full);
        if ((marks & MARK.alive) === 0 || left <= 0 || (hides && !isBig(kind))) return [];
        const p = O.b_position - FROM;
        return [{ id: `foe-${at.toString(16)}`, kind, at: [b.readFloatBE(p), b.readFloatBE(p + WORD), b.readFloatBE(p + 2 * WORD)], health: gauge && !hides && full > 0 ? { left, full } : null, hides }];
    });
}

const isBig = (kind: number): boolean => BIG_ONES.some(b => b.kind === kind);

/** Its page in Ref, whose words are its card's, and what it is called; undefined for what is no creature to fight. */
function pageOf(kind: number): { readonly title: string; readonly name: string; readonly surprise: boolean } | undefined {
    const surprise = SURPRISES.find(s => s.kind === kind);
    if (surprise) return { title: SURPRISE_NOTES[surprise.id].title, name: SURPRISE_NOTES[surprise.id].title, surprise: true };
    const name = FOE_NAMES.get(kind);
    const title = FOES.find(f => f.kinds.includes(kind))?.title;
    return name !== undefined && title !== undefined ? { title, name, surprise: false } : undefined;
}

/** What the Map calls one he has not met. */
export const NOT_MET = '?';

/** As the Map draws them: one nobody expects has no name and no card until he has met it, and one that hides where a pin marks it is left to the pin. */
export function enemiesOf(foes: readonly LiveFoe[], { isMet, isMarked }: { readonly isMet: (kind: number) => boolean; readonly isMarked: (kind: number) => boolean }): EnemyActor[] {
    return foes.flatMap(({ id, kind, at: [x, y, z], health, hides }) => {
        const page = pageOf(kind);
        if (!page || (hides && isMarked(kind))) return [];
        const known = !page.surprise || isMet(kind);
        return {
            id,
            label: known ? page.name : NOT_MET,
            ...(known ? { notes: actorLabelToSlug(page.title) } : {}),
            x,
            y,
            z,
            ...(health ? { health: { left: Math.round(health.left), full: Math.round(health.full) } } : {}),
            ...(isBig(kind) ? { boss: true as const } : {}),
        };
    });
}
