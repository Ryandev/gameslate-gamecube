/*! Derived from maxutka3006/Godot-RE4GC-Importer (CC0-1.0): re4/StageLoader.gd, how a room places its models, and docs/formats.md */
import { Bytes, guard, guardNotNull } from '@mabelguide/sdk';
import type { RgbaImage } from '../../gamecube/bti.js';
import type { TimgTexture } from '../../gamecube/j3d-texture.js';
import type { ModelVertex } from '../../gamecube/j3d.js';
import type { Scenery, SceneTriangle } from '../../wind-waker/tools/scenery.js';
import { toMap } from '../units.js';
import type { Point3 } from './collision.js';
import { readModel, type ModelCorner, type ModelPart } from './model.js';
import { readTpl } from './tpl.js';

/*
 * A room as the game draws it. Its scenery file (`SMD`) lists the pieces: where each stands, how
 * it is turned and sized, and which model and textures it takes. The second scenery file, where a
 * room has one, holds models and textures its blocks share. `SMX` says, piece by piece, which side
 * is drawn and in what colour. The game lights the room as it goes, so nothing here is lit, and
 * what only adds light (a glow, a shaft of sun) is left out.
 */

const PIECES_AT = 0x10;
const PIECE_BYTES = 0x48;
const UNUSED = 0xff;
const NO_ID = 0xff;
const GROUPED = 1;
const FROM_SHARED = 0x10;
const LOOKS_AT = 0x10;
const LOOK_BYTES = 0x90;
/* GXTexWrapMode's repeat: the game sets it on every room's texture as it draws */
const REPEAT = 1;
/* the game's own numbers for which side is drawn, to GX's */
const CULL_TO_GX: Readonly<Record<number, number>> = { 0: 1, 1: 2, 2: 0 };
/* the ways a piece can be laid on the picture that only brighten it */
const GLOWS: ReadonlySet<number> = new Set([1, 2, 3]);
const CULL_FRONT = 1;
/* less than this is cut away, as the game's alpha test has it for most */
const SOLID_ALPHA = 250;

interface Look {
    readonly cull: number;
    readonly colour: readonly [number, number, number];
    /** it only adds light to what is behind it */
    readonly glows: boolean;
}

export interface Piece {
    readonly at: Point3;
    readonly turn: Point3;
    readonly size: Point3;
    readonly model: number;
    readonly textures: number;
    /** the number a script knows it by */
    readonly id: number;
    readonly shared: boolean;
}

/** A scenery file: its pieces, and its models and texture lists by number. */
class SceneFile {
    readonly pieces: readonly Piece[];
    private readonly b: Bytes;
    private readonly models = new Map<number, readonly ModelPart[]>();
    private readonly lists = new Map<number, Array<() => RgbaImage>>();

    constructor(private readonly data: Uint8Array) {
        this.b = new Bytes(data);
        const { b } = this;
        const first = b.readUInt8(1) & GROUPED ? PIECES_AT + 4 + b.readUInt32BE(PIECES_AT) * 4 : PIECES_AT;
        /* a file whose pieces are in the blocks beside it still counts them */
        const room = Math.floor((b.readUInt32BE(4) - first) / PIECE_BYTES);
        this.pieces = Array.from({ length: Math.min(b.readUInt16BE(2), room) }, (_, i) => this.readPiece(first + i * PIECE_BYTES)).filter(p => p.id !== UNUSED);
    }

    private readPiece(p: number): Piece {
        const { b } = this;
        const three = (at: number): Point3 => [b.readFloatBE(at), b.readFloatBE(at + 4), b.readFloatBE(at + 8)];
        return {
            at: three(p),
            turn: three(p + 0xc),
            size: three(p + 0x18),
            model: b.readUInt8(p + 0x24),
            textures: b.readUInt8(p + 0x25),
            id: b.readUInt8(p + 0x27),
            shared: (b.readUInt32BE(p + 0x44) & FROM_SHARED) !== 0,
        };
    }

    /** Where a table's entry starts, and where the next one does; a table's first entry ends it. */
    private entry(tableAt: number, i: number, what: string): number {
        const table = this.b.readUInt32BE(tableAt);
        const count = this.b.readUInt32BE(table) / 4;
        guard(i < count, () => `${what} ${i} of ${count}`);
        return table + this.b.readUInt32BE(table + i * 4);
    }

    model(id: number): readonly ModelPart[] {
        const known = this.models.get(id);
        if (known) return known;
        const model = readModel(this.data.subarray(this.entry(4, id === NO_ID ? 0 : id, 'model')));
        this.models.set(id, model);
        return model;
    }

    textures(id: number): Array<() => RgbaImage> {
        const known = this.lists.get(id);
        if (known) return known;
        const list = readTpl(this.data, this.entry(8, id === NO_ID ? 0 : id, 'texture list'));
        this.lists.set(id, list);
        return list;
    }
}

export function readLooks(data: Uint8Array): Map<number, Look> {
    const b = new Bytes(data);
    const looks = new Map<number, Look>();
    for (let i = 0; i < b.readUInt8(1); i++) {
        const at = LOOKS_AT + i * LOOK_BYTES;
        const [red, green, blue] = [b.readUInt8(at + 0xc), b.readUInt8(at + 0xd), b.readUInt8(at + 0xe)];
        /* black stands for no colour of its own */
        const colour = red + green + blue === 0 ? ([255, 255, 255] as const) : ([red, green, blue] as const);
        const id = b.readUInt8(at);
        if (!looks.has(id)) looks.set(id, { cull: CULL_TO_GX[b.readUInt8(at + 3)] ?? CULL_FRONT, colour, glows: GLOWS.has(b.readUInt8(at + 0xf)) });
    }
    return looks;
}

/** Turned about x, then y, then z, as the game's own matrix does, after its size and before its place. */
export function placer({ at, turn, size }: Pick<Piece, 'at' | 'turn' | 'size'>): (p: Point3) => Point3 {
    const [cx, cy, cz] = [Math.cos(turn[0]), Math.cos(turn[1]), Math.cos(turn[2])];
    const [sx, sy, sz] = [Math.sin(turn[0]), Math.sin(turn[1]), Math.sin(turn[2])];
    return ([x0, y0, z0]) => {
        const [x, y, z] = [x0 * size[0], y0 * size[1], z0 * size[2]];
        const [y1, z1] = [cx * y - sx * z, sx * y + cx * z];
        const [x2, z2] = [cy * x + sy * z1, cy * z1 - sy * x];
        return [cz * x2 - sz * y1 + at[0], sz * x2 + cz * y1 + at[1], z2 + at[2]];
    };
}

const OPAQUE_LOOK: Look = { cull: CULL_FRONT, colour: [255, 255, 255], glows: false };

/** Whether any of a picture is see-through, and whether what is see-through is wholly so. */
function clearnessOf({ pixels }: RgbaImage): SceneTriangle['transparency'] {
    let part = 0;
    let clear = 0;
    for (let i = 3; i < pixels.length; i += 4) {
        const a = pixels[i] ?? 0;
        if (a === 0) clear++;
        else if (a < SOLID_ALPHA) part++;
    }
    if (part + clear === 0) return 'opaque';
    return part * 4 > pixels.length / 4 ? 'translucent' : 'cutout';
}

/** A picture with the clearness of another, where its material takes it from there. */
function withAlphaOf(image: RgbaImage, mask: RgbaImage): RgbaImage {
    const pixels = Uint8Array.from(image.pixels);
    for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) {
            const from = Math.floor((y * mask.height) / image.height) * mask.width + Math.floor((x * mask.width) / image.width);
            pixels[(y * image.width + x) * 4 + 3] = mask.pixels[from * 4 + 3] ?? 255;
        }
    }
    return { ...image, pixels };
}

export interface PlacedPiece extends Piece {
    readonly triangles: readonly SceneTriangle[];
}

export interface RoomScene {
    readonly pieces: readonly PlacedPiece[];
    readonly textures: Scenery['textures'];
}

/** The pieces of a room's scenery files (its own, then its blocks'), with what they share. */
export function readScene(files: readonly Uint8Array[], shared: Uint8Array | undefined, looks: ReadonlyMap<number, Look>): RoomScene {
    const common = shared ? new SceneFile(shared) : undefined;
    const textures = new Map<string, () => TimgTexture>();
    const clearness = new Map<string, SceneTriangle['transparency']>();

    const pieces = files.flatMap((file, f) => {
        const scene = new SceneFile(file);
        return scene.pieces.map((piece): PlacedPiece => {
            const from = piece.shared ? common : scene;
            guardNotNull(from, 'a piece takes a shared model in a room that shares none');
            const look = looks.get(piece.id) ?? OPAQUE_LOOK;
            const place = placer(piece);
            /* the piece's own textures, then the shared ones */
            const own = piece.shared ? [] : scene.textures(piece.textures);
            const list = [...own, ...(common ? common.textures(0) : [])];
            const keyOf = (part: ModelPart): string | undefined => {
                const read = list[part.texture];
                if (!read) return undefined;
                const key = `${piece.shared || part.texture >= own.length ? 'shared' : `${f}/${piece.textures}`}/${part.texture}/${part.alphaTexture ?? ''}/${own.length}`;
                if (!textures.has(key)) {
                    const mask = part.alphaTexture === undefined ? undefined : list[part.alphaTexture];
                    const image = mask ? withAlphaOf(read(), mask()) : read();
                    textures.set(key, () => ({ image, wrapS: REPEAT, wrapT: REPEAT }));
                    clearness.set(key, clearnessOf(image));
                }
                return key;
            };
            const [r, g, b] = look.colour;
            const corner = (c: ModelCorner): ModelVertex => {
                const [x, y, z] = toMap(place([c.x, c.y, c.z]));
                return { x, y, z, u: c.u, v: c.v, r, g, b, a: c.a };
            };
            const triangles = look.glows ? [] : from.model(piece.model).flatMap(part => {
                const texture = keyOf(part);
                const picture = texture === undefined ? 'opaque' : (clearness.get(texture) ?? 'opaque');
                return part.triangles.map((t): SceneTriangle => {
                    const transparency = t.some(c => c.a < SOLID_ALPHA) ? 'translucent' : picture;
                    return { v: [corner(t[0]), corner(t[1]), corner(t[2])], texture, transparency, cull: look.cull };
                });
            });
            return { ...piece, triangles };
        });
    });
    return { pieces, textures };
}
