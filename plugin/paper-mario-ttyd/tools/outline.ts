import type { Loop, Point, Triangle } from '../../wind-waker/tools/raster.js';

/*
 * An outline traced round cells climbs like stairs along a slanted edge. Where the ground's own
 * edge runs along it, the trace is laid on that edge: nothing is smoothed, and a trace round
 * something the picture hides keeps the cells' steps.
 */

/** A straight edge of what is walked on, on the page. */
type Edge = readonly [Point, Point];

/* a trace lies within a cell of the edge it follows */
const NEAR_CELLS = 1;
/* edges are looked up by the squares of this many cells that they pass */
const SQUARE_CELLS = 6;
const SQUARES = 1 << 12;
/* two corners a hundredth of a unit apart are one */
const ALIKE = 100;
/* a point this little off the line between its neighbours, in cells, is on it */
const STRAIGHT = 0.02;

const keyOf = ({ x, z }: { x: number; z: number }): string => `${Math.round(x * ALIKE)},${Math.round(z * ALIKE)}`;

/** The edges only one of these triangles has: where the ground, or a wall, ends. */
export function ownEdges(triangles: readonly Triangle[]): Edge[] {
    const seen = new Map<string, { edge: Edge; count: number }>();
    for (const corners of triangles) {
        for (let i = 0; i < 3; i++) {
            const [a, b] = [corners[i], corners[(i + 1) % 3]];
            if (!a || !b) continue;
            const [ka, kb] = [keyOf(a), keyOf(b)];
            if (ka === kb) continue;
            const key = ka < kb ? `${ka} ${kb}` : `${kb} ${ka}`;
            const before = seen.get(key);
            if (before) before.count++;
            else seen.set(key, { edge: [[a.x, a.z], [b.x, b.z]], count: 1 });
        }
    }
    return [...seen.values()].filter(e => e.count === 1).map(e => e.edge);
}

/** The place on an edge nearest a point. */
function nearestOn([[ax, ay], [bx, by]]: Edge, [x, y]: Point): Point {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return [ax + t * dx, ay + t * dy];
}

/** Where the lines two edges lie on cross, or nothing when they run alike. */
function crossing([[ax, ay], [bx, by]]: Edge, [[cx, cy], [dx, dy]]: Edge): Point | undefined {
    const [ux, uy, vx, vy] = [bx - ax, by - ay, dx - cx, dy - cy];
    const turn = ux * vy - uy * vx;
    if (Math.abs(turn) < 0.05 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) return undefined;
    const t = ((cx - ax) * vy - (cy - ay) * vx) / turn;
    return [ax + t * ux, ay + t * uy];
}

const apart = ([ax, ay]: Point, [bx, by]: Point): number => Math.hypot(ax - bx, ay - by);

/** The loop less the points that lie on the line between their neighbours. */
function withoutMiddles(loop: Loop, off: number): Loop {
    const out: Loop = [];
    for (const [i, p] of loop.entries()) {
        const [a, b] = [out[out.length - 1] ?? loop[loop.length - 1], loop[(i + 1) % loop.length]];
        if (!a || !b || apart(a, p) < off) continue;
        const long = apart(a, b);
        const aside = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
        const between = (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]) >= 0;
        if (!between || aside > off * long) out.push(p);
    }
    return out;
}

/** The loops laid on the edges they follow. */
export function layOnEdges(loops: readonly Loop[], edges: readonly Edge[], cell: number): Loop[] {
    const side = cell * SQUARE_CELLS;
    const near = cell * NEAR_CELLS;
    const squares = new Map<number, Edge[]>();
    const square = (i: number, j: number): number => (i + SQUARES) * SQUARES * 2 + j + SQUARES;
    for (const edge of edges) {
        const [[ax, ay], [bx, by]] = edge;
        const steps = Math.max(1, Math.ceil((2 * apart(edge[0], edge[1])) / side));
        const into = new Set<number>();
        for (let s = 0; s <= steps; s++) {
            const [x, y] = [ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps];
            for (const dx of [-near, near]) for (const dy of [-near, near]) into.add(square(Math.floor((x + dx) / side), Math.floor((y + dy) / side)));
        }
        for (const key of into) {
            const list = squares.get(key);
            if (list) list.push(edge);
            else squares.set(key, [edge]);
        }
    }
    const lay = (p: Point): { at: Point; edge: Edge | undefined } => {
        let best: { at: Point; edge: Edge | undefined } = { at: p, edge: undefined };
        let least = near;
        for (const edge of squares.get(square(Math.floor(p[0] / side), Math.floor(p[1] / side))) ?? []) {
            const at = nearestOn(edge, p);
            const far = apart(at, p);
            if (far < least) [best, least] = [{ at, edge }, far];
        }
        return best;
    };
    const laid = (loop: Loop): Loop => {
        const points = loop.map(lay);
        const out: Loop = [];
        for (const [i, { at, edge }] of points.entries()) {
            const before = points[(i || points.length) - 1];
            const corner = edge && before?.edge && before.edge !== edge ? crossing(before.edge, edge) : undefined;
            /* the cells cut a corner off: it is where the two edges meet */
            if (corner && before && apart(corner, at) < 2 * near && apart(corner, before.at) < 2 * near) out.push(corner);
            out.push(at);
        }
        return withoutMiddles(out, cell * STRAIGHT);
    };
    return loops.map(laid).filter(l => l.length > 2);
}
