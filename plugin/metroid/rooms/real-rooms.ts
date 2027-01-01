import { guard, indexMesh, meshWithCells, type AssetOutput, type FloorplanDrawingOutput, type FloorplanLayer } from '@mabelguide/sdk';
import { roomCell } from '../cells.js';
import type { Vec3 } from '../cursor.js';
import { VIEW_H, VIEW_W, type DrawnRoom, type Frame, type Palette } from '../draw.js';
import type { Pak } from '../pak.js';
import { readCollision } from './collision.js';
import { edgesOf, type Ground } from './ground.js';
import { groundWithPieces, readThings, withPieces, type Piece } from './pieces.js';
import type { RoomFile, RoomToRead } from './room-file.js';
import { readRoomModel } from './room-model.js';
import { textureCache } from './textures.js';
import { drawRoom, REACH, type Canvas, type TextureOf, type Window } from './top-view.js';
import { blank, call, put, read, scratch } from './wasm.js';
import type { Floor } from './stacks.js';

/*
 * A world's floors as the place itself looks: every room's own shapes, textures and light from
 * straight above (Render), and the ground she can get to with a line wherever it ends (Outline).
 */

/* pixels a map unit: a floor's picture is some 60 MB before it is packed */
const PIXELS_A_UNIT = 4;

/** A room as its game's map has it: what is known to be Samus's, and which of two worlds over one ground it is of. */
export interface MapRoom extends DrawnRoom {
    readonly dark?: boolean;
    readonly objects: readonly { readonly at: Vec3 }[];
    readonly pickups: ReadonlyMap<number, Vec3>;
}

export interface RealRoom<Room extends MapRoom> {
    readonly room: Room;
    readonly open: () => RoomFile;
    /** the pieces its script puts in it included */
    readonly ground: Ground;
    readonly pieces: readonly Piece[];
}

/** The places in a room she is known to get to, in the game's axes: its doors, stations and pickups. */
const knownIn = (room: MapRoom): Vec3[] => [...room.objects.map(o => o.at), ...room.pickups.values()].map(([x, y, z]) => [x, 0 - z, y] as const);

export const readGround = <Room extends MapRoom>(pak: Pak, rooms: readonly Room[], read: (room: Room) => RoomToRead): RealRoom<Room>[] =>
    rooms.map(room => {
        const { open, standing, doorways } = read(room);
        const opened = open();
        const own = readCollision(opened);
        return { room, open, ...groundWithPieces(own, [...knownIn(room), ...doorways], readThings(pak, opened, own, standing()), readRoomModel(opened)) };
    });

/** The part of a picture of `pixels` a map unit that a room's ground takes, with room for the foot of its walls. */
export function windowOf({ points, corners }: Ground, frame: Frame, pixels: number): Window {
    const at = { scale: frame.scale * pixels, tx: frame.tx * pixels, ty: frame.ty * pixels };
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const i of corners) {
        const [x, y] = [(points[i * 3] ?? 0) * at.scale + at.tx, at.ty - (points[i * 3 + 1] ?? 0) * at.scale];
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
    }
    guard(box.left <= box.right, 'a room with no ground');
    const edge = Math.ceil(REACH * at.scale) + 1;
    const [left, top] = [Math.max(0, Math.floor(box.left) - edge), Math.max(0, Math.floor(box.top) - edge)];
    const [right, bottom] = [Math.min(VIEW_W * pixels, Math.ceil(box.right) + edge), Math.min(VIEW_H * pixels, Math.ceil(box.bottom) + edge)];
    return { ...at, left, top, width: right - left, height: bottom - top };
}

/** How high a room's ground is, taken together. */
export const heightOf = ({ points, corners }: Ground): number => {
    let sum = 0;
    for (const i of corners) sum += points[i * 3 + 2] ?? 0;
    return sum / Math.max(1, corners.length);
};

/** The rooms round a floor's own first, then its own, each lot from the lowest. */
function paintOrder(floor: Floor<MapRoom>, grounds: ReadonlyMap<number, Ground>): number[] {
    const rank = (rooms: readonly MapRoom[]) => {
        const height = (r: MapRoom) => heightOf(grounds.get(r.index) ?? { points: new Float32Array(), corners: new Uint16Array() });
        return [...rooms].sort((a, b) => height(a) - height(b)).map(r => r.index);
    };
    return [...rank(floor.around), ...rank(floor.rooms)];
}

/* the areas the picture is cut to are drawn in squares of this many pixels */
const AREA_PIXELS = 2;

type Loop = readonly (readonly [number, number])[];

/** The outlines of the pixels `owner` gives to a rank, looked at in squares of `step`: a hole runs the other way round. */
export function tracedLoops(owner: number, { width, height, step, rank }: { readonly width: number; readonly height: number; readonly step: number; readonly rank: number }): Loop[] {
    const at = call('trace', owner, width, height, step, rank);
    const numbers = new Int32Array(read(at, call('traced') * 4).slice().buffer);
    const loops: Loop[] = [];
    /* a loop is how many corners it has, then their squares */
    for (let n = 0; n < numbers.length; ) {
        const corners = numbers[n] ?? 0;
        const from = n + 1;
        loops.push(Array.from({ length: corners }, (_, k) => [(numbers[from + k * 2] ?? 0) * step, (numbers[from + k * 2 + 1] ?? 0) * step] as const));
        n = from + corners * 2;
    }
    return loops;
}

/** The part of the picture each room is, as paths: what the fog covers and a room not seen yet leaves out. */
export function areasOf(order: readonly number[], { owner, width }: Canvas, pixels: number): Map<number, string> {
    const height = VIEW_H * pixels;
    return new Map(
        order.map((index, i) => [
            index,
            scratch(() =>
                tracedLoops(owner, { width, height, step: AREA_PIXELS, rank: i + 1 })
                    .map(loop => `M${loop.map(([x, y]) => `${x / pixels},${y / pixels}`).join('L')}Z`)
                    .join(''),
            ),
        ]),
    );
}

/* a line nearer to straight than this, in map units, is one line */
const STRAIGHT = 0.15;

/** A line without the points it passes through anyway (Douglas and Peucker's way). */
export function straightened(line: Loop, within = STRAIGHT): (readonly [number, number])[] {
    const [first, last] = [line[0], line[line.length - 1]];
    if (!first || !last || line.length < 3) return [...line];
    const [dx, dy] = [last[0] - first[0], last[1] - first[1]];
    const length = Math.hypot(dx, dy);
    let far = 0;
    let at = 0;
    line.forEach(([x, y], i) => {
        const off = length === 0 ? Math.hypot(x - first[0], y - first[1]) : Math.abs((x - first[0]) * dy - (y - first[1]) * dx) / length;
        if (off > far) [far, at] = [off, i];
    });
    if (far <= within) return [first, last];
    return [...straightened(line.slice(0, at + 1), within).slice(0, -1), ...straightened(line.slice(at), within)];
}

/* a crate's top, or the gap it leaves in the floor, is under so many square metres: no way ends at it */
const CRATE = 12;
const SPECK = 1;

/** A loop's area, by which way it runs: a hole's is of the other sign. */
const areaOf = (loop: Loop): number => loop.reduce((sum, [x, y], i) => sum + x * (loop[(i + 1) % loop.length]?.[1] ?? 0) - (loop[(i + 1) % loop.length]?.[0] ?? 0) * y, 0) / 2;

/** Whether a place is on the ground of these loops: they go round it, more one way than the other. */
function isOn(loops: readonly Loop[], x: number, y: number): boolean {
    let turns = 0;
    for (const loop of loops) {
        let before = loop[loop.length - 1];
        for (const point of loop) {
            const from = before ?? point;
            before = point;
            if (from[1] > y === point[1] > y) continue;
            if (x < from[0] + ((y - from[1]) / (point[1] - from[1])) * (point[0] - from[0])) turns += point[1] > from[1] ? 1 : -1;
        }
    }
    return turns !== 0;
}

/**
 * The lines that say where she can go: not the gaps of the floor under what stands on it, nor the
 * tops of those things, but a small ledge with nothing round it is one to jump to, so it stays.
 */
export function withoutClutter(loops: readonly Loop[], squareMetre: number): Loop[] {
    const outward = Math.sign(loops.reduce((most, l) => (Math.abs(areaOf(l)) > Math.abs(most) ? areaOf(l) : most), 0));
    const sized = loops.map(loop => ({ loop, area: (areaOf(loop) * outward) / squareMetre }));
    const large = sized.filter(l => Math.abs(l.area) >= CRATE).map(l => l.loop);
    const ledges = sized.flatMap(({ loop, area }) => {
        if (area < SPECK || area >= CRATE) return [];
        const middle = middleOf(loop);
        return isOn(large, middle[0], middle[1]) ? [] : [loop];
    });
    return [...large, ...ledges];
}

const middleOf = (loop: Loop): readonly [number, number] => [loop.reduce((sum, p) => sum + p[0], 0) / loop.length, loop.reduce((sum, p) => sum + p[1], 0) / loop.length];

/** A room's ground as one path: its edges, holes the other way round. */
function groundPath(ground: Ground, frame: Frame): string {
    const at = (i: number): [number, number] => [(ground.points[i * 3] ?? 0) * frame.scale + frame.tx, frame.ty - (ground.points[i * 3 + 1] ?? 0) * frame.scale];
    const loops = edgesOf(ground).map(line => {
        const loop = line.map(at);
        const first = loop[0];
        /* closed before it is thinned, so its start is a point like any other */
        return first ? straightened([...loop, first]).slice(0, -1) : [];
    });
    return withoutClutter(
        loops.filter(loop => loop.length > 2),
        frame.scale ** 2,
    )
        .map(loop => `M${loop.map(([u, v]) => `${u.toFixed(1)},${v.toFixed(1)}`).join('L')}Z`)
        .join('');
}

/* a drawing takes 100 layers: two a step, and the areas */
const STEPS = 40;

function outlineOf(order: readonly number[], { worldId, paths, areas, palette }: { readonly worldId: string; readonly paths: ReadonlyMap<number, string>; readonly areas: ReadonlyMap<number, string>; readonly palette: Palette }): FloorplanDrawingOutput {
    const cells = (rooms: readonly number[]) => rooms.map(i => roomCell(worldId, i));
    const step = Math.ceil(order.length / STEPS);
    const layers: FloorplanLayer[] = [];
    for (let i = 0; i < order.length; i += step) {
        const some = order.slice(i, i + step);
        const shapes = some.map(r => paths.get(r) ?? '');
        layers.push({ paths: shapes, fill: palette.fill, fillRule: 'nonzero', cells: cells(some) }, { paths: shapes, stroke: palette.line, strokeWidth: 0.8, cells: cells(some) });
    }
    layers.push({ paths: order.map(r => areas.get(r) ?? ''), cells: cells(order), cellAreas: true });
    return { width: VIEW_W, height: VIEW_H, layers };
}

/* the tilted map's picture has one pixel for so many of the flat one's, each way */
const ATLAS_STEP = 4;
const VERTEX_BYTES = 36;
const MESH_HEADER_BYTES = 32;

interface MeshLook {
    readonly worldId: string;
    readonly frame: Frame;
    /** the picture's width and height, in its own pixels */
    readonly atlas: readonly [number, number];
}

/** A floor's ground standing up, for the map tilted: each triangle takes its colours from the picture under it. */
export function meshOf(order: readonly number[], rooms: ReadonlyMap<number, Ground>, { worldId, frame, atlas }: MeshLook): Uint8Array {
    const cells: string[] = [];
    const count = order.reduce((sum, i) => sum + (rooms.get(i)?.corners.length ?? 0), 0);
    const out = new Uint8Array(MESH_HEADER_BYTES + count * VERTEX_BYTES);
    const v = new DataView(out.buffer);
    const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    let at = MESH_HEADER_BYTES;
    for (const index of order) {
        const ground = rooms.get(index);
        if (!ground) continue;
        for (let i = 0; i < ground.corners.length; i++) {
            const p = (ground.corners[i] ?? 0) * 3;
            const place = [ground.points[p] ?? 0, ground.points[p + 2] ?? 0, 0 - (ground.points[p + 1] ?? 0)];
            place.forEach((n, axis) => {
                v.setFloat32(at + axis * 4, n, true);
                min[axis] = Math.min(min[axis] ?? 0, n);
                max[axis] = Math.max(max[axis] ?? 0, n);
            });
            v.setFloat32(at + 12, ((place[0] ?? 0) * frame.scale + frame.tx) / VIEW_W, true);
            v.setFloat32(at + 16, ((place[2] ?? 0) * frame.scale + frame.ty) / VIEW_H, true);
            /* the texture's place in the atlas, in its pixels: all of it */
            [0, 0, ...atlas].forEach((n, j) => v.setUint16(at + 20 + j * 2, n, true));
            out.fill(255, at + 28, at + 32);
            at += VERTEX_BYTES;
            if (i % 3 === 0) cells.push(roomCell(worldId, index));
        }
    }
    [...'GS3D'].forEach((c, i) => v.setUint8(i, c.charCodeAt(0)));
    v.setUint32(4, 1, true);
    v.setUint32(8, count, true);
    const middle = (k: number) => ((min[k] ?? 0) + (max[k] ?? 0)) / 2;
    [0, 1, 2].forEach(k => v.setFloat32(16 + k * 4, middle(k), true));
    v.setFloat32(28, Math.hypot((max[0] ?? 0) - (min[0] ?? 0), (max[2] ?? 0) - (min[2] ?? 0)) / 2, true);
    return meshWithCells(indexMesh(out), cells);
}

export interface FloorToDraw<Room> {
    readonly id: string;
    /** its world's, which its rooms' cells start with */
    readonly worldId: string;
    readonly floor: Floor<Room>;
    readonly palette: Palette;
    /** where its world lies on the Map, rooms of its other half included */
    readonly frame: Frame;
}

/** One floor drawn: a picture at a time, for one is some 60 MB and is held several times on its way out. */
export function drawFloor<Room extends MapRoom>(pak: Pak, rooms: readonly RealRoom<Room>[], { id, worldId, floor, palette, frame }: FloorToDraw<Room>): AssetOutput[] {
    const grounds = new Map(rooms.map(r => [r.room.index, r.ground]));
    const [width, height] = [VIEW_W * PIXELS_A_UNIT, VIEW_H * PIXELS_A_UNIT];
    const atlas = [Math.ceil(width / ATLAS_STEP), Math.ceil(height / ATLAS_STEP)] as const;
    const order = paintOrder(floor, grounds);
    return scratch(() => {
        const canvas = { pixels: blank(width * height * 4), owner: blank(width * height), width };
        const shared = textureCache(pak);
        for (const { room, open, ground, pieces } of rooms) {
            const rank = order.indexOf(room.index) + 1;
            if (rank === 0) continue;
            const { model, lights } = withPieces(readRoomModel(open()), pieces);
            const onDisc = textureCache(pak);
            const own: TextureOf = (texture, wanted) => {
                const light = lights[-1 - texture];
                return light ? { at: put(light.pixels), width: light.width, height: light.height } : onDisc(texture, wanted);
            };
            drawRoom(windowOf(ground, frame, PIXELS_A_UNIT), { model, ground, shared, own }, [{ canvas, rank }]);
        }
        const areas = areasOf(order, canvas, PIXELS_A_UNIT);
        const paths = new Map(rooms.filter(r => order.includes(r.room.index)).map(r => [r.room.index, groundPath(r.ground, frame)]));
        return [
            { kind: 'image', id, purpose: 'atlas', width: atlas[0], height: atlas[1], pixels: scratch(() => read(call('smaller', canvas.pixels, width, height, ATLAS_STEP), atlas[0] * atlas[1] * 4)), encoding: { format: 'webp', quality: 80 } },
            { kind: 'mesh', id, data: meshOf(order, grounds, { worldId, frame, atlas }), atlas: id },
            { kind: 'image', id, purpose: 'map', width, height, pixels: read(canvas.pixels, width * height * 4), encoding: { format: 'webp', quality: 85 } },
            { kind: 'floorplan', id, drawing: outlineOf(order, { worldId, paths, areas, palette }) },
        ];
    });
}
