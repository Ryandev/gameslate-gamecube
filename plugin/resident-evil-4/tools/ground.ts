import { toMap } from '../units.js';
import type { Triangle } from '../../wind-waker/tools/raster.js';
import { stopsPlayer, type CollisionTriangle, type Point3 } from './collision.js';

/*
 * The ground a player gets to. The game lays floors far past a room's walls (the village stands on
 * one square 80 m wide) and lets the walls keep the player in, so a room's floors alone draw a
 * place that isn't there. From the spots a player surely stands (where doors lead, items, ladders),
 * this walks the floors a cell at a time, up and down steps, never through a wall, and never where
 * the room draws no ground: doorways have no wall, their doors stop the player.
 */

/* steeper than this nobody stands: the game keeps some near-upright faces among its slopes */
const LEAST_UP = 0.5;
/** A cell's side: a doorway is some 100 wide. A bigger place takes bigger cells, up to the most. */
const CELL_LEAST = 10;
const CELL_MOST = 25;
const CELLS_ACROSS = 400;
/* nobody walks further than this from every spot: a floor under the sea runs for kilometres */
const AROUND_SPOTS = 20_000;
/* how far up or down one cell to the next may be: a stair, a steep path */
const STEP = 45;
/* a wall that ends under a knee, or starts over a head, stops nobody */
const KNEE = 40;
const HEAD = 150;
/* heights this near in a cell are one floor */
const SAME_FLOOR = 15;
/* a spot in a list may lie on a table or a shelf: this far over its floor, and this far beside it */
const SPOT_OVER = 200;
const SPOT_UNDER = 60;
const SPOT_BESIDE = 60;
/* how far the drawn ground may lie from the floor that stops the player's feet */
const DRAWN_NEAR = 100;
/* an item may hang outside the walls, to be shot down: a pocket bigger than this (100 square
 * metres) that nothing but an item opens is the country round the room */
const POCKET_MOST = 1_000_000;
const NONE: readonly Floor[] = [];
const NEXT = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;

type Corner = Triangle[number];

const onMap = (p: Point3): Corner => {
    const [x, y, z] = toMap(p);
    return { x, y, z };
};

const placed = ({ points: [a, b, c] }: CollisionTriangle): Triangle => [onMap(a), onMap(b), onMap(c)];

function upness([a, b, c]: Triangle): number {
    const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(nx, ny, nz);
    return length === 0 ? 0 : Math.abs(ny) / length;
}

const between = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

/** One floor of a cell. */
export interface Floor {
    readonly y: number;
    drawn: boolean;
    reached: boolean;
}

/** A cell with ground a player walks on, by its middle. */
export interface Column {
    /** its column and row */
    readonly cell: readonly [number, number];
    readonly x: number;
    readonly z: number;
    readonly floors: readonly Floor[];
}

export interface WalkedGround {
    /** a cell's side */
    readonly cell: number;
    readonly columns: readonly Column[];
    /** all of the ground, or the part of it on these floors */
    ground(kept?: ReadonlySet<Floor>): Triangle[];
}

/** The floors and walls of a room over a grid of cells. */
class Cells {
    readonly size: number;
    private readonly x0: number;
    private readonly z0: number;
    readonly across: number;
    readonly down: number;
    private readonly floors: (Floor[] | undefined)[];
    private readonly walls: (Array<readonly [number, number]> | undefined)[];
    /** the cells that count */
    private box: { readonly i0: number; readonly i1: number; readonly j0: number; readonly j1: number };
    private beside: (number[] | undefined)[];
    private kept: ReadonlySet<Floor> | undefined;

    constructor(ground: readonly Triangle[], spots: readonly Corner[]) {
        const spread = (corners: readonly Corner[], of: (p: Corner) => number): [number, number] =>
            corners.reduce<[number, number]>(([low, high], p) => [Math.min(low, of(p)), Math.max(high, of(p))], [Infinity, -Infinity]);
        const corners = ground.flat();
        const range = (of: (p: Corner) => number): [number, number] => {
            const [low, high] = spread(corners, of);
            const [first, last] = spread(spots, of);
            return [Math.max(low, first - AROUND_SPOTS), Math.min(high, last + AROUND_SPOTS)];
        };
        const [x0, x1] = range(p => p.x);
        const [z0, z1] = range(p => p.z);
        this.size = between(Math.max(x1 - x0, z1 - z0) / CELLS_ACROSS, CELL_LEAST, CELL_MOST);
        [this.x0, this.z0] = [x0, z0];
        this.across = Math.ceil((x1 - x0) / this.size) + 1;
        this.down = Math.ceil((z1 - z0) / this.size) + 1;
        this.box = { i0: 0, i1: this.across - 1, j0: 0, j1: this.down - 1 };
        this.beside = new Array<number[] | undefined>(this.across * this.down);
        this.floors = new Array<Floor[] | undefined>(this.across * this.down);
        this.walls = new Array<Array<readonly [number, number]> | undefined>(this.across * this.down);
    }

    column = (x: number): number => Math.floor((x - this.x0) / this.size);
    row = (z: number): number => Math.floor((z - this.z0) / this.size);
    index = (i: number, j: number): number => (i < 0 || j < 0 || i >= this.across || j >= this.down ? -1 : j * this.across + i);
    private floorsAt = (index: number): readonly Floor[] => this.floors[index] ?? NONE;

    /** Whether a spot is over the cells that count. */
    has(p: Corner): boolean {
        const [i, j] = [this.column(p.x), this.row(p.z)];
        return i >= this.box.i0 && i <= this.box.i1 && j >= this.box.j0 && j <= this.box.j1;
    }

    /** Whether a triangle could reach over ground that was walked. */
    meetsWalked([a, b, c]: Triangle): boolean {
        const { i0, i1, j0, j1 } = this.box;
        return (
            this.column(Math.max(a.x, b.x, c.x)) >= i0 && this.column(Math.min(a.x, b.x, c.x)) <= i1 &&
            this.row(Math.max(a.z, b.z, c.z)) >= j0 && this.row(Math.min(a.z, b.z, c.z)) <= j1
        );
    }

    /** From now on only the cells round the walked ground count: a sea runs on for kilometres. */
    keepToWalked(): void {
        let [i0, i1, j0, j1] = [Infinity, -Infinity, Infinity, -Infinity];
        this.floors.forEach((floors, index) => {
            if (!floors?.some(f => f.reached)) return;
            const [i, j] = [index % this.across, Math.floor(index / this.across)];
            [i0, i1, j0, j1] = [Math.min(i0, i), Math.max(i1, i), Math.min(j0, j), Math.max(j1, j)];
        });
        this.box = { i0: Math.max(0, i0 - 1), i1: Math.min(this.across - 1, i1 + 1), j0: Math.max(0, j0 - 1), j1: Math.min(this.down - 1, j1 + 1) };
    }

    /** Each cell whose middle lies on a triangle, with the triangle's height there. */
    cover([a, b, c]: Triangle, visit: (index: number, y: number) => void): void {
        const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (area === 0) return;
        const { box } = this;
        const i0 = Math.max(box.i0, this.column(Math.min(a.x, b.x, c.x)));
        const i1 = Math.min(box.i1, this.column(Math.max(a.x, b.x, c.x)));
        const j1 = Math.min(box.j1, this.row(Math.max(a.z, b.z, c.z)));
        for (let j = Math.max(box.j0, this.row(Math.min(a.z, b.z, c.z))); j <= j1; j++) {
            const z = this.z0 + (j + 0.5) * this.size;
            for (let i = i0; i <= i1; i++) {
                const x = this.x0 + (i + 0.5) * this.size;
                const p = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area;
                const q = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
                if (p < 0 || q < 0 || p + q > 1) continue;
                visit(this.index(i, j), p * a.y + q * b.y + (1 - p - q) * c.y);
            }
        }
    }

    addFloor(t: Triangle): void {
        this.cover(t, (index, y) => {
            const known = (this.floors[index] ??= []);
            if (!known.some(f => Math.abs(f.y - y) < SAME_FLOOR)) known.push({ y, drawn: false, reached: false });
        });
    }

    addDrawn(t: Triangle): void {
        this.cover(t, (index, y) => {
            for (const f of this.floorsAt(index)) if (Math.abs(f.y - y) <= DRAWN_NEAR) f.drawn = true;
        });
    }

    /** A wall fills every cell its foot runs through, so nothing slips between two of them. */
    addWall([a, b, c]: Triangle): void {
        const height = [Math.min(a.y, b.y, c.y), Math.max(a.y, b.y, c.y)] as const;
        for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
            const steps = Math.ceil((Math.max(Math.abs(q.x - p.x), Math.abs(q.z - p.z)) / this.size) * 2);
            for (let s = 0; s <= steps; s++) {
                const share = steps === 0 ? 0 : s / steps;
                const index = this.index(this.column(p.x + share * (q.x - p.x)), this.row(p.z + share * (q.z - p.z)));
                if (index < 0) continue;
                const known = (this.walls[index] ??= []);
                if (!known.some(([low, high]) => low <= height[0] && high >= height[1])) known.push(height);
            }
        }
    }

    private stands(index: number, { y, drawn }: Floor): boolean {
        const walls = this.walls[index];
        return drawn && !walls?.some(([low, high]) => high > y + KNEE && low < y + HEAD);
    }

    /** The floor a spot is over, in the nearest cell that has one a player can stand in. */
    private findFloor({ x, y, z }: Corner): { index: number; floor: Floor } | undefined {
        const [i0, j0] = [this.column(x), this.row(z)];
        const reach = Math.ceil(SPOT_BESIDE / this.size);
        let best: { index: number; floor: Floor; far: number } | undefined;
        for (let j = j0 - reach; j <= j0 + reach; j++) {
            for (let i = i0 - reach; i <= i0 + reach; i++) {
                const index = this.index(i, j);
                for (const floor of index < 0 ? [] : this.floorsAt(index)) {
                    if (floor.y > y + SPOT_UNDER || floor.y < y - SPOT_OVER || !this.stands(index, floor)) continue;
                    const far = Math.hypot(i - i0, j - j0) * this.size + Math.abs(floor.y - y);
                    if (!best || far < best.far) best = { index, floor, far };
                }
            }
        }
        return best;
    }

    /** Marks every floor a player walks to from a spot, unless they come to more than `most`. */
    walkFrom(spot: Corner, most = Infinity): void {
        const start = this.findFloor(spot);
        if (!start || start.floor.reached) return;
        const walked = [start.floor];
        /* the floors still to walk on from, the last found first, and each one's cell: a sea has millions, so no object is made for each */
        const floors = [start.floor];
        const cells = [start.index];
        start.floor.reached = true;
        for (let from = floors.pop(), cell = cells.pop(); from && cell !== undefined; from = floors.pop(), cell = cells.pop()) {
            const i = cell % this.across;
            const j = Math.floor(cell / this.across);
            for (const [di, dj] of NEXT) {
                const index = this.index(i + di, j + dj);
                for (const floor of index < 0 ? NONE : this.floorsAt(index)) {
                    if (floor.reached || Math.abs(floor.y - from.y) > STEP || !this.stands(index, floor)) continue;
                    floor.reached = true;
                    walked.push(floor);
                    floors.push(floor);
                    cells.push(index);
                }
            }
        }
        if (walked.length * this.size * this.size > most) for (const floor of walked) floor.reached = false;
    }

    /** The cells that were walked, each with the floors that were. */
    columns(): Column[] {
        const out: Column[] = [];
        this.floors.forEach((all, index) => {
            const floors = all?.filter(f => f.reached) ?? [];
            if (floors.length === 0) return;
            const [i, j] = [index % this.across, Math.floor(index / this.across)];
            out.push({ cell: [i, j], x: this.x0 + (i + 0.5) * this.size, z: this.z0 + (j + 0.5) * this.size, floors });
        });
        return out;
    }

    /** From now on only these floors count as walked, or all that were. */
    keepOnly(kept: ReadonlySet<Floor> | undefined): void {
        this.kept = kept;
        this.beside = new Array<number[] | undefined>(this.across * this.down);
    }

    private counts = (f: Floor): boolean => f.reached && (this.kept === undefined || this.kept.has(f));

    /** Whether a floor here, or right beside here (a wall fills its own cell), was walked. */
    walked(index: number, y: number): boolean {
        for (const f of this.floorsAt(index)) if (this.counts(f) && Math.abs(f.y - y) <= STEP) return true;
        const heights = (this.beside[index] ??= this.walkedBeside(index));
        for (const height of heights) if (Math.abs(height - y) <= STEP) return true;
        return false;
    }

    /* asked once all the walks are done, and kept: a cell at an edge is asked about many times */
    private walkedBeside(index: number): number[] {
        const [i, j] = [index % this.across, Math.floor(index / this.across)];
        const heights: number[] = [];
        for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
                const at = this.index(i + di, j + dj);
                for (const f of at < 0 ? [] : this.floorsAt(at)) if (this.counts(f)) heights.push(f.y);
            }
        }
        return heights;
    }
}

const middle = (p: Corner, q: Corner): Corner => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 });

/** The part of a triangle that was walked: whole, or cut in four again and again down to a cell. */
function walkedPart(cells: Cells, t: Triangle, out: Triangle[]): void {
    const [a, b, c] = t;
    if (!cells.meetsWalked(t)) return;
    const longest = Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(b.x - c.x, b.z - c.z), Math.hypot(c.x - a.x, c.z - a.z));
    if (longest <= cells.size * 1.5) {
        const [x, y, z] = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];
        const index = cells.index(cells.column(x), cells.row(z));
        if (index >= 0 && cells.walked(index, y)) out.push(t);
        return;
    }
    let [walked, all] = [0, 0];
    cells.cover(t, (index, y) => {
        all++;
        if (cells.walked(index, y)) walked++;
    });
    if (all > 0 && walked === all && t.every(p => cells.has(p))) {
        out.push(t);
        return;
    }
    if (walked === 0 && all > 4) return;
    const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
    for (const part of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]] satisfies Triangle[]) walkedPart(cells, part, out);
}

export interface Spots {
    /** where a player surely stands: on arriving, at a ladder, at a typewriter */
    readonly stood: readonly Point3[];
    readonly items: readonly Point3[];
}

/** The ground of a room, on the map's scale, that a player walks to from these spots. `drawn` is
 * what the room draws that could be ground. */
export function groundOf(collision: readonly CollisionTriangle[], drawn: readonly Triangle[], spots: Spots): WalkedGround {
    const solid = collision.filter(stopsPlayer).map(t => ({ kind: t.kind, t: placed(t) }));
    const isFloor = (s: (typeof solid)[number]): boolean => s.kind !== 'wall' && upness(s.t) >= LEAST_UP;
    const floors = solid.filter(isFloor).map(s => s.t);
    const stood = spots.stood.map(onMap);
    const items = spots.items.map(onMap);
    if (floors.length === 0 || stood.length === 0) return { cell: CELL_LEAST, columns: [], ground: () => [] };
    const cells = new Cells(floors, stood);
    for (const t of floors) cells.addFloor(t);
    for (const t of drawn) cells.addDrawn(t);
    for (const s of solid) if (!isFloor(s)) cells.addWall(s.t);
    for (const spot of stood) cells.walkFrom(spot);
    for (const spot of items) cells.walkFrom(spot, POCKET_MOST);
    cells.keepToWalked();
    return {
        cell: cells.size,
        columns: cells.columns(),
        ground: kept => {
            cells.keepOnly(kept);
            const out: Triangle[] = [];
            for (const t of floors) walkedPart(cells, t, out);
            return out;
        },
    };
}
