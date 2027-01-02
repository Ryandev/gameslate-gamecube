import { buildDisc, buildRarc, writer } from '../../gamecube/fixtures/fake-disc.js';
import { buildJ3d, type FakeModel } from '../../gamecube/fixtures/fake-j3d.js';
import type { Rgba } from '../../gamecube/tev.js';
import { flatModel, square, squareTris } from '../../super-mario-sunshine/fixtures/fake-stage.js';
import { AREAS, PIKMIN2_US_BUILD } from '../stages.js';
import { TREASURE_LISTS } from '../treasures.js';

/*
 * Hand-made Pikmin 2 files for tests, written from the layouts the readers in tools/ name: what is
 * in them is made up.
 */

type Vec = readonly [number, number, number];

export interface FakePlaced {
    /** `{item}`, `{pelt}` or `{teki}`, and what comes after it */
    readonly thing: string;
    readonly at: Vec;
    readonly off?: Vec;
    /** what the game keeps of it from visit to visit */
    readonly keeps?: number;
}

export const item = (kind: string, ...own: readonly (string | number)[]): string => `{item} {0002} { {${kind}} 0 0 0 {0000} ${own.join(' ')} }`;
export const pellet = (list: number, index: number): string => `{pelt} {0000} { ${list} 0 0 0 {0001} ${index} }`;
/** A creature told in words of a version, by the number of its kind, with what it carries as the game packs it: its list, then its place there. */
export const creature = (carries: number, version = '{0005}', kind = 7): string => `{teki} ${version} ${kind} 1 0 90 0 0 ${version === '{0005}' ? '0 ' : ''}${carries} 0 0`;

/** A list of things; `left` are more after those it counts. */
export function placesText(things: readonly FakePlaced[], left: readonly FakePlaced[] = []): string {
    const entry = ({ thing, at, off = [0, 0, 0], keeps = 0 }: FakePlaced): string => `{\n {v0.3} # version\n ${keeps} # kept\n 0 # days\n ${Array(32).fill('99').join(' ')} # {name}\n ${at.join(' ')}\n ${off.join(' ')}\n ${thing}\n}\n`;
    return `{v0.1} # version\n0 0 0 # start\n0\n${things.length} # how many\n${[...things, ...left].map(entry).join('')}`;
}

export const loadsText = (loads: readonly { readonly min: number; readonly max: number; readonly depth?: number; readonly whole?: number; readonly pokos?: number }[]): string =>
    `${loads.length}\n${loads.map(l => `{\n name some\n min ${l.min}\n max ${l.max}\n depth ${l.depth ?? 0}\n depth_max ${l.whole ?? 40}\n money ${l.pokos ?? 50}\n end\n}\n`).join('')}`;

export const waysText = (points: readonly (readonly [x: number, z: number, ...links: number[]])[]): string => `${points.length}\n${points.map(([x, z, ...links], i) => `{\n ${i} # index\n ${links.length}\n ${links.join('\n ')}\n ${x} 0 ${z} 50\n}\n`).join('')}`;

export const waterText = (boxes: readonly (readonly [Vec, Vec])[]): string => `0 # kind\n${boxes.length}\n${boxes.map(b => `${b.map(v => v.join(' ')).join('\n')}\n`).join('')}`;

export interface FakeGround {
    readonly from: readonly [number, number];
    readonly to: readonly [number, number];
    readonly y: number;
    readonly up?: number;
    /** 1 a slope to slide off, 2 a steep one */
    readonly slip?: number;
}

/** grid.bin: the corners, the triangles with their planes, and the squares they are sorted in. */
export function buildGrid(grounds: readonly FakeGround[]): Uint8Array {
    const w = writer();
    const corners = grounds.flatMap(({ from, to, y }) => square(...from, ...to, y));
    w.u32(corners.length);
    for (const c of corners) for (const n of c) w.f32(n);
    w.u32(grounds.length * 2);
    grounds.forEach(({ up = 1 }, i) => {
        for (const t of squareTris(i * 4)) {
            for (const n of t) w.u32(n);
            w.f32(0).f32(up).f32(0).f32(0).raw(new Uint8Array(48));
        }
    });
    return w.u32(1).u32(1).done();
}

/** mapcode.bin: a byte for each triangle, with what it is made of below its slip. */
export function buildCodes(grounds: readonly FakeGround[]): Uint8Array {
    const w = writer().u32(grounds.length * 2);
    for (const { slip = 0 } of grounds) w.u8(0x4f | (slip << 4)).u8(0x4f | (slip << 4));
    return w.done();
}

const text = (t: string): Uint8Array => writer().ascii(t).done();

const SIDE = 300;
const FLOOR: readonly FakeGround[] = [{ from: [-SIDE, -SIDE], to: [SIDE, SIDE], y: 0 }];
const GREEN: Rgba = [0, 200, 0, 255];

/** What the first area of a fake disc places; the others have a ship alone. */
const PLACED: readonly FakePlaced[] = [
    { thing: item('onyn', 4, 1), at: [0, 0, 0] },
    { thing: item('cave', 0, 0, '{t_01}'), at: [100, 0, 100] },
    { thing: pellet(3, 47), at: [-100, 0, 50] },
];

export interface FakeDisc {
    readonly placed?: readonly FakePlaced[];
    readonly first?: readonly FakePlaced[];
    readonly model?: FakeModel;
    readonly without?: string;
}

/** A disc image with all that Build reads. */
export function pikmin2Disc({ placed = PLACED, first = [], model = flatModel(-SIDE, -SIDE, SIDE, SIDE, 0, GREEN), without }: FakeDisc = {}): Uint8Array {
    const load = { min: 5, max: 10 };
    const files = new Map<string, Uint8Array>([
        ['user/Abe/Pellet/us/otakara_config.txt', text(loadsText(Array.from({ length: TREASURE_LISTS.treasure }, () => load)))],
        ['user/Abe/Pellet/us/item_config.txt', text(loadsText(Array.from({ length: TREASURE_LISTS.kit }, () => load)))],
    ]);
    AREAS.forEach(({ folder }, i) => {
        files.set(`user/Abe/map/${folder}/defaultgen.txt`, text(placesText(i === 0 ? placed : PLACED.slice(0, 1))));
        files.set(`user/Abe/map/${folder}/initgen.txt`, text(placesText(i === 0 ? first : [])));
        files.set(`user/Abe/map/${folder}/route.txt`, text(waysText([[-SIDE, -SIDE, 1], [SIDE, SIDE]])));
        files.set(`user/Kando/map/${folder}/arc.szs`, buildRarc('arc', new Map([['model.bmd', buildJ3d(model)]])));
        files.set(`user/Kando/map/${folder}/texts.szs`, buildRarc('texts', new Map([['grid.bin', buildGrid(FLOOR)], ['mapcode.bin', buildCodes(FLOOR)], ['waterbox.txt', text(waterText([]))]])));
    });
    if (without) files.delete(without);
    return buildDisc(PIKMIN2_US_BUILD, files);
}

