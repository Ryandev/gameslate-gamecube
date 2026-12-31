import type { Part } from './map-file.js';
import type { Canvas, Clearness } from './painter.js';

/*
 * What a room's file draws that is no part of the room: the plain sheets that stand behind it,
 * the black it is boxed in with, a sign its makers left for a picture still to come, and beams
 * that go on past its walls, where the game's own camera never looks.
 */

/** Whether a floor or a wall is at a pixel. */
type Stood = (x: number, y: number) => boolean;

/* the colour the makers' tool gives a shape nobody coloured */
const UNCOLOURED = '102,102,102';
/* and what a sheet cut out round the windows of the room behind has */
const DIM: ReadonlySet<string> = new Set(['0,0,0', '51,51,51']);
const UNCOLOURED_ACROSS = 300;
/* a sheet wider than this, in one colour or two, is what shows below the hills */
const SHEET_ACROSS = 1000;
const SHEET_TRIANGLES = 4;
const BOX_TRIANGLES = 24;
/* a box has this much between its front and its back; a painted sky is a sheet */
const BOX_DEEP = 1000;
const PLACEHOLDER = /dummy/;
/* as good as black, out of 255 */
const BLACK = 14;
/* columns with less drawn than this, of the most any column has, hold only ends of beams */
const BAR = 0.25;

const across = ({ places }: Part, axis: 0 | 2): number => {
    let [least, most] = [Infinity, -Infinity];
    for (let i = axis; i < places.length; i += 3) [least, most] = [Math.min(least, places[i] ?? 0), Math.max(most, places[i] ?? 0)];
    return most - least;
};

export const isPlaceholder = ({ material }: Part): boolean => material.samplers.some(s => PLACEHOLDER.test(s.name));

/** A plain sheet or box with no picture on it, there to be behind the room. */
export function isBacking(part: Part, clearness: Clearness, goesRound: (places: Part['places']) => boolean): boolean {
    if (clearness !== 'solid' || part.material.samplers.length > 0) return false;
    const { colours, count, places } = part;
    const seen = new Set<string>();
    for (let i = 0; i + 3 < colours.length && seen.size < 3; i += 4) seen.add(`${colours[i]},${colours[i + 1]},${colours[i + 2]}`);
    const wide = across(part, 0);
    if (count <= SHEET_TRIANGLES && seen.size === 1 && seen.has(UNCOLOURED) && wide >= UNCOLOURED_ACROSS) return true;
    if (wide > SHEET_ACROSS && seen.size <= 2 && (count <= SHEET_TRIANGLES || [...seen].every(c => DIM.has(c)))) return true;
    return count <= BOX_TRIANGLES && across(part, 2) > BOX_DEEP && goesRound(places);
}

/** Clears the black that reaches in from the picture's edge, or from where nothing is drawn. */
export function dropBlackRound({ width, height, pixels, near }: Canvas): void {
    const queue: number[] = [];
    const take = (at: number): void => {
        const p = at * 4;
        if ((pixels[p + 3] ?? 0) === 0 || (pixels[p] ?? 0) > BLACK || (pixels[p + 1] ?? 0) > BLACK || (pixels[p + 2] ?? 0) > BLACK) return;
        pixels[p + 3] = 0;
        near[at] = -Infinity;
        queue.push(at);
    };
    const bare = (at: number): boolean => (pixels[at * 4 + 3] ?? 0) === 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const at = y * width + x;
            /* most of a room isn't black: the first look settles it */
            if ((pixels[at * 4] ?? 0) > BLACK) continue;
            const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
            if (edge || bare(at - 1) || bare(at + 1) || bare(at - width) || bare(at + width)) take(at);
        }
    }
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
        const x = at % width;
        if (x > 0) take(at - 1);
        if (x < width - 1) take(at + 1);
        if (at >= width) take(at - width);
        if (at < width * (height - 1)) take(at + width);
    }
}

/** At either side, where a column holds little: clears what no floor or wall is behind. */
export function dropBars({ width, height, pixels }: Canvas, stood: Stood): void {
    const drawn = Array.from({ length: width }, (_, x) => {
        let count = 0;
        for (let y = 0; y < height; y++) if ((pixels[(y * width + x) * 4 + 3] ?? 0) > 0) count++;
        return count;
    });
    const least = drawn.reduce((a, b) => Math.max(a, b), 0) * BAR;
    const clear = (x: number): void => {
        for (let y = 0; y < height; y++) {
            const alpha = (y * width + x) * 4 + 3;
            /* most of such a column is bare, and asking what stands there costs more than looking */
            if ((pixels[alpha] ?? 0) > 0 && !stood(x, y)) pixels[alpha] = 0;
        }
    };
    for (let x = 0; x < width && (drawn[x] ?? 0) < least; x++) clear(x);
    for (let x = width - 1; x >= 0 && (drawn[x] ?? 0) < least; x--) clear(x);
}

/** A stretch of a row that is drawn from end to end, and the one it hangs together with. */
interface Run {
    readonly y: number;
    readonly from: number;
    readonly to: number;
    joined: Run | undefined;
    part: boolean;
}

function firstOf(run: Run): Run {
    let first = run;
    while (first.joined) first = first.joined;
    if (run !== first) run.joined = first;
    return first;
}

function join(a: Run, b: Run): void {
    const [one, other] = [firstOf(a), firstOf(b)];
    if (one === other) return;
    other.joined = one;
    one.part ||= other.part;
}

function runsOf({ width, pixels }: Canvas, y: number): Run[] {
    const runs: Run[] = [];
    let from = -1;
    for (let x = 0; x <= width; x++) {
        const drawn = x < width && (pixels[(y * width + x) * 4 + 3] ?? 0) > 0;
        if (drawn && from < 0) from = x;
        if (drawn || from < 0) continue;
        runs.push({ y, from, to: x - 1, joined: undefined, part: false });
        from = -1;
    }
    return runs;
}

/**
 * Clears what stands apart from the room: a piece of the picture no floor or wall is behind. It
 * goes by stretches of a row, not by pixels: pixel by pixel it took as long as painting the room.
 */
export function dropIslands(canvas: Canvas, stood: Stood): void {
    const { width, height, pixels } = canvas;
    const all: Run[] = [];
    let above: Run[] = [];
    for (let y = 0; y < height; y++) {
        const runs = runsOf(canvas, y);
        let next = 0;
        for (const run of runs) {
            while ((above[next]?.to ?? Infinity) < run.from) next++;
            for (let i = next; (above[i]?.from ?? Infinity) <= run.to; i++) {
                const other = above[i];
                if (other) join(other, run);
            }
            const island = firstOf(run);
            for (let x = run.from; x <= run.to && !island.part; x++) island.part = stood(x, y);
            all.push(run);
        }
        above = runs;
    }
    for (const run of all) {
        if (firstOf(run).part) continue;
        for (let x = run.from; x <= run.to; x++) pixels[(run.y * width + x) * 4 + 3] = 0;
    }
}
