import { guard, type AssetOutput, type FloorplanLayer, type LocationMeta, type MapLandmark, type MapLayer } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import { affineMatrix, calibration, filledShapes, type Affine } from '../../wind-waker/tools/drawing.js';
import { cellKey, cellLoops, gridSize, type Cells, type Triangle } from '../../wind-waker/tools/raster.js';
import { reachedWhen } from '../guide/reached.js';
import type { Room } from '../rooms.js';
import { lookAt, ONLY_ROOM, toMap } from '../units.js';
import { WAY } from './pins.js';
import type { Joint, MapFile } from './map-file.js';
import { layOnEdges, ownEdges } from './outline.js';
import type { PutAway } from './scripts.js';
import { clearnessOf, isMask, newCanvas, paintPart, skinOf, type Canvas } from './painter.js';
import { buildRoomMesh, type Drawn } from './room-mesh.js';
import { dropBlackRound, dropBars, dropIslands, isBacking, isPlaceholder } from './not-the-room.js';

/*
 * One room's map: the game's own room as its stage is seen, from the front and a little above
 * (units.ts), in its own textures, and an outline of what can be stood on and what stands behind it.
 */

const VIEW_W = 1000;
/* a shaft is as tall as a street is wide: the page is as tall as the room, between these */
const VIEW_H = { least: 420, most: 1300 };
/* the room's edge and a little round it, in the page's units */
const EDGE = 40;
/* a cupboard doesn't fill the page */
const LEAST_SPAN = 500;
const PICTURE_W = 1600;
const CELLS_ACROSS = 260;
/* a landing at the picture's side is a floor and this many cells over and under it */
const LANDING: readonly number[] = [-2, -1, 0, 1, 2, 3, 4];
const HYSTERESIS_MS = 400;
/* what is steeper than this is a wall */
const FLOOR_UP = 0.6;
/* shapes this far from one another, in the game's units, are not one room */
const APART = 30;
/* a rug, grass or a step's lip is this much nearer the eye than the floor a player stands on */
const UNDERFOOT = 25;
/* a tuft of grass that hides this few cells of floor hides none */
const SPECK = 12;
const ENCODING = { format: 'webp', quality: 88 } as const;
const FLOOR = '#4a5568';
const FLOOR_EDGE = '#d6c9a4';
const WALL = '#262b36';
const WALL_EDGE = '#5b6374';

export interface RoomView {
    readonly room: Room;
    readonly map: MapFile;
    readonly texture: (name: string) => RgbaImage | undefined;
    readonly away: PutAway;
    readonly pins: readonly MapLandmark[];
    /** what there is to use in it */
    readonly things: NonNullable<MapLayer['things']>;
}

interface Box {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
}

/** One surface that stops a player, as the page has it, and how near the eye each corner is. */
interface Surface {
    readonly floor: boolean;
    readonly corners: Triangle;
    readonly near: readonly [number, number, number];
}

interface Shape {
    /** its own name and those of what it hangs from */
    readonly names: readonly string[];
    readonly box: Box;
    readonly surfaces: readonly Surface[];
}

const NOTHING: Box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
const around = (a: Box, b: Box): Box => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) });
const boxOf = ([a, b, c]: Triangle): Box => ({
    x0: Math.min(a.x, b.x, c.x),
    x1: Math.max(a.x, b.x, c.x),
    z0: Math.min(a.z, b.z, c.z),
    z1: Math.max(a.z, b.z, c.z),
});
const meet = (a: Box, b: Box, gap: number): boolean => a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.z0 - gap <= b.z1 && b.z0 - gap <= a.z1;

/** The shapes left once those named, and what hangs from them, are put away. */
const without = (joints: readonly Joint[], away: ReadonlySet<string>): Joint[] => {
    const gone = (j: Joint | undefined): boolean => j !== undefined && (away.has(j.name) || gone(j.parent));
    return joints.filter(j => !gone(j));
};

/** What stops a player and faces the eye: floors, and the walls behind them. */
function shapeOf(id: string, joint: Joint): Shape {
    const { deep, up } = lookAt(id);
    const surfaces: Surface[] = [];
    let box = NOTHING;
    for (const { places, count } of joint.parts()) {
        for (let t = 0; t < count; t++) {
            const p = (i: number): number => places[t * 9 + i] ?? 0;
            const [ax, ay, az, bx, by, bz] = [p(3) - p(0), p(4) - p(1), p(5) - p(2), p(6) - p(0), p(7) - p(1), p(8) - p(2)];
            const corner = (i: number) => ({ x: p(i), y: p(i + 1), z: deep * p(i + 2) + up * p(i + 1) });
            const corners: Triangle = [corner(0), corner(3), corner(6)];
            box = around(box, boxOf(corners));
            /* the front winds clockwise, so this points out of the back */
            const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx] as const;
            const long = Math.hypot(n[0], n[1], n[2]);
            const floor = -n[1] > FLOOR_UP * long;
            if (long === 0 || !(floor || -n[2] > 0)) continue;
            const near = (i: number): number => deep * p(i + 1) - up * p(i + 2);
            surfaces.push({ floor, corners, near: [near(0), near(3), near(6)] });
        }
    }
    const names: string[] = [];
    for (let j: Joint | undefined = joint; j; j = j.parent) names.push(j.name);
    return { names, surfaces, box };
}

/**
 * What the page is fitted to: the shapes that hang together with a way out. A net the game catches
 * a falling player with, or a stage one scene is played on, lies far from the room itself.
 */
function frameOf(shapes: readonly Shape[], doors: ReadonlySet<string>): Box {
    const solid = shapes.filter(s => s.box.x0 <= s.box.x1);
    const left = new Set(solid);
    const groups: { box: Box; door: boolean; count: number }[] = [];
    for (const first of solid) {
        if (!left.delete(first)) continue;
        const group = [first];
        for (const s of group) {
            for (const other of left) if (meet(s.box, other.box, APART)) group.push(other);
            for (const s2 of group) left.delete(s2);
        }
        groups.push({ box: group.map(s => s.box).reduce(around, NOTHING), door: group.some(s => s.names.some(n => doors.has(n))), count: group.length });
    }
    const withDoor = groups.filter(g => g.door);
    const most = groups.reduce((count, g) => Math.max(count, g.count), 0);
    const kept = withDoor.length > 0 ? withDoor : groups.filter(g => g.count === most);
    return kept.map(g => g.box).reduce(around, NOTHING);
}

/** The frame less what nothing is drawn on: a sewer's water goes on for a way past its last tile. */
function shownOf(id: string, frame: Box, drawn: readonly Joint[]): Box {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { places } of drawn.flatMap(j => j.parts())) {
        for (let i = 0; i + 2 < places.length; i += 3) {
            const [x, , z] = toMap(id, [places[i] ?? 0, places[i + 1] ?? 0, places[i + 2] ?? 0]);
            [x0, x1, z0, z1] = [Math.min(x0, x), Math.max(x1, x), Math.min(z0, z), Math.max(z1, z)];
        }
    }
    return { x0: Math.max(frame.x0, x0), x1: Math.min(frame.x1, x1), z0: Math.max(frame.z0, z0), z1: Math.min(frame.z1, z1) };
}

function pageOf({ x0, x1, z0, z1 }: Box): { affine: Affine; height: number; cell: number } {
    const [across, down] = [Math.max(x1 - x0, LEAST_SPAN), z1 - z0];
    const scale = Math.min((VIEW_W - 2 * EDGE) / across, (VIEW_H.most - 2 * EDGE) / down);
    const height = Math.round(Math.max(VIEW_H.least, scale * down + 2 * EDGE));
    return {
        affine: { scale, tx: VIEW_W / 2 - (scale * (x0 + x1)) / 2, ty: height / 2 - (scale * (z0 + z1)) / 2 },
        height,
        cell: gridSize(x1 - x0, z1 - z0, CELLS_ACROSS),
    };
}

/* what a cell of the page is: a later one here is kept over an earlier one */
const [NOTHING_THERE, WALL_CELL, HIDDEN_FLOOR, FLOOR_CELL] = [0, 1, 2, 3];

/** The page in cells of the game's own units. */
class Grid {
    readonly wide: number;
    readonly high: number;
    readonly cells: Uint8Array;
    private readonly i0: number;
    private readonly j0: number;

    constructor(
        { x0, x1, z0, z1 }: Box,
        private readonly cell: number,
        margin: number,
    ) {
        this.i0 = Math.floor((x0 - margin) / cell);
        this.j0 = Math.floor((z0 - margin) / cell);
        this.wide = Math.ceil((x1 + margin) / cell) - this.i0;
        this.high = Math.ceil((z1 + margin) / cell) - this.j0;
        this.cells = new Uint8Array(this.wide * this.high);
    }

    /** Marks every cell whose middle a surface covers. */
    mark({ corners: [a, b, c], near: [na, nb, nc], floor }: Surface, drawnAt: (x: number, z: number) => number): void {
        const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
        if (area === 0) return;
        const { cell, i0, j0, wide, high, cells } = this;
        const [left, right] = [Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) / cell - 0.5) - i0), Math.min(wide - 1, Math.floor(Math.max(a.x, b.x, c.x) / cell - 0.5) - i0)];
        const [top, bottom] = [Math.max(0, Math.ceil(Math.min(a.z, b.z, c.z) / cell - 0.5) - j0), Math.min(high - 1, Math.floor(Math.max(a.z, b.z, c.z) / cell - 0.5) - j0)];
        for (let j = top; j <= bottom; j++) {
            const z = (j + j0 + 0.5) * cell;
            for (let i = left; i <= right; i++) {
                const at = j * wide + i;
                const before = cells[at] ?? NOTHING_THERE;
                if (before === FLOOR_CELL || (!floor && before !== NOTHING_THERE)) continue;
                const x = (i + i0 + 0.5) * cell;
                const wb = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
                const wc = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
                if (wb < 0 || wc < 0 || wb + wc > 1) continue;
                const shown = floor && na + (nb - na) * wb + (nc - na) * wc >= drawnAt(x, z) - UNDERFOOT;
                cells[at] = shown ? FLOOR_CELL : floor ? HIDDEN_FLOOR : WALL_CELL;
            }
        }
    }

    /** Hidden floor in patches too small to be anything counts as shown. */
    clearSpecks(): void {
        const { cells, wide } = this;
        const seen = new Uint8Array(cells.length);
        const take = (patch: number[], at: number): void => {
            if (cells[at] !== HIDDEN_FLOOR || seen[at]) return;
            seen[at] = 1;
            patch.push(at);
        };
        for (let first = 0; first < cells.length; first++) {
            const patch: number[] = [];
            take(patch, first);
            for (const at of patch) {
                if (at % wide > 0) take(patch, at - 1);
                if (at % wide < wide - 1) take(patch, at + 1);
                take(patch, at - wide);
                take(patch, at + wide);
            }
            if (patch.length < SPECK) for (const at of patch) cells[at] = FLOOR_CELL;
        }
    }

    /** Whether a place on the page is of a kind. */
    has(x: number, z: number, is: (kind: number) => boolean): boolean {
        const [i, j] = [Math.floor(x / this.cell) - this.i0, Math.floor(z / this.cell) - this.j0];
        return i >= 0 && i < this.wide && j >= 0 && j < this.high && is(this.cells[j * this.wide + i] ?? NOTHING_THERE);
    }

    keys(is: (kind: number) => boolean): Cells {
        const out: Cells = new Set();
        for (let at = 0; at < this.cells.length; at++) {
            if (is(this.cells[at] ?? NOTHING_THERE)) out.add(cellKey((at % this.wide) + this.i0, Math.floor(at / this.wide) + this.j0));
        }
        return out;
    }
}

/**
 * The floors the picture shows, and what stands before or behind them: a floor counts where nothing
 * drawn is nearer the eye, so a house hides what is in it as it does in the picture.
 */
function seenOf(surfaces: readonly Surface[], grid: Grid, drawnAt: (x: number, z: number) => number): { floors: Cells; walls: Cells } {
    for (const s of surfaces) grid.mark(s, drawnAt);
    grid.clearSpecks();
    return { floors: grid.keys(kind => kind === FLOOR_CELL), walls: grid.keys(kind => kind === WALL_CELL || kind === HIDDEN_FLOOR) };
}

/** Whether a shape reaches past the room at both sides and above, as the page has it. */
function holds(id: string, frame: Box, places: Float32Array): boolean {
    let box = NOTHING;
    for (let i = 0; i + 2 < places.length; i += 3) {
        const [x, , z] = toMap(id, [places[i] ?? 0, places[i + 1] ?? 0, places[i + 2] ?? 0]);
        box = around(box, { x0: x, x1: x, z0: z, z1: z });
    }
    return box.x0 <= frame.x0 && box.x1 >= frame.x1 && box.z0 <= frame.z0;
}

/** What of the room is drawn and how, the solid first, then what is seen through. */
function shownShapes({ room, map, away, texture }: RoomView, frame: Box): Drawn[] {
    const solid: Drawn[] = [];
    const clear: Drawn[] = [];
    for (const joint of without(map.drawn, away.drawn)) {
        for (const part of joint.parts()) {
            const clearness = clearnessOf(joint, part.material);
            if (isMask(part, clearness) || isPlaceholder(part) || isBacking(part, clearness, places => holds(room.id, frame, places))) continue;
            (clearness === 'clear' ? clear : solid).push([part, { clearness, cull: joint.cull, alpha: part.material.alpha / 255, skin: skinOf(part.material, texture) }]);
        }
    }
    return [...solid, ...clear];
}

/** The room as it looks, one pixel at a time. */
function pictureOf(room: string, shapes: readonly Drawn[], { scale, tx, ty }: Affine, height: number): Canvas {
    const k = PICTURE_W / VIEW_W;
    const { deep, up } = lookAt(room);
    const s = scale * k;
    const camera = [s, 0, 0, tx * k, 0, up * s, deep * s, ty * k, 0, deep, -up, 0];
    const canvas = newCanvas(PICTURE_W, Math.round(height * k));
    for (const [part, look] of shapes) paintPart(canvas, part, look, camera);
    dropBlackRound(canvas);
    return canvas;
}

/** A room's place, picture and outline. */
export function buildRoomMap(view: RoomView): AssetOutput[] {
    const { room, map, away, pins, things } = view;
    const { id } = room;
    const shapes = without(map.walked, away.walked).map(j => shapeOf(id, j));
    const doors = new Set(pins.filter(p => p.kind === 'exit').map(p => p.id.slice(WAY.length)));
    const frame = shownOf(id, frameOf(shapes, doors), without(map.drawn, away.drawn));
    guard(frame.x0 < frame.x1, () => `${id} has nothing to stand on`);
    const { affine, height, cell } = pageOf(frame);
    const drawn = shownShapes(view, frame);
    const picture = pictureOf(id, drawn, affine, height);
    const dots = PICTURE_W / VIEW_W;
    const drawnAt = (x: number, z: number): number => {
        const [u, v] = [Math.floor((affine.scale * x + affine.tx) * dots), Math.floor((affine.scale * z + affine.ty) * dots)];
        return u >= 0 && u < picture.width ? (picture.near[v * picture.width + u] ?? -Infinity) : -Infinity;
    };
    const surfaces = shapes.filter(s => meet(s.box, frame, 0)).flatMap(s => s.surfaces);
    const grid = new Grid(frame, cell, EDGE / affine.scale);
    const { floors, walls } = seenOf(surfaces, grid, drawnAt);
    const onPage = (u: number, v: number): [number, number] => [(u / dots - affine.tx) / affine.scale, (v / dots - affine.ty) / affine.scale];
    const stood = (u: number, v: number): boolean => {
        const [x, z] = onPage(u, v);
        return grid.has(x, z, kind => kind !== NOTHING_THERE);
    };
    dropBars(picture, (u, v) => {
        const [x, z] = onPage(u, v);
        return LANDING.some(down => grid.has(x, z + down * cell, kind => kind === FLOOR_CELL || kind === HIDDEN_FLOOR));
    });
    dropIslands(picture, stood);
    const edges = ownEdges(surfaces.filter(s => s.floor).map(s => s.corners)).concat(ownEdges(surfaces.filter(s => !s.floor).map(s => s.corners)));
    const fill = (cells: Cells, colour: string, edge: string): FloorplanLayer[] => filledShapes(affine, [layOnEdges(cellLoops(cells, cell), edges, cell)], colour, edge);
    const shown = ({ world: [x, , z] }: MapLandmark): boolean => {
        const [u, v] = [affine.scale * x + affine.tx, affine.scale * z + affine.ty];
        return u >= 0 && u <= VIEW_W && v >= 0 && v <= height;
    };
    const layer: MapLayer = {
        id,
        name: room.name,
        priority: 1,
        rooms: [ONLY_ROOM],
        svg: `maps/${id}.svg`,
        affine: affineMatrix(affine),
        headingOffsetDeg: 0,
        headingSign: 1,
        landmarks: [...calibration(affine, 0), ...pins.filter(shown).map(p => ({ area: id, ...p }))],
        ...(things.length > 0 ? { things: [...things] } : {}),
    };
    const reached = reachedWhen(room.id);
    const location: LocationMeta = { name: room.name, ...(reached ? { reachedWhen: reached } : {}), map: { viewBox: [VIEW_W, height], hysteresisMs: HYSTERESIS_MS, layers: [layer] } };
    return [
        ...buildRoomMesh(id, drawn),
        { kind: 'image', id, purpose: 'map', encoding: ENCODING, width: picture.width, height: picture.height, pixels: picture.pixels },
        { kind: 'floorplan', id, drawing: { width: VIEW_W, height, layers: [...fill(walls, WALL, WALL_EDGE), ...fill(floors, FLOOR, FLOOR_EDGE)] } },
        { kind: 'location', id, location },
    ];
}
