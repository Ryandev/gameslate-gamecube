import { buildDisc, inputFile, writer } from '../../gamecube/fixtures/fake-disc.js';
import { TTYD_US_BUILD } from '../rooms.js';
import { buildLog, LOG_AT, placeFoes, type FakeFoes, type FakeRow } from './fake-foes.js';

/*
 * Hand-made Thousand-Year Door files for tests: a map, an area's program, the item names and a
 * disc with them, written from the formats' layouts (the readers in tools/). Every shape, name and
 * number in them is the tests' own.
 */

/** Bytes written in order, with words that hold where a named place turns out to be. */
export class Blob {
    readonly w = writer();
    readonly places = new Map<string, number>();
    readonly refs: { at: number; to: string }[] = [];

    place(name: string): this {
        while (this.w.length % 4 !== 0) this.w.u8(0);
        this.places.set(name, this.w.length);
        return this;
    }
    ref(to: string | undefined): this {
        if (to !== undefined) this.refs.push({ at: this.w.length, to });
        this.w.u32(0);
        return this;
    }
    text(name: string, value: string): this {
        this.place(name).w.ascii(value).u8(0);
        return this;
    }
    of(name: string): number {
        const at = this.places.get(name);
        if (at === undefined) throw new Error(`the fixture has no ${name}`);
        return at;
    }
}

export type Corner = readonly [number, number, number];

export interface FakeShape {
    name: string;
    /** a strip of corners, in the game's own units */
    strip?: readonly Corner[];
    colour?: readonly [number, number, number, number];
    /** the texture on it, by name, once over from corner to corner */
    texture?: string;
    /** 0: the front is cut away, 1 the back, 3 nothing */
    cull?: number;
    /** moves it and all under it */
    at?: Corner;
    under?: readonly FakeShape[];
}

/** A flat floor, seen from above. */
export const floor = (x0: number, x1: number, y: number, z0: number, z1: number): Corner[] => [[x0, y, z0], [x1, y, z0], [x0, y, z1], [x1, y, z1]];
/** An upright wall that faces the front. */
export const wall = (x0: number, x1: number, y0: number, y1: number, z: number): Corner[] => [[x0, y0, z], [x0, y1, z], [x1, y0, z], [x1, y1, z]];

/* the game sizes a map up by this as it loads it */
const SCALE = 10;
const HEADER = 0x20;
const UVS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;

export function buildMap({ drawn, walked, textures = [] }: { drawn: readonly FakeShape[]; walked: readonly FakeShape[]; textures?: readonly string[] }): Uint8Array {
    const b = new Blob();
    /* a pointer to the very start reads as none */
    b.w.u32(0);
    let made = 0;
    const word = (value: string): string => {
        const id = `text${made++}`;
        b.text(id, value);
        return id;
    };
    const names = new Map(textures.map(t => [t, word(t)]));

    const mesh = (id: string, s: FakeShape): void => {
        const strip = s.strip ?? [];
        const name = word(`${s.name}_material`);
        if (s.texture !== undefined) {
            b.place(`${id}.texture`).ref(names.get(s.texture));
            b.place(`${id}.sampler`).ref(`${id}.texture`).w.u32(0).u8(1).u8(1).u8(0).u8(0);
        }
        b.place(`${id}.material`).ref(name);
        for (const c of s.colour ?? [255, 255, 255, 255]) b.w.u8(c);
        b.w.u8(0).u8(0).u8(0).u8(s.texture === undefined ? 0 : 1);
        for (let i = 0; i < 8; i++) b.ref(i === 0 && s.texture !== undefined ? `${id}.sampler` : undefined);
        for (let i = 0; i < 8; i++) for (const n of [0, 0, 1, 1, 0, 0, 0]) b.w.f32(n);
        b.w.u8(255).u8(0).u8(0).u8(0);
        b.ref(undefined);
        b.place(`${id}.places`).w.u32(strip.length);
        for (const corner of strip) for (const n of corner) b.w.f32(n / SCALE);
        b.place(`${id}.uvs`).w.u32(strip.length);
        for (let i = 0; i < strip.length; i++) for (const n of UVS[i % 4] ?? [0, 0]) b.w.f32(n);
        b.place(`${id}.lists`).ref(`${id}.places`).ref(undefined).w.u32(0).u32(0).u32(0).u32(s.texture === undefined ? 0 : 1);
        for (let i = 0; i < 8; i++) b.ref(i === 0 ? `${id}.uvs` : undefined);
        b.place(`${id}.strip`).w.u32(strip.length);
        for (let i = 0; i < strip.length; i++) b.w.u16(i).u16(0).u16(0).u16(0).u16(i).pad(b.w.length + 14);
        b.place(`${id}.mesh`).w.u32(0).u32(1).u32(0);
        b.ref(`${id}.lists`).ref(`${id}.strip`);
    };

    const joint = (s: FakeShape, next: string | undefined): string => {
        const id = `joint${made++}`;
        const name = word(s.name);
        const kids = s.under ?? [];
        const first = kids.reduceRight<string | undefined>((after, k) => joint(k, after), undefined);
        if (s.strip) mesh(id, s);
        b.place(`${id}.mode`).w.u8(0).u8(s.cull ?? 3).u8(0).u8(0).u32(0).u32(0);
        b.place(id).ref(name).ref(undefined).ref(undefined).ref(first).ref(next).ref(undefined);
        for (const n of [1, 1, 1, 0, 0, 0, ...(s.at ?? [0, 0, 0]).map(v => v / SCALE)]) b.w.f32(n);
        b.w.pad(b.of(id) + 0x58);
        b.ref(`${id}.mode`).w.u32(s.strip ? 1 : 0);
        if (s.strip) b.ref(`${id}.material`).ref(`${id}.mesh`);
        return id;
    };

    const [version, drawnName, walkedName] = [word('ver1.00'), word('S'), word('A')];
    const root = joint({ name: 'root', under: [{ name: 'S', under: drawn }, { name: 'A', under: walked }] }, undefined);
    b.place('information').ref(version).ref(root).ref(drawnName).ref(walkedName);
    b.place('texture_table').w.u32(textures.length);
    for (const t of textures) b.ref(names.get(t));
    b.place('vcd_table').w.u32(0);

    const body = b.w.done();
    const view = new DataView(body.buffer);
    for (const { at, to } of b.refs) view.setUint32(at, b.of(to));
    const publics = ['information', 'texture_table', 'vcd_table'];
    const symbols = writer();
    const table = writer();
    for (const p of publics) {
        table.u32(b.of(p)).u32(symbols.length);
        symbols.ascii(p).u8(0);
    }
    const total = HEADER + body.length + table.length + symbols.length;
    return writer().u32(total).u32(body.length).u32(0).u32(publics.length).u32(0).pad(HEADER).raw(body).raw(table.done()).raw(symbols.done()).done();
}

/** A word of a script: a number, a text, another script or table by name, or a function of the main program. */
export type FakeWord = number | string | { readonly own: string } | { readonly main: number };
export type FakeCommand = readonly [kind: number, ...words: FakeWord[]];

export interface FakeArea {
    /** the rooms the area sets up, each with the name of its script */
    rooms: Readonly<Record<string, string>>;
    scripts: Readonly<Record<string, readonly FakeCommand[]>>;
    /** ways out: the shape that is the door, and where it leads */
    exits?: Readonly<Record<string, readonly (readonly [door: string, to: string])[]>>;
    /** tables of pointers to scripts */
    tables?: Readonly<Record<string, readonly string[]>>;
    foes?: FakeFoes;
    /** each inn's bed */
    inns?: Readonly<Record<string, readonly [x: number, y: number, z: number]>>;
}

export const call = (main: number, ...words: FakeWord[]): FakeCommand => [91, { main }, ...words];

const SECTION_AT = 0x80;
const EXIT_BYTES = 0x3c;
const SELF = 7;
const SET_SCRIPT = 0x80039088;
const SET_FIGHTS = 0x80038fd8;

export function buildArea({ rooms, scripts, exits = {}, tables = {}, foes = {}, inns = {} }: FakeArea): Uint8Array {
    const b = new Blob();
    b.w.u32(0);
    const texts = new Map<string, string>();
    const textOf = (value: string): string => {
        const known = texts.get(value);
        if (known !== undefined) return known;
        const id = `text${texts.size}`;
        texts.set(value, id);
        return id;
    };
    const outward: { at: number; to: number }[] = [];
    const halves: { at: number; to: string }[] = [];
    const calls: { at: number; to: number }[] = [];
    const handed: [first: string, second: string, to: number][] = Object.entries(rooms).map(([room, script]) => [textOf(room), script, SET_SCRIPT]);
    if (foes.fights) handed.push([textOf('area'), 'fights', SET_FIGHTS]);
    for (const [first, second, fn] of handed) {
        for (const to of [first, second]) {
            b.w.u16(0);
            halves.push({ at: b.w.length, to });
            b.w.u16(0);
        }
        calls.push({ at: b.w.length, to: fn });
        b.w.u32(0);
    }
    for (const [name, commands] of Object.entries(scripts)) {
        b.place(name);
        for (const [kind, ...words] of [...commands, [1] as const]) {
            b.w.u32((words.length << 16) | kind);
            for (const word of words) {
                if (typeof word === 'number') b.w.u32(word >>> 0);
                else if (typeof word === 'string') b.ref(textOf(word));
                else if ('own' in word) b.ref(word.own);
                else {
                    outward.push({ at: b.w.length, to: word.main });
                    b.w.u32(0);
                }
            }
        }
    }
    for (const [name, list] of Object.entries(tables)) {
        b.place(name);
        for (const to of list) b.ref(to);
    }
    for (const [name, list] of Object.entries(exits)) {
        b.place(name);
        for (const [door] of list) b.ref(textOf(door)).w.pad(b.w.length + EXIT_BYTES - 4);
        for (const [i, [, to]] of list.entries()) b.refs.push({ at: b.of(name) + i * EXIT_BYTES + 0x28, to: textOf(to) });
    }
    for (const [name, bed] of Object.entries(inns)) {
        b.place(name).w.pad(b.w.length + 0x14);
        bed.forEach(n => b.w.f32(n));
    }
    placeFoes(b, textOf, foes);
    for (const [value, id] of texts) b.text(id, value);
    const body = b.w.done();

    const own = [...b.refs.map(r => ({ kind: 1, at: r.at, to: b.of(r.to) })), ...halves.map(h => ({ kind: 4, at: h.at, to: b.of(h.to) }))];
    const main = [...outward.map(r => ({ kind: 1, ...r })), ...calls.map(c => ({ kind: 10, ...c }))];
    const list = (from: readonly { kind: number; at: number; to: number }[]): Uint8Array => {
        const w = writer().u16(0).u8(202).u8(1).u32(0);
        let at = 0;
        for (const r of [...from].sort((x, y) => x.at - y.at)) {
            for (; r.at - at > 0xffff; at += 0xffff) w.u16(0xffff).u8(201).u8(0).u32(0);
            w.u16(r.at - at).u8(r.kind).u8(1).u32(r.to);
            at = r.at;
        }
        return w.u16(0).u8(203).u8(0).u32(0).done();
    };
    const [ownList, mainList] = [list(own), list(main)];
    const importsAt = SECTION_AT + body.length + 4 - (body.length % 4);
    const ownAt = importsAt + 24;
    const elsewhereAt = ownAt + ownList.length + mainList.length;
    const w = writer().u32(SELF).u32(0).u32(0).u32(2).u32(0x50).pad(0x28).u32(importsAt).u32(24).pad(0x50);
    /* the second section holds code: its lowest bit says so */
    w.u32(0).u32(0).u32(SECTION_AT | 1).u32(body.length).pad(SECTION_AT).raw(body).pad(importsAt);
    /* an import from another area comes last, and is never followed */
    w.u32(SELF).u32(ownAt).u32(0).u32(ownAt + ownList.length).u32(9).u32(elsewhereAt);
    return w.raw(ownList).raw(mainList).raw([0xff, 0xff]).done();
}

/** One flat colour, 4 pixels by 4, as the game's list of textures. */
export function buildTextures(colours: readonly number[]): Uint8Array {
    const w = writer().u32(0x0020af30).u32(colours.length).u32(12);
    const heads = 12 + colours.length * 8;
    colours.forEach((_, i) => w.u32(heads + i * 48).u32(0));
    for (const [i, colour] of colours.entries()) {
        w.u16(4).u16(4).u32(4).u32(heads + i * 48 + 16).u32(0);
        for (let p = 0; p < 16; p++) w.u16(colour);
    }
    return w.done();
}

const TABLE = 0x803108a8;
const ITEM_BYTES = 0x28;
const ITEMS = 340;

/** The main program, with only the item table and the tags of the names in it, and the Tattle Log's. */
function buildProgram(names: Readonly<Record<number, string>>, log: Uint8Array): Uint8Array {
    const tagsAt = TABLE + ITEMS * ITEM_BYTES;
    const tags = writer();
    const table = writer();
    for (let i = 0; i < ITEMS; i++) {
        table.u32(0).u32(names[i] === undefined ? 0 : tagsAt + tags.length).pad((i + 1) * ITEM_BYTES);
        if (names[i] !== undefined) tags.ascii(`in_${i}`).u8(0);
    }
    const size = table.length + tags.length;
    const [first, second] = [writer().raw(table.done()).raw(tags.done()).done(), log];
    return writer().u32(0x100).u32(0x100 + size).pad(0x48).u32(TABLE).u32(LOG_AT).pad(0x90).u32(size).u32(second.length).pad(0x100).raw(first).raw(second).done();
}

export interface FakeTexts {
    items?: Readonly<Record<number, string>>;
    foes?: Readonly<Record<number, FakeRow>>;
}

/** A disc of these files, with these items and foes named. */
export function ttydDisc(files: Readonly<Record<string, Uint8Array>>, { items = {}, foes = {} }: FakeTexts = {}, build = TTYD_US_BUILD) {
    const log = buildLog(foes);
    const messages = writer();
    for (const [no, name] of Object.entries(items)) messages.ascii(`in_${no}`).u8(0).ascii(name).u8(0);
    for (const [tag, text] of Object.entries(log.messages)) messages.ascii(tag).u8(0).ascii(text).u8(0);
    const disc = buildDisc(build, new Map([...Object.entries(files), ['msg/US/global.txt', messages.done()]]));
    const program = buildProgram(items, log.table);
    const out = new Uint8Array(disc.length + program.length);
    out.set(disc);
    out.set(program, disc.length);
    new DataView(out.buffer).setUint32(0x420, disc.length);
    return inputFile('game.iso', out);
}
