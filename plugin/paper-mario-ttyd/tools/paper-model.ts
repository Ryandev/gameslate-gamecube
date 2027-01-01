/*! Derived from LLCOOLT/ttyd (MIT, Copyright (c) 2019-2025 NWPlayer123, Copyright (c) 2026 LLCOOLT and contributors): the layout of the characters' files (include/driver/animdrv.h) and how the game poses and draws one (src/driver/animdrv.c) */
import { Bytes, guard } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { GcDisc } from '../../gamecube/disc.js';
import { readTpl } from '../../resident-evil-4/tools/tpl.js';
import { concat, type Matrix, type Part, type Sampler } from './map-file.js';
import type { Clearness, Look } from './painter.js';

/*
 * A character's file, `a/<model>`: sheets of paper on a tree of joints, and poses that move them. It is
 * read as it stands at the first moment of one pose. Its textures are in `a/<their name>-`.
 */

const FOLDER = 'a/';
const TEXTURES_NAME_AT = 0x44;
const NAME_BYTES = 64;
const COUNTS = { corners: 0xf0, moves: 0x12c, shown: 0x13c, numbers: 0x140, joints: 0x144, poses: 0x148 } as const;
const LISTS_AT = 0x14c;
/* the lists' order in the header; the texture corners have a list of numbers for each of eight sets */
const LIST = { shapes: 0, strips: 1, corners: 2, cornerNos: 3, colours: 6, colourNos: 7, texelNos: 8, texels: 16, moves: 17, samplers: 18, pictures: 19, draws: 20, shown: 21, numbers: 22, joints: 23, poses: 24 } as const;
const SIZE = { shape: 0xa8, strip: 8, move: 24, sampler: 8, picture: 64, draw: 0x6c, joint: 0x58, pose: 64 } as const;
const POSE_LISTS_AT = 0x24;
/* a step is kept in sixteenths */
const STEP = 16;
const NONE = -1;

export interface Sheet {
    readonly part: Part;
    readonly look: Look;
}
export interface PaperModel {
    readonly sheets: readonly Sheet[];
    /** each joint's place, by its name */
    readonly joints: ReadonlyMap<string, readonly [number, number, number]>;
}

const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const move = (x: number, y: number, z: number): Matrix => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const size = (x: number, y: number, z: number): Matrix => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
const inOrder = (...all: readonly Matrix[]): Matrix => all.reduce(concat, IDENTITY);

/** Round z, then y, then x, in degrees. */
function turn(x: number, y: number, z: number): Matrix {
    const [cx = 1, cy = 1, cz = 1] = [x, y, z].map(d => Math.cos((d * Math.PI) / 180));
    const [sx = 0, sy = 0, sz = 0] = [x, y, z].map(d => Math.sin((d * Math.PI) / 180));
    return inOrder([cz, -sz, 0, 0, sz, cz, 0, 0, 0, 0, 1, 0], [cy, 0, sy, 0, 0, 1, 0, 0, -sy, 0, cy, 0], [1, 0, 0, 0, 0, cx, -sx, 0, 0, sx, cx, 0]);
}

/** The file's lists, moved as the pose's first moment moves them. */
interface Posed {
    readonly b: Bytes;
    readonly list: (which: number) => number;
    readonly corners: Float32Array;
    readonly numbers: Float32Array;
    readonly shown: Int8Array;
    readonly moves: readonly { picture: number; across: number; down: number; at: number }[];
}

function textAt(b: Bytes, at: number, most: number): string {
    const text = b.toString('latin1', at, at + most);
    const end = text.indexOf('\0');
    return end < 0 ? text : text.slice(0, end);
}

/* a list of changes skips ahead by its first byte, so that only what moves is in it */
function eachChange(b: Bytes, { at, count, bytes }: { at: number; count: number; bytes: number }, change: (index: number, at: number) => void): void {
    let index = 0;
    for (let i = 0; i < count; i++) {
        index += b.readUInt8(at + i * bytes);
        change(index, at + i * bytes + 1);
    }
}

/* a list's numbers, each only ever moved by a step: past its end the file is wrong */
function stepBy(list: Float32Array | Int8Array, index: number, step: number): void {
    const was = list[index];
    guard(was !== undefined, 'a pose that moves what its model lacks');
    list[index] = was + step;
}

function posed(b: Bytes, pose: string): Posed {
    const list = (which: number): number => b.readUInt32BE(LISTS_AT + which * 4);
    const count = (at: number): number => b.readUInt32BE(at);
    const corners = Float32Array.from({ length: count(COUNTS.corners) * 3 }, (_, i) => b.readFloatBE(list(LIST.corners) + i * 4));
    const numbers = Float32Array.from({ length: count(COUNTS.numbers) }, (_, i) => b.readFloatBE(list(LIST.numbers) + i * 4));
    const shown = Int8Array.from({ length: count(COUNTS.shown) }, (_, i) => b.readInt8(list(LIST.shown) + i));
    const moves = Array.from({ length: count(COUNTS.moves) }, (_, i) => {
        const at = list(LIST.moves) + i * SIZE.move;
        return { picture: b.readUInt8(at), across: b.readFloatBE(at + 4), down: b.readFloatBE(at + 8), at };
    });
    guard(count(COUNTS.poses) > 0, 'a character with no pose');
    const named = Array.from({ length: count(COUNTS.poses) }, (_, i) => textAt(b, list(LIST.poses) + i * SIZE.pose, SIZE.pose - 4)).indexOf(pose);
    /* the game takes the first for a name it doesn't find, as it does for one of its own foes */
    const poseAt = list(LIST.poses) + Math.max(0, named) * SIZE.pose;
    const start = b.readUInt32BE(poseAt + SIZE.pose - 4);
    const within = (which: number): number => start + b.readUInt32BE(start + POSE_LISTS_AT + which * 4);
    const first = within(1);
    const changes = (which: number, field: number, bytes: number): { at: number; count: number; bytes: number } => ({ at: within(which) + b.readInt32BE(first + field) * bytes, count: b.readInt32BE(first + field + 4), bytes });
    eachChange(b, changes(2, 0x4, 4), (i, at) => { for (let c = 0; c < 3; c++) stepBy(corners, i * 3 + c, b.readInt8(at + c) / STEP); });
    eachChange(b, changes(4, 0x14, 12), (i, at) => {
        const moved = moves[i];
        guard(moved !== undefined, 'a pose that moves a texture its model lacks');
        moved.picture = (moved.picture + b.readUInt8(at)) & 0xff;
        moved.across += b.readFloatBE(at + 3);
        moved.down += b.readFloatBE(at + 7);
    });
    eachChange(b, changes(5, 0x1c, 2), (i, at) => stepBy(shown, i, b.readInt8(at)));
    eachChange(b, changes(6, 0x24, 4), (i, at) => stepBy(numbers, i, b.readInt8(at) / STEP));
    return { b, list, corners, numbers, shown, moves };
}

const CLAMP = 0;
const REPEAT = 1;
const MIRROR = 2;
/* in a sampler's own flags: across, then down */
const wrapOf = (flags: number, repeat: number, mirror: number): number => (flags < 0 ? CLAMP : flags & mirror ? MIRROR : flags & repeat ? REPEAT : CLAMP);

function samplerOf({ b, list, moves }: Posed, no: number): { picture: number; sampler: Sampler } {
    const at = list(LIST.samplers) + no * SIZE.sampler;
    const moved = moves[no];
    guard(moved !== undefined, 'a sheet with a texture its model lacks');
    const flags = b.readInt32BE(at + 4);
    const picture = b.readUInt32BE(list(LIST.pictures) + (b.readInt32BE(at) + moved.picture) * SIZE.picture + 4);
    const place = [b.readFloatBE(moved.at + 12), 0, moved.across, 0, b.readFloatBE(moved.at + 16), -moved.down] as const;
    return { picture, sampler: { name: '', wrapS: wrapOf(flags, 1, 4), wrapT: wrapOf(flags, 2, 8), blend: 0, place } };
}

/* a shape's own say on how it is drawn */
/* which side is cut away: the file counts the sides the other way round from the painter */
const SHOWN_BOTH = 3;
const CULL = [1, 0, 2, SHOWN_BOTH] as const;
const CLEARNESS: readonly Clearness[] = ['cut', 'solid', 'cut', 'clear'];

interface Strips { readonly places: number[]; readonly colours: number[]; readonly uvs: number[] }

/** One strip's triangles, each fan of corners about its first. */
function addStrip(model: Posed, out: Strips, draw: { shape: number; at: number; set: number | undefined; strip: number }, m: Matrix): void {
    const { b, list, corners } = model;
    const [first, count] = [b.readInt32BE(draw.strip), b.readInt32BE(draw.strip + 4)];
    const base = (k: number): number => b.readInt32BE(draw.shape + 0x40 + k * 8);
    const index = (which: number, field: number, j: number): number => b.readUInt32BE(list(which) + 4 * (first + b.readInt32BE(draw.at + field) + j)) & 0xffff;
    const corner = (j: number): void => {
        const p = (index(LIST.cornerNos, 0x40, j) + base(0)) * 3;
        const [x, y, z] = [corners[p], corners[p + 1], corners[p + 2]];
        guard(x !== undefined && y !== undefined && z !== undefined, 'a sheet with a corner its model lacks');
        for (let r = 0; r < 12; r += 4) out.places.push((m[r] ?? 0) * x + (m[r + 1] ?? 0) * y + (m[r + 2] ?? 0) * z + (m[r + 3] ?? 0));
        const c = list(LIST.colours) + (index(LIST.colourNos, 0x48, j) + base(2)) * 4;
        for (let e = 0; e < 4; e++) out.colours.push(b.readUInt8(c + e));
        if (draw.set === undefined) return;
        const t = list(LIST.texels) + (index(LIST.texelNos + draw.set, 0x4c + draw.set * 4, j) + base(3 + draw.set)) * 8;
        out.uvs.push(b.readFloatBE(t), b.readFloatBE(t + 4));
    };
    for (let j = 1; j + 1 < count; j++) for (const k of [0, j, j + 1]) corner(k);
}

const PLAIN: Part['material'] = { name: '', colour: [255, 255, 255, 255], cornerColours: true, blend: 0, samplers: [], alpha: 255, combine: 0 };

function sheetsOf(model: Posed, pictures: readonly (() => RgbaImage)[], no: number, m: Matrix): Sheet[] {
    const { b, list } = model;
    const shape = list(LIST.shapes) + no * SIZE.shape;
    const clearness = CLEARNESS[b.readInt32BE(shape + 0xa0)];
    guard(clearness !== undefined, 'a shape drawn in no known way');
    return Array.from({ length: b.readInt32BE(shape + 0x9c) }, (_, d): Sheet => {
        const at = list(LIST.draws) + (b.readInt32BE(shape + 0x98) + d) * SIZE.draw;
        const textures = b.readInt32BE(at);
        /* the last of its textures is the one that is seen */
        const set = textures > 0 ? b.readUInt8(at + 0x30 + textures - 1) : undefined;
        const out: Strips = { places: [], colours: [], uvs: [] };
        for (let s = 0; s < b.readInt32BE(at + 0x3c); s++) addStrip(model, out, { shape, at, set, strip: list(LIST.strips) + (b.readInt32BE(at + 0x38) + s) * SIZE.strip }, m);
        const skin = textures > 0 ? samplerOf(model, b.readInt32BE(at + 0x10 + (textures - 1) * 4)) : undefined;
        const image = skin && pictures[skin.picture]?.();
        guard(skin === undefined || image !== undefined, 'a sheet with a picture the disc lacks');
        return {
            part: { material: PLAIN, count: out.places.length / 9, places: new Float32Array(out.places), colours: new Uint8Array(out.colours), uvs: [new Float32Array(out.uvs)] },
            look: { clearness, cull: CULL[b.readInt32BE(shape + 0xa4)] ?? SHOWN_BOTH, alpha: 1, skin: skin && image ? { image, sampler: skin.sampler, uv: 0, over: undefined } : undefined },
        };
    });
}

/** A joint's own move: one kind undoes its parent's size first, the other turns and sizes about points of its own. */
function jointMatrix(at: (i: number) => number, keepsSize: boolean, parentSize: readonly number[] | undefined): Matrix {
    const place = move(at(0), at(1), at(2));
    const sized = size(at(3), at(4), at(5));
    const turned = turn(2 * at(6), 2 * at(7), 2 * at(8));
    if (keepsSize) {
        const [x = 1, y = 1, z = 1] = parentSize ?? [];
        const undone = x !== 0 && y !== 0 && z !== 0 ? size(1 / x, 1 / y, 1 / z) : IDENTITY;
        return inOrder(place, undone, turn(at(9), at(10), at(11)), turned, sized);
    }
    const about = (by: number, from: number, what: Matrix): Matrix => inOrder(move(at(by), at(by + 1), at(by + 2)), move(at(from), at(from + 1), at(from + 2)), what, move(-at(from), -at(from + 1), -at(from + 2)));
    return inOrder(place, about(18, 12, turned), about(21, 15, sized));
}

/** A character in a pose, from the player's disc. */
export function readPaperModel(disc: GcDisc, model: string, pose: string): PaperModel {
    const b = new Bytes(disc.read(FOLDER + model));
    const own = posed(b, pose);
    const textures = `${FOLDER}${textAt(b, TEXTURES_NAME_AT, NAME_BYTES)}-`;
    /* Smorg has none: it is a frame that the game hangs its swarm on */
    const pictures = disc.files.has(textures) ? readTpl(disc.read(textures)) : [];
    const sheets: Sheet[] = [];
    const joints = new Map<string, readonly [number, number, number]>();
    const walk = (first: number, under: Matrix, parentSize: readonly number[] | undefined): void => {
        for (let no = first; no !== NONE;) {
            const at = own.list(LIST.joints) + no * SIZE.joint;
            const numbers = b.readInt32BE(at + 0x50);
            const keepsSize = b.readInt32BE(at + 0x54) !== 0;
            const number = (i: number): number => own.numbers[numbers + i] ?? 0;
            if (own.shown[b.readInt32BE(at + 0x4c)]) {
                const m = concat(under, jointMatrix(number, keepsSize, parentSize));
                joints.set(textAt(b, at, 0x40), [m[3] ?? 0, m[7] ?? 0, m[11] ?? 0]);
                const shape = b.readInt32BE(at + 0x48);
                if (shape !== NONE) for (const sheet of sheetsOf(own, pictures, shape, m)) sheets.push(sheet);
                walk(b.readInt32BE(at + 0x44), m, keepsSize ? [number(3), number(4), number(5)] : undefined);
            }
            no = b.readInt32BE(at + 0x40);
        }
    };
    /* the tree's top is the last in the list */
    walk(b.readUInt32BE(COUNTS.joints) - 1, IDENTITY, undefined);
    return { sheets, joints };
}
