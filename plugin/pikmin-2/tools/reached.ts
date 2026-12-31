import type { Vec3 } from '../../wind-waker/tools/dzb.js';
import type { CollisionTriangle } from './collision.js';
import type { Vec } from './places.js';

/*
 * The ground an area is walked on, of all its flat ground: the tops of the cliffs round it are as
 * flat, and nobody gets there. What hangs together by its corners is one piece, and a piece is
 * walked on when a way the Pikmin carry along, or a thing to go for, stands on it. Such a piece may
 * still run on over the cliffs for as far as the area goes: only what lies about those spots is
 * ground he gets to.
 */

/* as far over or under a spot as the ground it is told at can be */
const NEAR = 100;

/* the ways of an area are laid all over it: open ground is nowhere further from one than this */
const ABOUT = 600;
/* how fine the edge of what lies about them is cut */
const CUT = 100;

const cornersOf = ({ a, b, c }: CollisionTriangle): readonly Vec3[] => [a, b, c];
const keyOf = ({ x, y, z }: Vec3): string => `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;

/** The number of its piece, triangle by triangle. */
function piecesOf(ground: readonly CollisionTriangle[]): number[] {
    const from = ground.map((_, i) => i);
    const pieceOf = (i: number): number => {
        let at = i;
        for (let up = from[at]; up !== undefined && up !== at; up = from[at]) at = up;
        from[i] = at;
        return at;
    };
    const first = new Map<string, number>();
    ground.forEach((t, i) => {
        for (const key of cornersOf(t).map(keyOf)) {
            const other = first.get(key);
            if (other === undefined) first.set(key, i);
            else from[pieceOf(i)] = pieceOf(other);
        }
    });
    return ground.map((_, i) => pieceOf(i));
}

/** The height of a triangle's ground at a spot; undefined beside it. */
function heightAt({ a, b, c }: CollisionTriangle, x: number, z: number): number | undefined {
    const side = (p: Vec3, q: Vec3): number => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
    const [ab, bc, ca] = [side(a, b), side(b, c), side(c, a)];
    const whole = ab + bc + ca;
    if (whole === 0 || Math.min(ab, bc, ca) * Math.max(ab, bc, ca) < 0) return undefined;
    return (bc * a.y + ca * b.y + ab * c.y) / whole;
}

type Spot = readonly [x: number, z: number];

const apart = (p: Vec3, [x, z]: Spot): number => Math.hypot(p.x - x, p.z - z);
const between = (p: Vec3, q: Vec3): Vec3 => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 });

/** What of a triangle lies about one of these spots. */
function aboutSpots(t: CollisionTriangle, spots: readonly Spot[]): CollisionTriangle[] {
    const { a, b, c } = t;
    const side = Math.max(apart(a, [b.x, b.z]), apart(b, [c.x, c.z]), apart(c, [a.x, a.z]));
    const near = spots.filter(s => cornersOf(t).some(p => apart(p, s) < ABOUT + side));
    if (near.some(s => cornersOf(t).every(p => apart(p, s) < ABOUT))) return [t];
    if (near.length === 0 || side < CUT) return [];
    const [ab, bc, ca] = [between(a, b), between(b, c), between(c, a)];
    return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]].flatMap(([p = a, q = b, r = c]) => aboutSpots({ ...t, a: p, b: q, c: r }, near));
}

/** The ground about these spots, of the pieces they stand on. */
export function reachedGround(ground: readonly CollisionTriangle[], spots: readonly Vec[]): CollisionTriangle[] {
    const pieces = piecesOf(ground);
    const reached = new Map<number, Spot[]>();
    for (const [x, y, z] of spots) {
        let nearest = { piece: -1, far: NEAR };
        ground.forEach((t, i) => {
            const height = heightAt(t, x, z);
            const far = height === undefined ? Infinity : Math.abs(height - y);
            if (far < nearest.far) nearest = { piece: pieces[i] ?? -1, far };
        });
        reached.set(nearest.piece, [...(reached.get(nearest.piece) ?? []), [x, z]]);
    }
    return ground.flatMap((t, i) => aboutSpots(t, reached.get(pieces[i] ?? -1) ?? []));
}
