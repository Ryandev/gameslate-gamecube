/*
 * The far-apart parts of a room: the two stations of a cable car, a hall and the yard a script takes
 * you to. Each stays where the game puts it, and has a map of its own.
 */

/* parts this far from each other (10 to 20 m), seen from above, are apart */
const APART = 1000;
/* less ground than this, in square units (10 square metres), is an item's ledge, no part of its own */
const PART_LEAST = 100_000;
/* but one this many squares or more from every part (some 40 m) would leave them all tiny on their page */
const LEDGE_FAR = 4;

interface Place {
    readonly x: number;
    readonly z: number;
}

interface Part<Spot> {
    readonly squares: Array<readonly [number, number]>;
    readonly spots: Spot[];
}

/** The far-apart parts of a room's ground, given by the middles of its cells: the largest first. */
export function partsOf<Spot extends Place>(spots: readonly Spot[], cellArea: number): Spot[][] {
    const squares = new Map<string, { readonly at: readonly [number, number]; readonly spots: Spot[] }>();
    for (const s of spots) {
        const at = [Math.floor(s.x / APART), Math.floor(s.z / APART)] as const;
        const key = at.join();
        const square = squares.get(key);
        if (square) square.spots.push(s);
        else squares.set(key, { at, spots: [s] });
    }
    const left = new Set(squares.keys());
    const parts: Part<Spot>[] = [];
    for (const first of squares.keys()) {
        if (!left.delete(first)) continue;
        const part: Part<Spot> = { squares: [], spots: [] };
        const waiting = [first];
        for (let key = waiting.pop(); key !== undefined; key = waiting.pop()) {
            const square = squares.get(key);
            if (!square) continue;
            const [i, j] = square.at;
            part.squares.push(square.at);
            for (const s of square.spots) part.spots.push(s);
            for (const di of [-1, 0, 1]) {
                for (const dj of [-1, 0, 1]) {
                    const next = [i + di, j + dj].join();
                    if (squares.has(next) && left.delete(next)) waiting.push(next);
                }
            }
        }
        parts.push(part);
    }
    const isBig = (p: Part<Spot>): boolean => p.spots.length * cellArea >= PART_LEAST;
    /* a ledge goes with the part it is nearest to */
    const apart = (from: Part<Spot>, to: Part<Spot>): number => {
        const [[k, l] = [0, 0]] = from.squares;
        return to.squares.reduce((least, [i, j]) => Math.min(least, Math.hypot(i - k, j - l)), Infinity);
    };
    const big = parts.filter(isBig);
    if (big.length === 0) return [[...spots]];
    const own = [...big];
    for (const small of parts.filter(p => !isBig(p))) {
        const nearest = big.reduce((best, p) => (apart(small, p) < apart(small, best) ? p : best));
        if (apart(small, nearest) >= LEDGE_FAR) own.push(small);
        else for (const s of small.spots) nearest.spots.push(s);
    }
    return own.map(p => p.spots).sort((a, b) => b.length - a.length);
}

/* seen all together, the largest part is drawn at least this much of the size it has on its own map */
const TOGETHER_LEAST = 1 / 6;

function spanOf(places: readonly Place[]): number {
    const [x0, x1, z0, z1] = places.reduce(([a, b, c, d], { x, z }) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const, [Infinity, -Infinity, Infinity, -Infinity] as const);
    return Math.max(x1 - x0, z1 - z0);
}

/** Whether the parts can be made out on one page: a railway's two stations a kilometre apart are two dots. */
export const canShowTogether = (parts: readonly (readonly Place[])[]): boolean => {
    const least = spanOf(parts.flat()) * TOGETHER_LEAST;
    return parts.some(part => spanOf(part) >= least);
};

/* from the east, a turn to the south by eighths: north is up the page */
const SIDES = ['East', 'South-east', 'South', 'South-west', 'West', 'North-west', 'North', 'North-east'] as const;

/** What each part is called: where it lies, or its number where two would lie alike. */
export function partNames(parts: readonly (readonly Place[])[]): string[] {
    if (parts.length === 1) return [''];
    const mean = (all: readonly number[]): number => all.reduce((sum, v) => sum + v, 0) / all.length;
    const middles = parts.map(p => ({ x: mean(p.map(s => s.x)), z: mean(p.map(s => s.z)) }));
    const [mx, mz] = [mean(middles.map(m => m.x)), mean(middles.map(m => m.z))];
    const sides = middles.map(({ x, z }) => SIDES[(Math.round((Math.atan2(z - mz, x - mx) * 4) / Math.PI) + 8) % 8]);
    return new Set(sides).size === sides.length ? sides.map(side => `${side} part`) : parts.map((_, i) => `Part ${i + 1}`);
}
