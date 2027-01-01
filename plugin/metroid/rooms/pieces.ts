import type { Vec3 } from '../cursor.js';
import type { Pak } from '../pak.js';
import { joined, readObjectCollision, topOf, type Collision } from './collision.js';
import { groundOf, type Ground } from './ground.js';
import { shareOfNew, sightOn } from './heights.js';
import { lampsReaching, lightOn, readLamps, type Lamp } from './lamps.js';
import type { PlacedThing, RoomFile } from './room-file.js';
import { CORNER_VALUES, readObjectModel, type RoomModel } from './room-model.js';
import { scratch } from './wasm.js';

/*
 * The bridges, platforms and lifts a room's script places over a pit. Only what gives her ground
 * the room itself lacks is a piece of it here: a crate or a body on a floor is left out.
 */
export interface Piece {
    /** its shapes in the room */
    readonly shapes: () => RoomModel;
    /** the lamps' light on them; their corners get their places on it */
    readonly light: (shapes: RoomModel) => LightPicture;
}

const turned = (degrees: number) => ({ cos: Math.cos((degrees * Math.PI) / 180), sin: Math.sin((degrees * Math.PI) / 180) });

/** Puts points in the world: sized, turned about x, then y, then z, and moved. */
export function placeBy({ at, turn, size }: Pick<PlacedThing, 'at' | 'turn' | 'size'>): (points: Float32Array) => void {
    const [a, b, c] = [turned(turn[0]), turned(turn[1]), turned(turn[2])];
    return points => {
        for (let i = 0; i + 2 < points.length; i += 3) {
            const [x, y, z] = [(points[i] ?? 0) * size[0], (points[i + 1] ?? 0) * size[1], (points[i + 2] ?? 0) * size[2]];
            const [y1, z1] = [y * a.cos - z * a.sin, y * a.sin + z * a.cos];
            const [x2, z2] = [x * b.cos + z1 * b.sin, z1 * b.cos - x * b.sin];
            points[i] = x2 * c.cos - y1 * c.sin + at[0];
            points[i + 1] = x2 * c.sin + y1 * c.cos + at[1];
            points[i + 2] = z2 + at[2];
        }
    };
}

const NEW_SHARE = 0.5;

export interface Thing {
    readonly piece: Piece;
    /** what stops her at it; none for one that only shows */
    readonly collision: Collision | undefined;
    /** whether there is anything of it to see from above: some only stop her, or stand unlit outside */
    readonly isSeen: () => boolean;
}

/** The pieces that hold her where the room's own floor doesn't, the ground with them, and those of them she gets to. */
function withBridges(own: Collision, known: readonly Vec3[], things: readonly Thing[]): { ground: Ground; pieces: Piece[] } {
    const bare = groundOf(own, known);
    const added = things.flatMap(({ piece, collision, isSeen }) => (collision && scratch(() => shareOfNew(collision, bare)) > NEW_SHARE && isSeen() ? [{ piece, collision }] : []));
    if (added.length === 0) return { ground: bare, pieces: [] };
    const ground = groundOf(joined([own, ...added.map(t => t.collision)]), known);
    const used = new Set(ground.corners);
    let from = own.points.length / 3;
    const pieces = added.filter(({ collision }) => {
        const to = from + collision.points.length / 3;
        let reached = false;
        for (let i = from; i < to && !reached; i++) reached = used.has(i);
        from = to;
        return reached;
    });
    return { ground, pieces: pieces.map(t => t.piece) };
}

/**
 * A room's ground with the pieces that stand in it for good. Ground with nothing to see on it is
 * left out, for the game lays unseen floors under a pit to catch what falls; before that, what the
 * script shows without a collision of its own is put where the ground is bare.
 */
export function groundWithPieces(own: Collision, known: readonly Vec3[], things: readonly Thing[], shapes: RoomModel): { readonly ground: Ground; readonly pieces: readonly Piece[] } {
    const { ground, pieces } = withBridges(own, known, things);
    return scratch(() => {
        const sight = sightOn(ground);
        for (const m of [shapes, ...pieces.map(p => p.shapes())]) sight.show(m);
        for (const { piece, collision, isSeen } of things) {
            if (collision) continue;
            const shown = piece.shapes();
            if (sight.shareOnBare(shown) <= NEW_SHARE || !isSeen()) continue;
            sight.show(shown);
            pieces.push(piece);
        }
        return { ground: sight.seenOnly(), pieces };
    });
}

/** The lamps' light on a piece's corners, as a picture: two by two of its pixels a triangle, four bytes each. */
export interface LightPicture {
    readonly pixels: Uint8Array;
    readonly width: number;
    readonly height: number;
}
const TRIANGLES_ACROSS = 32;
/* over a piece's top, so its own room's floor beside it hides no lamp */
const OVER_TOP = 0.5;
/* a triangle this dark, of 255, is black on the Map */
const LEAST_LIGHT = 5;
const LIT_SHARE = 0.5;

/** The box a piece's shapes just fit in, from above: its low corner and its high one. */
function edgesRound(corners: Float32Array): { readonly low: Vec3; readonly high: Vec3 } {
    const [low, high]: [number[], number[]] = [[Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0; i < corners.length; i++) {
        const axis = i % CORNER_VALUES;
        const value = corners[i] ?? 0;
        if (axis < 2) low[axis] = Math.min(low[axis] ?? value, value);
        if (axis < 3) high[axis] = Math.max(high[axis] ?? value, value);
    }
    return { low: [low[0] ?? 0, low[1] ?? 0, 0], high: [high[0] ?? 0, high[1] ?? 0, high[2] ?? 0] };
}

/** The middle of a piece, over its top. */
function overTop(corners: Float32Array): Vec3 {
    const { low, high } = edgesRound(corners);
    return [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, high[2] + OVER_TOP];
}

/** The top of the box its shapes fit in; none for one with nothing to see from above. */
function topRound(corners: Float32Array): Collision | undefined {
    if (corners.length === 0) return undefined;
    const { low, high } = edgesRound(corners);
    return topOf(low, high);
}

/** Lights a piece as the game does, at each corner; its corners get their places on the picture. */
export function lightPiece({ corners, of }: RoomModel, lamps: readonly Lamp[]): LightPicture {
    const [width, height] = [TRIANGLES_ACROSS * 2, Math.max(1, Math.ceil(of.length / TRIANGLES_ACROSS)) * 2];
    const pixels = new Uint8Array(width * height * 4).fill(255);
    for (let t = 0; t < of.length; t++) {
        const [left, top] = [(t % TRIANGLES_ACROSS) * 2, Math.floor(t / TRIANGLES_ACROSS) * 2];
        const at = (k: number): Vec3 => {
            const c = (t * 3 + k) * CORNER_VALUES;
            return [corners[c] ?? 0, corners[c + 1] ?? 0, corners[c + 2] ?? 0];
        };
        const [a, b, c] = [at(0), at(1), at(2)];
        const side = facingUp(a, b, c);
        const [la, lb, lc] = [lightOn(lamps, a, side), lightOn(lamps, b, side), lightOn(lamps, c, side)];
        /* the fourth pixel carries on what the three say, so the light runs straight between them */
        const fourth = la.map((l, i) => Math.max(0, Math.min(1, (lb[i] ?? 0) + (lc[i] ?? 0) - l)));
        [la, lb, lc, fourth].forEach((light, k) => {
            const [x, y] = [left + (k % 2), top + (k >> 1)];
            light.forEach((l, i) => (pixels[(y * width + x) * 4 + i] = Math.round(l * 255)));
            if (k === 3) return;
            corners[(t * 3 + k) * CORNER_VALUES + 3] = (x + 0.5) / width;
            corners[(t * 3 + k) * CORNER_VALUES + 4] = (y + 0.5) / height;
        });
    }
    return { pixels, width, height };
}

/** The way a triangle faces, taken as its upper side. */
function facingUp(a: Vec3, b: Vec3, c: Vec3): Vec3 {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const size = (Math.hypot(x, y, z) || 1) * (z < 0 ? -1 : 1);
    return [x / size, y / size, z / size];
}

/** Whether most of a piece's triangles have light on them. */
function isLit({ corners, of }: RoomModel, { pixels, width, height }: LightPicture): boolean {
    let lit = 0;
    for (let t = 0; t < of.length; t++) {
        const [u, v] = [corners[t * 3 * CORNER_VALUES + 3] ?? 0, corners[t * 3 * CORNER_VALUES + 4] ?? 0];
        const at = (Math.floor(v * height) * width + Math.floor(u * width)) * 4;
        if (Math.max(pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0) >= LEAST_LIGHT) lit++;
    }
    return lit > of.length * LIT_SHARE;
}

/** The solid things of a room's script that stand for good, in their places. */
export function readThings(pak: Pak, file: RoomFile, own: Collision, standing: readonly PlacedThing[]): Thing[] {
    if (standing.length === 0) return [];
    const lamps = readLamps(file);
    return standing.map(({ model, collision: stops, ...where }) => {
        const place = placeBy(where);
        const shapes = () => readObjectModel(pak.read('CMDL', model), file.format, place);
        const readStops = (): Collision | undefined => {
            if (stops === undefined) return undefined;
            if (stops === 'bounds') return topRound(shapes().corners);
            if (!('file' in stops)) return topOf(stops.from, stops.to);
            const read = readObjectCollision(pak.read('DCLN', stops.file), file.format);
            place(read.points);
            return read;
        };
        const collision = readStops();
        const light = (of: RoomModel) => lightPiece(of, lampsReaching(lamps, own, overTop(of.corners)));
        const isSeen = () => {
            const seen = shapes();
            return isLit(seen, light(seen));
        };
        return { piece: { shapes, light }, collision, isSeen };
    });
}

/** The room's shapes and its pieces' as one, and the pieces' light: a paint of texture -1 is the first's, -2 the next's. */
export function withPieces(room: RoomModel, pieces: readonly Piece[]): { readonly model: RoomModel; readonly lights: readonly LightPicture[] } {
    if (pieces.length === 0) return { model: room, lights: [] };
    const drawn = pieces.map(p => {
        const shapes = p.shapes();
        return { shapes, light: p.light(shapes) };
    });
    const all = [
        room,
        ...drawn.map(({ shapes }, i) => {
            const light = { texture: -1 - i, coordinates: 0 };
            return { ...shapes, materials: shapes.materials.map(m => m && { ...m, light }) };
        }),
    ];
    const corners = new Float32Array(all.reduce((sum, m) => sum + m.corners.length, 0));
    const of = new Uint16Array(all.reduce((sum, m) => sum + m.of.length, 0));
    let [at, no, materials] = [0, 0, 0];
    for (const m of all) {
        corners.set(m.corners, at);
        for (const i of m.of) of[no++] = i + materials;
        at += m.corners.length;
        materials += m.materials.length;
    }
    return { model: { materials: all.flatMap(m => m.materials), corners, of }, lights: drawn.map(d => d.light) };
}
