import type { CollisionTriangle, Water } from '../tools/collision.js';
import type { Vec } from '../tools/places.js';

/*
 * Whether a captain walks up to a thing, or who has to be thrown up to it, worked out from an area's collision alone:
 * the tests hold what Missions says about getting at a treasure against it.
 */

/* the ground is looked at in spots this far apart */
const GRID = 10;
/* flatter than this the game takes a triangle for floor (MoveInfo's floor threshold) */
const FLOOR_UP = 0.6;
/* the steepest such floor, from one spot to the next */
const STEP = (GRID * Math.sqrt(1 - FLOOR_UP ** 2)) / FLOOR_UP;
/* a spot of ground may lie this far over or under the thing that stands on it */
const NEAR = 30;
/* what lands on a thing's ledge no further off than this is taken to get at it: ours, not the game's */
const BESIDE = 200;

interface Spot {
    readonly i: number;
    readonly j: number;
    readonly h: number;
    readonly slips: boolean;
}

type Ground = ReadonlyMap<string, readonly Spot[]>;

function groundOf(collision: readonly CollisionTriangle[]): Ground {
    const ground = new Map<string, Spot[]>();
    for (const { a, b, c, up, slips } of collision) {
        if (up < FLOOR_UP) continue;
        const from = (n: 'x' | 'z'): number => Math.ceil(Math.min(a[n], b[n], c[n]) / GRID);
        const to = (n: 'x' | 'z'): number => Math.floor(Math.max(a[n], b[n], c[n]) / GRID);
        for (let i = from('x'); i <= to('x'); i++) {
            for (let j = from('z'); j <= to('z'); j++) {
                const side = (p: typeof a, q: typeof a): number => (q.x - p.x) * (j * GRID - p.z) - (q.z - p.z) * (i * GRID - p.x);
                const [ab, bc, ca] = [side(a, b), side(b, c), side(c, a)];
                const whole = ab + bc + ca;
                if (whole === 0 || Math.min(ab, bc, ca) * Math.max(ab, bc, ca) < 0) continue;
                ground.set(`${i},${j}`, [...(ground.get(`${i},${j}`) ?? []), { i, j, h: (bc * a.y + ca * b.y + ab * c.y) / whole, slips }]);
            }
        }
    }
    return ground;
}

const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const beside = (ground: Ground, { i, j }: Pick<Spot, 'i' | 'j'>): Spot[] => ROUND.flatMap(([di, dj]) => ground.get(`${i + di},${j + dj}`) ?? []);

/** Everything that hangs together with these spots by a rule for one step. */
function spread(ground: Ground, from: readonly Spot[], goes: (at: Spot, to: Spot) => boolean): Set<Spot> {
    const all = new Set(from);
    for (const at of all) for (const to of beside(ground, at)) if (!all.has(to) && goes(at, to)) all.add(to);
    return all;
}

const walks = (at: Spot, to: Spot): boolean => !to.slips && Math.abs(to.h - at.h) <= STEP;

const under = (ground: Ground, [x, y, z]: Vec): Spot[] => {
    const [i, j] = [Math.round(x / GRID), Math.round(z / GRID)];
    return [...(ground.get(`${i},${j}`) ?? []), ...beside(ground, { i, j })].filter(s => !s.slips && Math.abs(s.h - y) < NEAR);
};

/** Which spots lie within `far` of each other, square by square. */
function squaresOf(spots: Iterable<Spot>, wide: number): Map<string, Spot[]> {
    const squares = new Map<string, Spot[]>();
    for (const s of spots) {
        const key = `${Math.floor(s.i / wide)},${Math.floor(s.j / wide)}`;
        const own = squares.get(key);
        if (own) own.push(s);
        else squares.set(key, [s]);
    }
    return squares;
}

/* a throw leaves this far above the captain's feet (Navi::throwPiki) */
const HAND = 10;

/** The game's own throw: how far it goes, and how high it rises for each. */
export interface Throw {
    readonly far: number;
    readonly any: number;
    readonly yellow: number;
}

/** How far off a throw comes down on ground this much higher: it flies in an arch. */
const lengthAt = (rise: number, height: number, far: number): number => (rise > height ? -1 : (far * (1 + Math.sqrt(1 - Math.max(rise, 0) / height))) / 2);

/**
 * Who gets up to a thing: a captain on foot, any Pikmin he throws, only yellow ones, or none. One
 * may come down on a slope nobody climbs, if that lets it slide to the ground the thing lies on.
 */
export function wayUp({ collision, walked, thrown }: { readonly collision: readonly CollisionTriangle[]; /** where a captain gets to on foot */ readonly walked: readonly Vec[]; readonly thrown: Throw }): (thing: Vec) => 'walk' | 'any' | 'yellow' | 'none' {
    const ground = groundOf(collision);
    const foot = spread(ground, walked.flatMap(w => under(ground, w)), walks);
    const wide = Math.ceil(thrown.far / GRID);
    const squares = squaresOf(foot, wide);
    const lifts = (to: Spot, height: number): boolean => {
        const [a, b] = [Math.floor(to.i / wide), Math.floor(to.j / wide)];
        const near = [-1, 0, 1].flatMap(di => [-1, 0, 1].flatMap(dj => squares.get(`${a + di},${b + dj}`) ?? []));
        return near.some(s => Math.hypot(s.i - to.i, s.j - to.j) * GRID <= lengthAt(to.h - s.h - HAND, height, thrown.far));
    };
    return thing => {
        const own = under(ground, thing);
        if (own.some(s => foot.has(s))) return 'walk';
        const close = (s: Spot): boolean => Math.hypot(s.i * GRID - thing[0], s.j * GRID - thing[2]) <= BESIDE;
        const shelf = spread(ground, own, (at, to) => close(to) && walks(at, to));
        const lowest = (s: Spot): number => Math.min(...beside(ground, s).map(n => n.h));
        const lands = [...spread(ground, [...shelf], (at, to) => to.slips && to.h > at.h && at.h <= lowest(to) + 1)];
        if (lands.some(s => lifts(s, thrown.any))) return 'any';
        return lands.some(s => lifts(s, thrown.yellow)) ? 'yellow' : 'none';
    };
}

/** Whether a spot lies under one of these waters. */
export const isUnder = ([x, y, z]: Vec, waters: readonly Water[]): boolean => waters.some(({ min, max }) => x > min.x && x < max.x && z > min.z && z < max.z && y < max.y);
